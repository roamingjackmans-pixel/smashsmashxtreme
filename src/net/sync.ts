// Online sync, the Dungeon Joe way: every game simulates every rider on its own screen, every frame, so everyone
// moves smoothly; each rider has one owner whose word is final (a person owns their own rider, the host owns the
// bots), and the host is the true host: it owns the bots and decides the results.
//
// - The owner sends its rider's state ~20 times a second, stamped with the host's clock, together with the input it
//   is riding with.
// - Everyone else runs that rider as a proxy: stepped by the same physics with the owner's last input held.
// - When a state arrives it is the truth for a moment a little in the past: the proxy is put there and replayed
//   forward to now with that input. Whatever that moves the proxy by is kept as a drawing offset that eases away in a
//   fraction of a second, so a correction never jumps on screen (a big one, like a portal, does snap).
import { noInput, type Input, type RState, type Sim } from '../game/sim';

export const SYNC_STEP = 1 / 60;
export const SEND_HZ = 20;
/** replay at most this far (a state older than this is applied as of this long ago) */
const MAX_REPLAY = 0.4;
/** corrections bigger than this (metres) snap instead of easing */
const SNAP_DIST = 14;
/** how fast a drawing offset eases away (per second) */
const EASE = 7;

const r2 = (n: number) => Math.round(n * 100) / 100;

/** a rider's state and input as numbers (field order below; `t` is the host's clock when it was taken) */
export function packState(r: RState, t: number): number[] {
  const inp = r.lastIn ?? noInput();
  const fl =
    (r.grounded ? 1 : 0) |
    (r.finished ? 2 : 0) |
    (r.xtreme ? 4 : 0) |
    (r.boosting ? 8 : 0) |
    (r.tweak ? 16 : 0) |
    (r.fromRail ? 32 : 0) |
    (r.spinHeld ? 64 : 0) |
    (r.flipHeld ? 128 : 0) |
    (r.uberUsed ? 256 : 0);
  const inFl = (inp.jump ? 1 : 0) | (inp.boost ? 2 : 0);
  return [
    r.idx, r2(t),
    r2(r.s), r2(r.x), r2(r.y), r2(r.head), r2(r.v), r2(r.vy),
    fl, r.grind, r2(r.crash),
    r2(r.spin), r2(r.flip), r2(r.spinV), r2(r.flipV), r.grab, r.uber, r2(r.uberT),
    r2(r.tumble), r2(r.lean), r2(r.charge), r.score, r2(r.finishT), r.letters, r2(r.boost), r2(r.airT),
    r2(r.spinout), r2(r.rocket), r2(r.stumble), r2(r.moon), r2(r.rampage), r2(r.shield), r2(r.xtremeT),
    r2(inp.steer), r2(inp.up), inFl, inp.grabs, r.chamber, r.chDir, r2(r.grindT),
    r2(r.magnet), r2(r.bal), r2(r.balV), r2(r.shoveT), r.shoveDir, r2(r.xtremeAge),
    r.sw ? 1 : 0, r2(r.pivot), r2(r.backT), r2(r.grabHold), r2(r.uberDown),
  ];
}

/** put a rider in a packed state (exactly: this is its owner's word) */
function setState(r: RState, d: number[]): void {
  [r.s, r.x, r.y, r.head, r.v, r.vy] = [d[2], d[3], d[4], d[5], d[6], d[7]];
  const fl = d[8];
  r.grounded = !!(fl & 1);
  if (fl & 2 && !r.finished) {
    r.finished = true;
    r.finishT = d[22];
  }
  r.xtreme = !!(fl & 4);
  r.boosting = !!(fl & 8);
  r.tweak = !!(fl & 16);
  r.fromRail = !!(fl & 32);
  r.spinHeld = !!(fl & 64);
  r.flipHeld = !!(fl & 128);
  r.uberUsed = !!(fl & 256);
  r.grind = d[9];
  r.crash = d[10];
  [r.spin, r.flip, r.spinV, r.flipV, r.grab, r.uber, r.uberT] = [d[11], d[12], d[13], d[14], d[15], d[16], d[17]];
  [r.tumble, r.lean, r.charge, r.score] = [d[18], d[19], d[20], d[21]];
  r.letters = d[23];
  r.boost = d[24];
  r.airT = d[25];
  [r.spinout, r.rocket, r.stumble, r.moon, r.rampage, r.shield, r.xtremeT] = [d[26], d[27], d[28], d[29], d[30], d[31], d[32]];
  r.chamber = d[37] ?? 0;
  r.chDir = d[38] ?? 0;
  r.grindT = d[39] ?? 0;
  r.magnet = d[40] ?? 0;
  r.bal = d[41] ?? 0;
  r.balV = d[42] ?? 0;
  r.shoveT = d[43] ?? 0;
  r.shoveDir = d[44] ?? 0;
  r.xtremeAge = d[45] ?? 0;
  r.sw = !!d[46];
  r.pivot = d[47] ?? 0;
  r.backT = d[48] ?? 0;
  r.grabHold = d[49] ?? 0;
  r.uberDown = d[50] ?? 0;
  r.flickSpin = r.flickFlip = 0;
}
function inputOf(d: number[]): Input {
  return { ...noInput(), steer: d[33], up: d[34], jump: !!(d[35] & 1), boost: !!(d[35] & 2), grabs: d[36] };
}

/**
 * A state from a rider's owner arrived: `hostNow` is the host's clock here and now. The proxy is put where its owner
 * says it was at d[1], replayed forward to now with the owner's input, and drawn from where it was on this screen,
 * easing over to where it should be.
 */
export function applyState(sim: Sim, d: number[], hostNow: number): void {
  const r = sim.riders[d[0]];
  if (!r || r.local) return;
  const first = !r.netIn;
  const was = { s: r.s, x: r.x, y: r.y };
  setState(r, d);
  r.netIn = inputOf(d);
  r.jumpWas = r.netIn.jump;
  // replay from then to now (the race clock has not started yet: nothing to replay)
  if (sim.countdown <= 0 && !r.finished) {
    const age = Math.max(0, Math.min(MAX_REPLAY, hostNow - d[1]));
    const n = Math.round(age / SYNC_STEP);
    for (let i = 0; i < n; i++) sim.stepProxy(r, SYNC_STEP);
  }
  // draw it from where it was, easing over
  const vis = r.vis ?? { s: 0, x: 0, y: 0 };
  vis.s += was.s - r.s;
  vis.x += was.x - r.x;
  vis.y += was.y - r.y;
  if (first || Math.abs(vis.s) > SNAP_DIST || Math.abs(vis.x) > SNAP_DIST || Math.abs(vis.y) > SNAP_DIST) vis.s = vis.x = vis.y = 0;
  r.vis = vis;
}

/** every frame: ease the proxies' drawing offsets away */
export function smoothProxies(sim: Sim, dt: number): void {
  const k = Math.exp(-EASE * dt);
  for (const r of sim.riders) {
    if (r.local || !r.vis) continue;
    r.vis.s *= k;
    r.vis.x *= k;
    r.vis.y *= k;
  }
}

/**
 * The host's race clock as seen from a guest. About once a second the guest pings; the host answers with its clock.
 * With the round trip measured, the host's clock is its answer plus half the trip. The estimate trusts the quickest
 * of the last several trips (the least delayed) and moves at most 10 ms an answer, so jitter never shakes it.
 */
export class HostClock {
  private off: number | null = null;
  private recent: { rtt: number; v: number }[] = [];
  rtt = 0;
  /** an answer: the ping went out at local race time `sentT`, the host's clock read `hostT`, it is now `localT` */
  pong(sentT: number, hostT: number, localT: number): void {
    const rtt = Math.max(0, localT - sentT);
    this.recent.push({ rtt, v: hostT + rtt / 2 - localT });
    if (this.recent.length > 8) this.recent.shift();
    const best = this.recent.reduce((a, b) => (b.rtt < a.rtt ? b : a));
    this.rtt = best.rtt;
    if (this.off === null || Math.abs(best.v - this.off) > 0.25) this.off = best.v;
    else this.off += Math.max(-0.01, Math.min(0.01, best.v - this.off));
  }
  /** the host's race clock now (before the first answer: the local one) */
  now(localT: number): number {
    return localT + (this.off ?? 0);
  }
  reset(): void {
    this.off = null;
    this.recent = [];
  }
}
