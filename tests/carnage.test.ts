// Carnage: a race with every item where every 10,000 points takes a second off your finishing time; the final places
// go by that, and the results board ends in the same order.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { RIDERS } from '../src/data/riders';
import { botInput } from '../src/game/bot';
import { carnageTime, Sim } from '../src/game/sim';
import { carnageOrder } from '../src/ui/carnage';

describe('Carnage', () => {
  it('points come off the time', () => {
    expect(carnageTime(120, 50000)).toBeCloseTo(115);
    expect(carnageTime(100, 0)).toBe(100);
  });
  it('always has items, even if asked without', () => {
    const sim = new Sim(COURSES[0], 'carnage', false, [], 1);
    expect(sim.items).toBe(true);
    expect(sim.timeLimit).toBe(0);
  });
  it('second over the line with lots of points can win', () => {
    const sim = new Sim(COURSES[0], 'carnage', true, RIDERS.slice(0, 3).map((r) => ({ riderId: r.id, name: r.name, outfit: 0, gear: 'b-plank', local: true, human: false, bot: true })), 1);
    const [a, b, c] = sim.riders;
    for (const r of sim.riders) r.finished = true;
    a.finishT = 100;
    a.score = 10000; // 99
    b.finishT = 102;
    b.score = 60000; // 96
    c.finishT = 101;
    c.score = 0; // 101
    sim.places();
    expect([b.place, a.place, c.place]).toEqual([1, 2, 3]);
    const order = carnageOrder(sim.riders.map((r) => ({ idx: r.idx, name: r.name, time: r.finishT, score: r.score, me: false, bot: true })));
    expect(order.map((r) => r.idx)).toEqual([b.idx, a.idx, c.idx]);
  });
  it('a bot Carnage runs to the end', () => {
    const sim = new Sim(COURSES[0], 'carnage', true, RIDERS.slice(0, 4).map((r) => ({ riderId: r.id, name: r.name, outfit: 0, gear: 'b-plank', local: true, human: false, bot: true, skill: 0.8 })), 3);
    sim.countdown = 0;
    let items = 0;
    for (let i = 0; i < 60 * 400 && sim.riders.some((r) => !r.finished); i++) {
      sim.step(1 / 60, new Map(sim.riders.map((r) => [r.idx, botInput(sim, r, 1 / 60)])));
      items += sim.events.filter((e) => e.t === 'fire').length;
      sim.events.length = 0;
    }
    expect(sim.riders.every((r) => r.finished)).toBe(true);
    expect(items).toBeGreaterThan(0);
    // final places follow time less points
    const byAdj = [...sim.riders].sort((x, y) => carnageTime(x.finishT, x.score) - carnageTime(y.finishT, y.score));
    expect(byAdj.map((r) => r.place)).toEqual([1, 2, 3, 4]);
  }, 60000);
});
