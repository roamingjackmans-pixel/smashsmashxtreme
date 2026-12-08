// Ubers are held: hold the buttons to take one to 100% (and past it, for more points); let go and it ends, at once
// from 75% on, else it plays on to 75% first. Still in one at touchdown is a wipeout. With air enough, you can do
// another once one has ended. The animation follows: held, it keeps going; let go, it winds down.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { UBER_BITS } from '../src/data/riders';
import { Sim, noInput, type Input, type SimEvent } from '../src/game/sim';
import { uberShow, WIND_DOWN, type UberShow } from '../src/render/uberPace';

const DT = 1 / 60;

function inAir(height = 60, vy = 10) {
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
  r.y += height;
  r.vy = vy;
  r.airT = 0.3;
  r.xtreme = true;
  r.xtremeT = 15;
  return { sim, r, step, events };
}
const land = (o: ReturnType<typeof inAir>) => {
  for (let i = 0; i < 1200 && !o.r.grounded; i++) o.step({});
};
const trick = (o: ReturnType<typeof inAir>) => o.events.filter((e) => e.t === 'trick').pop() as (SimEvent & { t: 'trick' }) | undefined;
const progress = (o: ReturnType<typeof inAir>) => o.r.uberT / o.r.rider.ubers[o.r.uber].time;

describe('holding Ubers', () => {
  const slot = 1;
  const bits = UBER_BITS[slot];
  it('let go early: it plays on to 75%, ends there, and lands as a sketchy one', () => {
    const o = inAir();
    o.step({ boost: true, grabs: bits }, 8);
    expect(o.r.uber).toBe(slot);
    expect(progress(o)).toBeLessThan(0.5);
    // let go: it carries on by itself...
    o.step({}, 5);
    expect(o.r.uber).toBe(slot);
    // ...and ends at 75%
    for (let i = 0; i < 300 && o.r.uber >= 0; i++) o.step({});
    expect(o.r.uber).toBe(-1);
    expect(o.r.uberRuns[0].p).toBeGreaterThanOrEqual(0.75);
    expect(o.r.uberRuns[0].p).toBeLessThan(0.8);
    land(o);
    expect(o.r.crash).toBe(0);
    expect(trick(o)?.name).toContain('Sketchy');
  });
  it('held to 100% then let go: the full Uber', () => {
    const o = inAir();
    o.step({ boost: true, grabs: bits }, 8);
    for (let i = 0; i < 400 && progress(o) < 1; i++) o.step({ grabs: bits });
    o.step({}, 1);
    expect(o.r.uber).toBe(-1);
    land(o);
    expect(o.r.crash).toBe(0);
    const t = trick(o)!;
    expect(t.name).not.toContain('Sketchy');
    expect(t.name).toContain(o.r.rider.ubers[slot].name);
  });
  it('held past 100% it keeps scoring more', () => {
    const score = (hold: number) => {
      const o = inAir(90, 12);
      o.step({ boost: true, grabs: bits }, 8);
      for (let i = 0; i < 600 && progress(o) < hold; i++) o.step({ grabs: bits });
      o.step({}, 1);
      land(o);
      expect(o.r.crash).toBe(0);
      return trick(o)!.pts;
    };
    const full = score(1);
    const long = score(1.6);
    expect(long).toBeGreaterThan(full * 1.3);
  });
  it('still holding it when you touch down: a wipeout', () => {
    const o = inAir(20, 0);
    o.step({ boost: true, grabs: bits }, 8);
    for (let i = 0; i < 1200 && !o.r.grounded; i++) o.step({ grabs: bits });
    expect(o.r.crash).toBeGreaterThan(0);
  });
  it('with air enough, two Ubers in one jump', () => {
    const o = inAir(150, 14);
    o.step({ boost: true, grabs: UBER_BITS[0] }, 8);
    for (let i = 0; i < 400 && progress(o) < 1; i++) o.step({ grabs: UBER_BITS[0] });
    o.step({}, 3);
    expect(o.r.uber).toBe(-1);
    o.step({ boost: true, grabs: UBER_BITS[2] }, 8);
    expect(o.r.uber).toBe(2);
    for (let i = 0; i < 400 && progress(o) < 1; i++) o.step({ grabs: UBER_BITS[2] });
    o.step({}, 1);
    land(o);
    expect(o.r.crash).toBe(0);
    const t = trick(o)!;
    expect(t.name).toContain(o.r.rider.ubers[0].name);
    expect(t.name).toContain(o.r.rider.ubers[2].name);
  });
});

describe('the Uber animation', () => {
  it('eases in, keeps going while held, and winds down over a moment after letting go', () => {
    let s: UberShow | null = null;
    // held, past 100%
    for (let i = 0; i <= 120; i++) s = uberShow(s, 3, i * 0.012, 0.7, true, DT);
    expect(s!.env).toBe(1);
    expect(s!.t).toBeGreaterThan(1.4);
    // let go
    const t0 = s!.t;
    let frames = 0;
    while (s && frames < 100) {
      s = uberShow(s, -1, 0, 0.7, true, DT);
      frames++;
      if (s) expect(s.t).toBeGreaterThan(t0);
    }
    expect(frames * DT).toBeCloseTo(WIND_DOWN, 1);
    // touching down ends it at once
    expect(uberShow({ slot: 3, t: 0.8, env: 1, out: 1 }, -1, 0, 0.7, false, DT)).toBeNull();
  });
});
