// Jumping is a wind-up: a tap barely leaves the snow, about half a second of crouch is a full jump, and landing
// takes the crouch away (no hopping again until you wind up again).
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { Sim, noInput, type Input } from '../src/game/sim';

const DT = 1 / 60;

function rider() {
  const sim = new Sim(COURSES[0], 'race', false, [{ riderId: 'fern', name: 'Fern', outfit: 0, gear: 'b-x', local: true, human: true, bot: false }], 1);
  sim.countdown = 0;
  return sim;
}
function step(sim: Sim, inp: Partial<Input>, frames: number): void {
  for (let i = 0; i < frames; i++) sim.step(DT, new Map([[0, { ...noInput(), ...inp }]]));
}
/** hold jump for `hold` seconds, let go, and return the most height above the snow */
function jumpHeight(hold: number): number {
  const sim = rider();
  step(sim, {}, 30);
  const r = sim.riders[0];
  step(sim, { jump: true }, Math.round(hold / DT));
  let top = 0;
  for (let i = 0; i < 180; i++) {
    step(sim, {}, 1);
    top = Math.max(top, r.y - sim.track.groundY(r.s, r.x));
    if (r.grounded && i > 5) break;
  }
  return top;
}

describe('jumping', () => {
  it('a tap barely leaves the snow; half a second is a full jump', () => {
    const tap = jumpHeight(0.05);
    const half = jumpHeight(0.5);
    const long = jumpHeight(1.0);
    expect(tap).toBeLessThan(0.15);
    expect(half).toBeGreaterThan(1.2);
    // past half a second there is nothing more to wind up
    expect(Math.abs(long - half)).toBeLessThan(half * 0.1);
  });

  it('landing takes the crouch away', () => {
    const sim = rider();
    step(sim, {}, 30);
    const r = sim.riders[0];
    // a full jump, then keep holding jump all the way through the landing
    step(sim, { jump: true }, 30);
    step(sim, {}, 1);
    let landed = false;
    for (let i = 0; i < 240 && !landed; i++) {
      step(sim, { jump: true }, 1);
      landed = r.grounded;
    }
    expect(landed).toBe(true);
    expect(r.charge).toBeLessThan(0.05);
    // letting go right after landing is only a tiny hop
    step(sim, { jump: true }, 2);
    const y0 = r.y;
    let top = 0;
    for (let i = 0; i < 60; i++) {
      step(sim, {}, 1);
      top = Math.max(top, r.y - sim.track.groundY(r.s, r.x));
    }
    expect(top).toBeLessThan(0.15);
    void y0;
  });
});
