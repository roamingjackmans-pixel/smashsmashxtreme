// A showoff lasts until the clock runs out: reaching the bottom sends you back to the top with your points, not to the
// results. A race still finishes at the bottom.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { RIDERS } from '../src/data/riders';
import type { EventKind } from '../src/data/courses';
import { noInput, Sim } from '../src/game/sim';

function nearBottom(event: EventKind) {
  const course = COURSES.find((c) => c.id === 'megaramp')!;
  const sim = new Sim(course, event, false, [{ riderId: RIDERS[0].id, name: 'R', outfit: 0, gear: 'b-plank', local: true, human: true, bot: false }], 1);
  sim.countdown = 0;
  const r = sim.riders[0];
  r.s = sim.track.length - 20;
  r.x = 0;
  r.y = sim.track.groundY(r.s, 0);
  r.v = 30;
  r.score = 123456;
  const laps: number[] = [];
  for (let i = 0; i < 120; i++) {
    sim.step(1 / 60, new Map([[0, noInput()]]));
    for (const e of sim.events) if (e.t === 'lap') laps.push(e.r);
    sim.events.length = 0;
  }
  return { sim, r, laps };
}

describe('the bottom of the course', () => {
  it('in a showoff, back to the top with your points', () => {
    const { r, laps } = nearBottom('showoff');
    expect(laps).toEqual([0]);
    expect(r.finished).toBe(false);
    expect(r.s).toBeLessThan(200);
    expect(r.score).toBe(123456);
  });
  it('a showoff still ends when the clock runs out', () => {
    const { sim, r } = nearBottom('showoff');
    sim.clock = sim.timeLimit;
    sim.step(1 / 60, new Map([[0, noInput()]]));
    expect(r.finished).toBe(true);
  });
  it('a race finishes there', () => {
    const { r, laps } = nearBottom('race');
    expect(laps).toEqual([]);
    expect(r.finished).toBe(true);
  });
});
