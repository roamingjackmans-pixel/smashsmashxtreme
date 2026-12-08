// XTREME is not forever: it runs out ~15 s after your last trick unless you keep landing them. And brushing the side
// walls or the ridge between two trails glances you off without stopping you.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { Sim, XTREME_FULL, XTREME_HOLD, noInput, type Input } from '../src/game/sim';

function one() {
  const sim = new Sim(COURSES[0], 'race', false, [{ riderId: 'skye', name: 'R', outfit: 0, gear: 's-rent', local: true, human: true, bot: false }], 1);
  sim.countdown = 0;
  const r = sim.riders[0];
  const step = (inp: Partial<Input>, n = 1) => {
    for (let i = 0; i < n; i++) sim.step(1 / 60, new Map([[0, { ...noInput(), ...inp }]]));
  };
  return { sim, r, step };
}

describe('XTREME', () => {
  it('fades after riding along with no tricks, and boosting the whole time does not keep it', () => {
    const { r, step } = one();
    step({}, 10);
    r.xtreme = true;
    r.xtremeT = XTREME_HOLD;
    let t = 0;
    while (r.xtreme && t < 40 * 60) {
      // stay on the snow: pull the rider back down if a ramp lip pops them
      if (!r.grounded && r.grind < 0) r.vy = Math.min(r.vy, -20);
      step({ boost: true });
      t++;
    }
    expect(r.xtreme).toBe(false);
    expect(t / 60).toBeGreaterThan(XTREME_HOLD - 1);
    // (a rail grind on the way banks points and refills it once or twice, so allow some slack)
    expect(t / 60).toBeLessThan(XTREME_HOLD * 2.5);
  });
  it('a big enough landed trick fills the clock back up', () => {
    const { sim, r, step } = one();
    step({}, 10);
    r.xtreme = true;
    r.xtremeT = 3;
    r.xtremeAge = 0;
    (sim as unknown as { bank: (r: unknown, n: string, p: number, b: string[], u: boolean) => void }).bank(r, 'Test', XTREME_FULL, [], false);
    expect(r.xtremeT).toBe(XTREME_HOLD);
  });
});

describe('walls', () => {
  // ride hard into the outer wall of a trail (one trail, then each side of a split) for two seconds
  for (const [s0, side] of [[2000, 1], [3000, -1], [5000, 1]] as const)
    it(`steering into the wall at s=${s0} keeps most of your speed`, () => {
      const { sim, r, step } = one();
      const T = sim.track;
      step({}, 10);
      r.s = s0;
      const ls = T.lanes(s0);
      const L = side > 0 ? ls[ls.length - 1] : ls[0];
      r.x = side > 0 ? L[1] - 3 : L[0] + 3;
      r.y = T.groundY(r.s, r.x);
      r.v = 28;
      r.head = 0.5 * side;
      step({ steer: side }, 120);
      expect(r.v).toBeGreaterThan(16);
    });
  it('steering into the ridge between two trails keeps most of your speed', () => {
    const { sim, r, step } = one();
    const T = sim.track;
    let s = 200;
    while (T.ridge(s).I < 6 && s < 7000) s += 5;
    s += 30;
    step({}, 10);
    r.s = s;
    r.x = T.ridge(s).c - T.ridge(s).I * 0.75 - 1;
    r.y = T.groundY(r.s, r.x);
    r.v = 28;
    r.head = 0.5;
    step({ steer: 1 }, 120);
    expect(r.v).toBeGreaterThan(16);
  });
});
