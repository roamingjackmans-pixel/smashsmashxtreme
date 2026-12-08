// Bots: pick a line (ramps, rails, item boxes, the inside of turns), dodge rocks, trick to fit the air they get,
// boost and use items. `skill` (0-1) is how well they do all of it.
import type { Input, RState, Sim } from './sim';
import { noInput } from './sim';

export function botInput(sim: Sim, r: RState, dt: number): Input {
  const inp = noInput();
  const T = sim.track;
  const b = r.brain;
  const sk = r.skill;
  const showoff = sim.event === 'showoff';
  if (r.crash > 0 || r.finished) return inp;

  if (r.grounded || r.grind >= 0) {
    // choose a target line from what is coming up
    const ahead = r.s + 18 + r.v * 0.8;
    let tx = -Math.sign(T.yawAt(r.s + 40) - T.yawAt(r.s)) * T.wAt(r.s) * 0.35;
    let want = 0;
    for (const rp of T.ramps) {
      if (rp.s0 + rp.len < r.s + 4 || rp.s0 > ahead + 30) continue;
      const pri = rp.big ? 3 : showoff ? 2 : 1 + sk;
      if (pri > want) {
        want = pri;
        tx = (rp.x0 + rp.x1) / 2;
      }
      // pre-wind before the lip
      const lip = rp.s0 + rp.len;
      if (r.s > lip - r.v * (0.35 + 0.25 * sk) && r.s < lip && Math.abs(r.x - (rp.x0 + rp.x1) / 2) < (rp.x1 - rp.x0) / 2) inp.jump = r.s < lip - 0.6;
    }
    if (showoff || sk > 0.5)
      for (const rl of T.rails) {
        if (rl.s0 < r.s + 6 || rl.s0 > ahead) continue;
        if (want < 2) {
          want = 2;
          tx = rl.x0;
        }
        if (Math.abs(r.x - rl.x0) < 1 && rl.s0 - r.s < 4) inp.jump = true;
      }
    if (sim.items && !r.item && want < 2)
      for (const bx of T.boxes) {
        if (bx.s < r.s + 5 || bx.s > ahead + 20) continue;
        let best = bx.xs[0];
        for (const x of bx.xs) if (Math.abs(x - r.x) < Math.abs(best - r.x)) best = x;
        tx = best;
        want = 2;
      }
    for (const p of T.pads) if (p.s > r.s + 5 && p.s < ahead && want < 2) tx = p.x;
    // dodge rocks
    for (const h of T.hazards) {
      if (h.s < r.s || h.s > r.s + 30 + r.v * 0.5) continue;
      const projected = r.x + Math.sin(r.head) * (h.s - r.s);
      if (Math.abs(projected - h.x) < h.r + 2.2 && sk > 0.15) tx = h.x + (r.x > h.x ? 1 : -1) * (h.r + 3.5);
    }
    // and items in flight that are near
    for (const p of sim.projs) if (p.kind === 'mine' && p.s > r.s && p.s - r.s < 25 && Math.abs(p.x - r.x) < 3) tx = p.x + (r.x > p.x ? 4 : -4);
    b.targetX += (tx - b.targetX) * Math.min(1, dt * (2 + sk * 4));
    const desired = Math.atan2(b.targetX - r.x, 14 + r.v * 0.4);
    inp.steer = Math.max(-1, Math.min(1, (desired - r.head) * 3));
    inp.up = Math.abs(inp.steer) < 0.3 ? 1 : 0;
    // boost on the straights
    if (!showoff && r.boost > 0.25 + (1 - sk) * 0.3 && Math.abs(r.head) < 0.3) inp.boost = true;
    if (r.xtreme && !showoff) inp.boost = true;
    // shove a neighbour now and then
    if (!showoff && sk > 0.4 && sim.clock > 12) for (const o of sim.riders) if (o !== r && Math.abs(o.s - r.s) < 2.5 && Math.abs(o.x - r.x) < 2.2 && sim.rnd() < 0.0025) inp.shove = true;
    // plan the next air
    b.plan = 0;
  } else {
    // in the air: how long until we land?
    const g = 15 * (1.08 - r.stats.air * 0.022);
    let h = r.y - T.groundY(r.s + r.v * 0.6, r.x);
    const tLand = (r.vy + Math.sqrt(Math.max(0, r.vy * r.vy + 2 * g * Math.max(0, h)))) / g;
    if (b.plan === 0) {
      b.plan = 1;
      const R = sim.rnd;
      b.spinDir = R() < 0.5 ? -1 : 1;
      b.flipDir = R() < 0.25 + sk * 0.25 && tLand > 1.4 ? (R() < 0.5 ? 1 : -1) : 0;
      b.grab = [1, 2, 4, 8, 3, 5, 9, 6, 10, 12][Math.floor(R() * 10)];
      b.uber = r.xtreme && tLand > r.rider.ubers[0].time + 0.3 && R() < 0.8;
      if (b.uber) b.grab = [1, 2, 4, 8][Math.floor(R() * 4)];
    }
    const spinRate = 5 + r.stats.tricks * 0.6;
    const margin = 0.35 - sk * 0.2 + (sim.rnd() < 0.002 * (1 - sk) ? 0.6 : 0);
    if (b.uber && r.uber < 0 && !r.uberUsed) {
      inp.boost = true;
      inp.grabs = b.grab;
    } else if (r.uber < 0) {
      // keep spinning while the rest of the spin fits; grab in the middle of the air
      const half = Math.PI / spinRate;
      if (tLand > half + margin + 0.1) inp.steer = b.spinDir;
      if (b.flipDir && tLand > (2 * Math.PI) / (4 + r.stats.tricks * 0.38) * 0.6 + margin) inp.up = b.flipDir;
      if (r.airT > 0.15 && tLand > 0.35 + margin && (showoff || sk > 0.3)) inp.grabs = b.grab;
    }
    h = 0;
    void h;
  }
  // items
  if (r.item && r.roll <= 0) {
    b.itemWait += dt;
    const it = r.item;
    let use = b.itemWait > 3 + (1 - sk) * 4;
    if (it === 'snowball' || it === 'avalanche') use ||= sim.riders.some((o) => o !== r && o.s > r.s && o.s - r.s < 40 && Math.abs(o.x - r.x) < 6);
    if (it === 'mine') use ||= sim.riders.some((o) => o !== r && o.s < r.s && r.s - o.s < 15);
    if (it === 'rocket' || it === 'yeti' || it === 'blizzard') use ||= b.itemWait > 1;
    if (it === 'shield') use ||= true;
    if (use) {
      inp.item = true;
      b.itemWait = 0;
    }
  }
  return inp;
}
