// The bottom of the course. A race (and Carnage) finishes as you cross it. A showoff ends there too, but never in the
// middle of a trick: crossing in the air, you come down first, the trick counts, then you are finished.
import { describe, expect, it } from 'vitest';
import type { EventKind } from '../src/data/courses';
import { COURSES } from '../src/data/courses';
import { RIDERS } from '../src/data/riders';
import { noInput, Sim, type Input } from '../src/game/sim';

function overTheLine(event: EventKind, inAir: boolean) {
  const course = COURSES.find((c) => c.id === 'sunpeak')!;
  const sim = new Sim(course, event, false, [{ riderId: RIDERS[0].id, name: 'R', outfit: 0, gear: 'b-plank', local: true, human: true, bot: false }], 1);
  sim.countdown = 0;
  const r = sim.riders[0];
  const T = sim.track;
  r.s = T.length - 8;
  r.x = 0;
  r.y = T.groundY(r.s, 0) + (inAir ? 12 : 0);
  r.grounded = !inAir;
  r.vy = inAir ? 4 : 0;
  r.airT = inAir ? 0.5 : 0;
  r.v = 25;
  const tricks: string[] = [];
  let finishedInAir = false;
  const step = (inp: Partial<Input>) => {
    sim.step(1 / 60, new Map([[0, { ...noInput(), ...inp }]]));
    for (const e of sim.events) if (e.t === 'trick') tricks.push(e.name);
    sim.events.length = 0;
    if (r.finished && !r.grounded) finishedInAir = true;
  };
  return { sim, r, step, tricks, finishedInAir: () => finishedInAir };
}

describe('the bottom of the course', () => {
  it('a showoff crossed in the air: land first, the trick counts, then finished', () => {
    const o = overTheLine('showoff', true);
    // spin a 360 over the line, then let go
    for (let i = 0; i < 40; i++) o.step({ steer: 1 });
    expect(o.r.s).toBeGreaterThan(o.sim.track.length);
    expect(o.r.finished).toBe(false);
    for (let i = 0; i < 300 && !o.r.finished; i++) o.step({});
    expect(o.r.finished).toBe(true);
    expect(o.finishedInAir()).toBe(false);
    expect(o.tricks.length).toBeGreaterThan(0);
  });
  it('a showoff crossed on the snow finishes there and then', () => {
    const o = overTheLine('showoff', false);
    for (let i = 0; i < 40 && !o.r.finished; i++) o.step({});
    expect(o.r.finished).toBe(true);
  });
  it('a race finishes as you cross the line, in the air or not', () => {
    const o = overTheLine('race', true);
    for (let i = 0; i < 40 && !o.r.finished; i++) o.step({});
    expect(o.r.finished).toBe(true);
  });
});
