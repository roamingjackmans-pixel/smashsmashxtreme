// Online sync with a laggy, jittery connection: a host and a guest each run their own game; each simulates every rider,
// owns some (the host its rider and the bots, the guest its rider) and corrects the rest to their owners' states. The
// riders the guest does not own must stay close to where they really are, and move smoothly on its screen.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { RIDERS } from '../src/data/riders';
import { botInput } from '../src/game/bot';
import { Sim, type Entrant, type Input } from '../src/game/sim';
import { applyState, HostClock, packState, SEND_HZ, smoothProxies, SYNC_STEP } from '../src/net/sync';

const DT = SYNC_STEP;

function entrants(owner: 'host' | 'guest'): Entrant[] {
  const people: Entrant[] = [
    { riderId: RIDERS[0].id, name: 'H', outfit: 0, gear: 'b-plank', local: owner === 'host', human: true, bot: false, owner: 'h', skill: 0.9 },
    { riderId: RIDERS[5].id, name: 'G', outfit: 0, gear: 's-rent', local: owner === 'guest', human: true, bot: false, owner: 'g', skill: 0.9 },
  ];
  const bots: Entrant[] = [1, 2, 3].map((i) => ({ riderId: RIDERS[i].id, name: 'B' + i, outfit: 0, gear: 'b-plank', local: owner === 'host', human: false, bot: true, skill: 0.8 }));
  return [...people, ...bots];
}

/** a one-way delivery with latency and jitter, in arrival order per sender (like a websocket) */
class Pipe<T> {
  private q: { at: number; m: T }[] = [];
  private last = 0;
  constructor(
    private base: number,
    private jitter: number,
    private rnd: () => number,
  ) {}
  send(now: number, m: T): void {
    const at = Math.max(this.last, now + this.base + (this.rnd() - 0.5) * 2 * this.jitter);
    this.last = at;
    this.q.push({ at, m });
  }
  take(now: number): T[] {
    const out: T[] = [];
    while (this.q.length && this.q[0].at <= now) out.push(this.q.shift()!.m);
    return out;
  }
}

function run(lat: number, jit: number, seconds: number) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const course = COURSES[0];
  const host = new Sim(course, 'race', false, entrants('host'), 99);
  const guest = new Sim(course, 'race', false, entrants('guest'), 99);
  const toGuest = new Pipe<{ k: 'st'; d: number[] } | { k: 'pong'; t: number; h: number }>(lat, jit, rnd);
  const toHost = new Pipe<{ k: 'st'; d: number[] } | { k: 'ping'; t: number }>(lat, jit, rnd);
  const clock = new HostClock();
  // the guest got the start message one trip late
  const guestStart = lat;
  let real = 0;
  let sendH = 0;
  let sendG = 0;
  let ping = 0;
  const steps = Math.round(seconds / DT);
  let err = 0;
  let errN = 0;
  let maxErr = 0;
  let maxJerk = 0;
  const lastDrawn = new Map<number, { s: number; x: number }>();
  const lastTrue = new Map<number, { s: number; x: number }>();
  let baseJerk = 0;
  let jerkAt = '';
  const inputs = (sim: Sim) => {
    const m = new Map<number, Input>();
    for (const r of sim.riders) if (r.local) m.set(r.idx, botInput(sim, r, DT));
    return m;
  };
  for (let k = 0; k < steps; k++) {
    real += DT;
    host.step(DT, inputs(host));
    const guestOn = real >= guestStart;
    if (guestOn) guest.step(DT, inputs(guest));
    // host: its riders out 20 times a second; guest states in, applied and relayed
    sendH -= DT;
    if (sendH <= 0) {
      sendH = 1 / SEND_HZ;
      for (const r of host.riders) if (r.local) toGuest.send(real, { k: 'st', d: packState(r, host.t) });
    }
    for (const m of toHost.take(real)) {
      if (m.k === 'ping') toGuest.send(real, { k: 'pong', t: m.t, h: host.t });
      else applyState(host, m.d, host.t);
    }
    smoothProxies(host, DT);
    if (!guestOn) continue;
    ping -= DT;
    if (ping <= 0) {
      ping = 0.5;
      toHost.send(real, { k: 'ping', t: guest.t });
    }
    sendG -= DT;
    if (sendG <= 0) {
      sendG = 1 / SEND_HZ;
      for (const r of guest.riders) if (r.local) toHost.send(real, { k: 'st', d: packState(r, clock.now(guest.t)) });
    }
    for (const m of toGuest.take(real)) {
      if (m.k === 'pong') clock.pong(m.t, m.h, guest.t);
      else applyState(guest, m.d, clock.now(guest.t));
    }
    smoothProxies(guest, DT);
    // measure once the race is well under way: the guest's picture of the host's riders against the truth
    if (host.countdown > 0 || real < 8) continue;
    for (const r of guest.riders) {
      if (r.local || !r.netIn) continue;
      const truth = host.riders[r.idx];
      if (truth.crash > 0 || r.crash > 0 || truth.finished) {
        // not measured while down: and the next frame is not compared with where they were before it
        lastDrawn.delete(r.idx);
        lastTrue.delete(r.idx);
        continue;
      }
      const drawn = { s: r.s + (r.vis?.s ?? 0), x: r.x + (r.vis?.x ?? 0) };
      const e = Math.hypot(drawn.s - truth.s, drawn.x - truth.x);
      err += e;
      errN++;
      maxErr = Math.max(maxErr, e);
      // smoothness: how much the drawn motion this frame differs from moving at its speed
      const prev = lastDrawn.get(r.idx);
      if (prev) {
        const j = Math.max(Math.abs(drawn.s - prev.s - r.v * Math.cos(r.head) * DT), Math.abs(drawn.x - prev.x - r.v * Math.sin(r.head) * DT));
        if (j > maxJerk) {
          maxJerk = j;
          jerkAt = `rider ${r.idx} t=${real.toFixed(2)} grind=${r.grind} truthGrind=${truth.grind} grounded=${r.grounded} vis=${(r.vis?.s ?? 0).toFixed(2)},${(r.vis?.x ?? 0).toFixed(2)}`;
        }
      }
      lastDrawn.set(r.idx, drawn);
      // the same measure on the owner's own copy, for comparison (rails and walls move riders sideways at once too)
      const pt = lastTrue.get(r.idx);
      if (pt) baseJerk = Math.max(baseJerk, Math.abs(truth.s - pt.s - truth.v * Math.cos(truth.head) * DT), Math.abs(truth.x - pt.x - truth.v * Math.sin(truth.head) * DT));
      lastTrue.set(r.idx, { s: truth.s, x: truth.x });
    }
  }
  return { mean: err / Math.max(1, errN), maxErr, maxJerk, baseJerk, jerkAt, rtt: clock.rtt };
}

describe('online sync', () => {
  for (const [lat, jit] of [
    [0.04, 0.01],
    [0.09, 0.04],
    [0.15, 0.06],
  ])
    it(`${lat * 1000} ms each way, ±${jit * 1000} ms: guest sees the host's riders close and smooth`, () => {
      const res = run(lat, jit, 45);
      console.log(`lat ${lat * 1000}ms: mean error ${res.mean.toFixed(2)} m, worst ${res.maxErr.toFixed(2)} m, worst frame jump ${res.maxJerk.toFixed(2)} m (owner's own ${res.baseJerk.toFixed(2)} m) at ${res.jerkAt}, rtt ${(res.rtt * 1000).toFixed(0)} ms`);
      expect(res.mean).toBeLessThan(1.5);
      // no jumps of its own: a proxy only jumps where the real rider does (snapping onto a rail, a wall)
      expect(res.maxJerk).toBeLessThan(res.baseJerk + 0.25);
      expect(res.maxErr).toBeLessThan(4);
    });
});
