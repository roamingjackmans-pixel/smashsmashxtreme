// Every Uber of a kind takes about as long as the others (within 10%), and after letting go of one the board or skis
// have to be back on the feet before touchdown: land while they are still flying back and it is a wipeout.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { RIDERS, SHOP_UBERS, UBER_BITS, UBER_TIERS } from '../src/data/riders';
import { noInput, Sim, UBER_GEAR_BACK, type Input, type SimEvent } from '../src/game/sim';

describe('Uber lengths', () => {
  it('each kind of Uber (quick, long, crazy) takes the same time, give or take 10%', () => {
    UBER_TIERS.forEach((tier, k) => {
      const times = [...RIDERS.flatMap((r) => tier.map((s) => r.ubers[s].time)), ...SHOP_UBERS.filter((u) => u.tier === k).map((u) => u.time)];
      const mid = times.reduce((a, b) => a + b, 0) / times.length;
      for (const t of times) expect(Math.abs(t / mid - 1)).toBeLessThanOrEqual(0.1);
    });
  });
});

describe('gear back on before landing', () => {
  const setup = () => {
    const sim = new Sim(COURSES[0], 'race', false, [{ riderId: 'roxy', name: 'R', outfit: 0, gear: 'b-x', local: true, human: true, bot: false }], 1);
    sim.countdown = 0;
    const r = sim.riders[0];
    const events: SimEvent[] = [];
    const step = (inp: Partial<Input>, n = 1) => {
      for (let i = 0; i < n; i++) {
        sim.step(1 / 60, new Map([[0, { ...noInput(), ...inp }]]));
        events.push(...sim.events);
        sim.events.length = 0;
      }
    };
    step({}, 10);
    r.grounded = false;
    r.y += 200;
    r.vy = 12;
    r.airT = 0.3;
    r.xtreme = true;
    r.xtremeT = 15;
    step({ boost: true, grabs: UBER_BITS[0] }, 8);
    expect(r.uber).toBe(0);
    // let go: it plays to 100% and ends
    for (let i = 0; i < 600 && r.uber >= 0; i++) step({});
    expect(r.uber).toBe(-1);
    const touchDown = () => {
      r.y = sim.track.groundY(r.s, r.x) + 0.01;
      r.vy = -4;
      step({}, 3);
    };
    return { sim, r, step, events, touchDown };
  };
  it('touching down while the gear is still flying back is a wipeout', () => {
    const { r, touchDown } = setup();
    expect(r.uberDown).toBeGreaterThan(0.3);
    touchDown();
    expect(r.crash).toBeGreaterThan(0);
  });
  it('once it is back on, the Uber lands', () => {
    const { r, step, events, touchDown } = setup();
    step({}, Math.ceil(UBER_GEAR_BACK * 60) + 2);
    expect(r.uberDown).toBe(0);
    touchDown();
    expect(r.crash).toBeLessThanOrEqual(0);
    expect(events.some((e) => e.t === 'trick' && e.uber)).toBe(true);
  });
  it('no grab and no new Uber until the gear is back on; held through, the next one starts the moment it is', () => {
    const { r, step } = setup();
    step({ grabs: 2 }, 5);
    expect(r.grab).toBe(0);
    step({ boost: true, grabs: UBER_BITS[1] }, 5);
    expect(r.uber).toBe(-1);
    expect(r.uberWait).toBeLessThan(0);
    for (let i = 0; i < 120 && r.uber < 0; i++) step({ boost: true, grabs: UBER_BITS[1] });
    expect(r.uber).toBe(1);
    expect(r.uberDown).toBe(0);
  });
  it('a grab held through the gear coming back starts once it is on', () => {
    const { r, step } = setup();
    step({ grabs: 2 }, 3);
    expect(r.grab).toBe(0);
    for (let i = 0; i < 120 && r.uberDown > 0; i++) step({ grabs: 2 });
    step({ grabs: 2 });
    expect(r.grab).toBe(2);
  });
});
