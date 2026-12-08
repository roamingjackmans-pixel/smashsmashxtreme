// Clipping the side of a ramp at the last moment never launches you higher than riding its face dead on.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { Sim, noInput } from '../src/game/sim';

function launch(courseIdx: number, rampIdx: number, side: boolean): number {
  const sim = new Sim(COURSES[courseIdx], 'race', false, [{ riderId: 'brick', name: 'R', outfit: 0, gear: 'b-plank', local: true, human: true, bot: false }], 1);
  sim.countdown = 0;
  const r = sim.riders[0];
  const T = sim.track;
  const rp = T.ramps[rampIdx];
  const lip = rp.s0 + rp.len;
  if (side) {
    // just outside its right edge, a few metres before the lip, cutting in across it
    r.s = lip - 3.5;
    r.x = rp.x1 + 0.4;
    r.head = -0.35;
  } else {
    r.s = rp.s0 - 12;
    r.x = (rp.x0 + rp.x1) / 2;
    r.head = 0;
  }
  r.y = T.groundY(r.s, r.x);
  r.v = 26;
  let top = -1e9;
  let flew = false;
  for (let i = 0; i < 240; i++) {
    sim.step(1 / 60, new Map([[0, noInput()]]));
    if (!r.grounded) flew = true;
    if (flew) top = Math.max(top, r.y - T.baseY(lip, r.x));
    if (flew && r.grounded) break;
  }
  return flew ? top : 0;
}

describe('ramp sides', () => {
  it('clipping a ramp side at the lip flies no higher than hitting it dead on', () => {
    let checked = 0;
    for (const ci of [0, 1, 2]) {
      const T = new Sim(COURSES[ci], 'race', false, [], 1).track;
      T.ramps.forEach((rp, i) => {
        if (i % 3 || rp.s0 < 150 || T.lanes(rp.s0).length > 1 || rp.x1 + 3 > T.wAt(rp.s0)) return;
        const dead = launch(ci, i, false);
        const side = launch(ci, i, true);
        if (dead <= 0) return;
        checked++;
        expect(side, `course ${ci} ramp ${i}`).toBeLessThanOrEqual(dead * 1.05 + 0.2);
      });
    }
    expect(checked).toBeGreaterThan(5);
  });
});
