// A grab takes a moment to reach: it only counts (points, its name in the trick, a tweak) once it has been held for
// GRAB_START. A tap of a grab button scores nothing.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { GRAB_START, Sim, noInput, type Input, type SimEvent } from '../src/game/sim';

const DT = 1 / 60;

function inAir() {
  const sim = new Sim(COURSES[0], 'race', false, [{ riderId: 'roxy', name: 'R', outfit: 0, gear: 'b-plank', local: true, human: true, bot: false }], 1);
  sim.countdown = 0;
  const r = sim.riders[0];
  const events: SimEvent[] = [];
  const step = (inp: Partial<Input>, n = 1) => {
    for (let i = 0; i < n; i++) {
      sim.step(DT, new Map([[0, { ...noInput(), ...inp }]]));
      events.push(...sim.events);
      sim.events.length = 0;
    }
  };
  step({}, 10);
  r.grounded = false;
  r.y += 30;
  r.vy = 8;
  r.airT = 0.3;
  const land = () => {
    for (let i = 0; i < 1200 && !r.grounded; i++) step({});
    return events.filter((e) => e.t === 'trick').pop() as (SimEvent & { t: 'trick' }) | undefined;
  };
  return { r, step, land };
}

describe('grabs take a moment to reach', () => {
  it('a tap of a grab counts for nothing', () => {
    const o = inAir();
    o.step({ grabs: 1 }, Math.floor(GRAB_START / DT) - 3);
    expect(o.r.grab).toBe(1);
    expect(o.r.grabsUsed).toEqual([]);
    expect(o.r.grabTime).toBe(0);
    o.step({}, 1);
    expect(o.land()).toBeUndefined();
    expect(o.r.crash).toBe(0);
  });

  it('held past the reach it counts, and only the time after it scores', () => {
    const o = inAir();
    o.step({ grabs: 1 }, Math.round((GRAB_START + 0.5) / DT));
    expect(o.r.grabsUsed).toEqual([1]);
    expect(o.r.grabTime).toBeGreaterThan(0.45);
    expect(o.r.grabTime).toBeLessThan(0.55);
    o.step({}, 1);
    const t = o.land();
    expect(t?.name).toMatch(/Melon|Safety|Grab/);
  });

  it('switching grabs starts the reach again; a tweak only once the grab is in', () => {
    const o = inAir();
    o.step({ grabs: 1, boost: true }, 6);
    expect(o.r.tweak).toBe(false);
    o.step({ grabs: 1, boost: true }, Math.round(GRAB_START / DT));
    expect(o.r.tweak).toBe(true);
    o.step({ grabs: 2 }, 5);
    expect(o.r.grabsUsed).toEqual([1]);
    o.step({ grabs: 2 }, Math.round(GRAB_START / DT));
    expect(o.r.grabsUsed).toEqual([1, 2]);
  });
});
