// Ubers always play to 100% (let go before then and they finish themselves) and only land once done; hold the buttons
// past 100% for more points, let go to end it. Still in one at touchdown is a wipeout. With air enough, you can do
// another once one has ended, and several in one jump multiply each other. The animation follows the hold.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { UBER_BITS } from '../src/data/riders';
import { Sim, UBER_SLOW, noInput, type Input, type SimEvent } from '../src/game/sim';
import { LAND_FINISH, LOCK, uberShow, WIND_DOWN, type UberShow } from '../src/render/uberPace';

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
  it('let go early: it plays on to 100% by itself, ends there, and lands', () => {
    const o = inAir();
    o.step({ boost: true, grabs: bits }, 8);
    expect(o.r.uber).toBe(slot);
    expect(progress(o)).toBeLessThan(0.5);
    // let go: it carries on by itself...
    o.step({}, 5);
    expect(o.r.uber).toBe(slot);
    // ...and ends at 100%
    for (let i = 0; i < 400 && o.r.uber >= 0; i++) o.step({});
    expect(o.r.uber).toBe(-1);
    expect(o.r.uberRuns[0].p).toBeGreaterThanOrEqual(1);
    expect(o.r.uberRuns[0].p).toBeLessThan(1.05);
    land(o);
    expect(o.r.crash).toBe(0);
    expect(trick(o)?.name).toBe(o.r.rider.ubers[slot].name);
  });
  it('an Uber not done by touchdown is a wipeout', () => {
    const o = inAir(2, 0);
    o.step({ boost: true, grabs: bits }, 8);
    expect(o.r.uber).toBe(slot);
    for (let i = 0; i < 600 && !o.r.grounded; i++) o.step({});
    expect(o.r.crash).toBeGreaterThan(0);
  });
  it('takes 15% longer than its listed time at the base rate (the gear flying back on comes after)', () => {
    expect(UBER_SLOW).toBe(1.15);
  });
  it('two Ubers at 125% are worth more than one held to 250%', () => {
    const one = () => {
      const o = inAir(220, 14);
      o.step({ boost: true, grabs: bits }, 8);
      for (let i = 0; i < 2000 && progress(o) < 2.5; i++) o.step({ grabs: bits });
      o.step({}, 1);
      land(o);
      expect(o.r.crash).toBe(0);
      return trick(o)!.pts;
    };
    const two = () => {
      const o = inAir(220, 14);
      for (let k = 0; k < 2; k++) {
        o.step({ boost: true, grabs: bits }, 8);
        for (let i = 0; i < 1000 && progress(o) < 1.25; i++) o.step({ grabs: bits });
        o.step({}, 3);
        expect(o.r.uber).toBe(-1);
        // (the next one waits for the gear to be back on)
        for (let i = 0; i < 200 && o.r.uberDown > 0; i++) o.step({});
      }
      land(o);
      expect(o.r.crash).toBe(0);
      const t = trick(o)!;
      expect(t.name).toContain('Double Uber');
      return t.pts;
    };
    expect(two()).toBeGreaterThan(one());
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
    // not until the board or skis are back on the feet
    o.step({ boost: true, grabs: UBER_BITS[2] }, 8);
    expect(o.r.uber).toBe(-1);
    for (let i = 0; i < 200 && o.r.uberDown > 0; i++) o.step({});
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
    // a wipeout ends it at once; so does touching down still in it (that is a wipeout too)
    expect(uberShow({ slot: 3, t: 0.8, env: 1, out: 1 }, -1, 0, 0.7, false, DT, true)).toBeNull();
    expect(uberShow({ slot: 3, t: 0.8, env: 1, out: 1 }, 3, 0.8, 0.7, false, DT)).toBeNull();
  });
  it('winding down: the pose unwinds first, then the board or skis are back on for the last part', () => {
    let s: UberShow | null = { slot: 3, t: 1, env: 1, out: 1 };
    let lockedAt = -1;
    for (let i = 0; s && i < 200; i++) {
      s = uberShow(s, -1, 0, 0.7, true, DT);
      if (s && s.out < LOCK && lockedAt < 0) lockedAt = i * DT;
      if (s && s.out < LOCK) expect(s.env).toBe(0);
    }
    // a good half second in all, the last part with the gear back on the feet
    expect(WIND_DOWN).toBeGreaterThanOrEqual(0.6);
    expect(lockedAt).toBeCloseTo(WIND_DOWN * (1 - LOCK), 1);
  });
  it('landing while winding down finishes it quickly on the snow', () => {
    let s: UberShow | null = { slot: 3, t: 1, env: 0.5, out: 0.7 };
    let frames = 0;
    while (s && frames < 100) {
      s = uberShow(s, -1, 0, 0.7, false, DT);
      frames++;
    }
    expect(frames * DT).toBeLessThanOrEqual(LAND_FINISH + DT);
  });
});
