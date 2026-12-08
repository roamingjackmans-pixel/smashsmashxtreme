// The XTREME clock: it holds less the longer XTREME has been lit (15 s at first, 8 s by half a minute, 6 s by a
// minute), and a trick refills it by how big it was.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { RIDERS } from '../src/data/riders';
import { noInput, Sim, XTREME_FULL, xtremeCap } from '../src/game/sim';

const lit = () => {
  const sim = new Sim(COURSES[0], 'race', false, [{ riderId: RIDERS[0].id, name: 'R', outfit: 0, gear: 'b-plank', local: true, human: true, bot: false }], 1);
  sim.countdown = 0;
  const r = sim.riders[0];
  r.xtreme = true;
  r.xtremeT = 15;
  r.xtremeAge = 0;
  const bank = (name: string, pts: number) => (sim as unknown as { bank: (r: unknown, n: string, p: number, b: string[], u: boolean) => void }).bank(r, name, pts, [], false);
  return { sim, r, bank };
};

describe('the XTREME clock', () => {
  it('holds less the longer XTREME lasts', () => {
    expect(xtremeCap(0)).toBe(15);
    expect(xtremeCap(30)).toBeCloseTo(8);
    expect(xtremeCap(60)).toBeCloseTo(6);
    expect(xtremeCap(300)).toBe(6);
  });
  it('after half a minute lit, a full clock is only 8 s', () => {
    const { sim, r } = lit();
    for (let i = 0; i < 60 * 30; i++) {
      r.xtremeT = 99;
      sim.step(1 / 60, new Map([[0, noInput()]]));
    }
    expect(r.xtremeT).toBeLessThanOrEqual(8.05);
    expect(r.xtremeT).toBeGreaterThan(7.5);
  });
  it('a quick rail tap barely refills it; a big Uber trick fills it right up', () => {
    const { r, bank } = lit();
    r.xtremeT = 1;
    // a one-second grind banks about 550
    bank('Rail Grind', 550);
    expect(r.xtremeT).toBeLessThan(3);
    r.xtremeT = 1;
    bank('Double Uber (Big + Bigger) + Double Back Flip', XTREME_FULL + 3000);
    expect(r.xtremeT).toBeCloseTo(xtremeCap(r.xtremeAge));
  });
});
