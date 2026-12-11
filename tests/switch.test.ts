// Riding switch: land facing the wrong way (an odd number of half turns) and you ride on switch (a skier backwards, a
// snowboarder the other foot forward) until you turn round: another odd landing, or a quick tap back on the snow.
// Nothing about riding changes while switch: the same inputs give the same speeds and lines.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { Sim, noInput, TURN_TAP, type Input, type RState, type SimEvent } from '../src/game/sim';
import { applyState, packState } from '../src/net/sync';

const DT = 1 / 60;
const RIDERS = [
  { riderId: 'fern', gear: 'b-x', kind: 'snowboarder' },
  { riderId: 'mach', gear: 's-rent', kind: 'skier' },
];

function make(riderId: string, gear: string, local = true): Sim {
  const sim = new Sim(COURSES[0], 'race', false, [{ riderId, name: 'P', outfit: 0, gear, local, human: true, bot: false }], 1);
  sim.countdown = 0;
  return sim;
}
function step(sim: Sim, inp: Partial<Input>, frames: number): void {
  for (let i = 0; i < frames; i++) sim.step(DT, new Map([[0, { ...noInput(), ...inp }]]));
}
/** put the rider in the air just above the snow, `halves` half turns round, and let them come down */
function landSpin(sim: Sim, halves: number): SimEvent[] {
  const r = sim.riders[0];
  r.grounded = false;
  r.y = sim.track.groundY(r.s, r.x) + 0.6;
  r.vy = -2;
  r.airT = 0.6;
  r.spin = halves * Math.PI;
  r.spinV = 0;
  sim.events.length = 0;
  const seen: SimEvent[] = [];
  for (let i = 0; i < 60 && !r.grounded; i++) {
    step(sim, {}, 1);
    seen.push(...sim.events);
  }
  expect(r.grounded).toBe(true);
  expect(r.crash).toBe(0);
  return seen;
}
const trickName = (ev: SimEvent[]) => (ev.filter((e) => e.t === 'trick').pop() as (SimEvent & { t: 'trick' }) | undefined)?.name ?? '';

describe.each(RIDERS)('riding switch ($kind)', ({ riderId, gear }) => {
  it('a 180 lands switch, and a 540 too; a 360 keeps you as you were', () => {
    const sim = make(riderId, gear);
    step(sim, {}, 60);
    const r = sim.riders[0];
    expect(r.sw).toBe(false);
    landSpin(sim, 1);
    expect(r.sw).toBe(true);
    // a whole turn: still switch, and the trick is a switch trick
    step(sim, {}, 30);
    const ev = landSpin(sim, 2);
    expect(r.sw).toBe(true);
    expect(trickName(ev)).toMatch(/^Switch .*360/);
    // 540 the other way: facing forward again
    step(sim, {}, 30);
    landSpin(sim, -3);
    expect(r.sw).toBe(false);
  });

  it('stays switch riding along, braking, and winding up a back flip', () => {
    const sim = make(riderId, gear);
    step(sim, {}, 60);
    const r = sim.riders[0];
    landSpin(sim, 1);
    expect(r.sw).toBe(true);
    step(sim, { steer: 1 }, 60);
    step(sim, { steer: -1, up: 1 }, 60);
    // a long brake is just a brake
    step(sim, { up: -1 }, Math.round((TURN_TAP + 0.2) / DT));
    step(sim, {}, 10);
    expect(r.sw).toBe(true);
    // crouching with the stick back (a back flip wind-up), then letting go of the stick, is not a turnaround
    step(sim, { jump: true, up: -1 }, 3);
    step(sim, { jump: true }, 3);
    expect(r.sw).toBe(true);
  });

  it('a quick tap back on the snow turns you round', () => {
    const sim = make(riderId, gear);
    step(sim, {}, 60);
    const r = sim.riders[0];
    landSpin(sim, 1);
    step(sim, {}, 20);
    expect(r.sw).toBe(true);
    step(sim, { up: -1 }, 6);
    step(sim, {}, 1);
    expect(r.sw).toBe(false);
    // shown as a quick pivot that settles
    expect(Math.abs(r.pivot)).toBeGreaterThan(2);
    step(sim, {}, 30);
    expect(r.pivot).toBe(0);
    // riding forward, the same tap does nothing
    step(sim, { up: -1 }, 6);
    step(sim, {}, 1);
    expect(r.sw).toBe(false);
  });

  it('the stick held back through a landing does not turn you round', () => {
    const sim = make(riderId, gear);
    step(sim, {}, 60);
    const r = sim.riders[0];
    r.grounded = false;
    r.y = sim.track.groundY(r.s, r.x) + 0.6;
    r.vy = -2;
    r.airT = 0.6;
    r.spin = Math.PI;
    for (let i = 0; i < 60 && !r.grounded; i++) step(sim, { up: -1 }, 1);
    expect(r.sw).toBe(true);
    step(sim, { up: -1 }, 3);
    step(sim, {}, 2);
    expect(r.sw).toBe(true);
  });

  it('a wipeout gets you up facing forward', () => {
    const sim = make(riderId, gear);
    step(sim, {}, 60);
    const r = sim.riders[0];
    landSpin(sim, 1);
    expect(r.sw).toBe(true);
    // come down half way round: a wipeout
    r.grounded = false;
    r.y = sim.track.groundY(r.s, r.x) + 0.6;
    r.vy = -2;
    r.airT = 0.6;
    r.spin = Math.PI * 1.5;
    for (let i = 0; i < 60 && !r.grounded; i++) step(sim, {}, 1);
    expect(r.crash).toBeGreaterThan(0);
    expect(r.sw).toBe(false);
  });

  it('switch is worth a little more for the same trick', () => {
    const pts = (sw: boolean) => {
      const sim = make(riderId, gear);
      step(sim, {}, 60);
      sim.riders[0].sw = sw;
      const ev = landSpin(sim, 2);
      return (ev.find((e) => e.t === 'trick') as SimEvent & { t: 'trick' }).pts;
    };
    const plain = pts(false);
    const sw = pts(true);
    expect(sw).toBeGreaterThan(plain);
    expect(sw).toBeLessThanOrEqual(Math.round(plain * 1.11));
  });

  it('riding switch steers, carves, tucks, brakes, boosts and jumps exactly the same', () => {
    const a = make(riderId, gear);
    const b = make(riderId, gear);
    b.riders[0].sw = true;
    // carve both ways, tuck, a long brake, boost, a big jump with a front flip, a 360 and a grab: no quick taps back
    const plan: [Partial<Input>, number][] = [
      [{ up: 1 }, 120],
      [{ steer: 1 }, 50],
      [{ steer: -1 }, 70],
      [{ up: -1 }, 30],
      [{ boost: true }, 60],
      [{ jump: true }, 30],
      [{ up: 1 }, 25],
      [{ steer: 1 }, 30],
      [{ grabs: 1 }, 10],
      [{}, 150],
      [{ steer: -0.6, up: 1 }, 120],
    ];
    // (not the score: a switch trick is worth a little more)
    const snap = (r: RState) => [r.s, r.x, r.y, r.v, r.head, r.grounded, r.spin, r.flip, r.crash];
    for (const [inp, n] of plan)
      for (let i = 0; i < n; i++) {
        step(a, inp, 1);
        step(b, inp, 1);
        expect(snap(b.riders[0])).toEqual(snap(a.riders[0]));
      }
    // they really did leave the snow (and came down from it, cleanly or not: the starter skis flip slowly)
    const t = a.riders[0].tally;
    expect(t.air > 0.3 || t.wipeouts > 0).toBe(true);
  });

  it('online, a proxy rides switch when its owner does', () => {
    const own = make(riderId, gear);
    step(own, {}, 60);
    landSpin(own, 1);
    const proxy = make(riderId, gear, false);
    applyState(proxy, packState(own.riders[0], own.clock), own.clock);
    expect(proxy.riders[0].sw).toBe(true);
    own.riders[0].sw = false;
    applyState(proxy, packState(own.riders[0], own.clock), own.clock);
    expect(proxy.riders[0].sw).toBe(false);
  });
});
