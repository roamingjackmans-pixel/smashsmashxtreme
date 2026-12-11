// Choosing which Uber each button does (per rider, in the Locker): quick Ubers swap among L1 R1 L2 R2, long ones
// between L1+L2 and R1+R2, L2+R2 stays. The race does the chosen Uber, and the Trick Book still credits the right one.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { cleanUberOrder, riderById, UBER_BITS, withUberOrder } from '../src/data/riders';
import { bookFor } from '../src/data/tricks';
import { noInput, Sim, type Input, type SimEvent } from '../src/game/sim';
import { profile, setUberButton, uberOrderFor } from '../src/save';

describe('Uber buttons', () => {
  it('orders only move Ubers within their kind', () => {
    expect(cleanUberOrder(undefined)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(cleanUberOrder([3, 0, 1, 2, 5, 4, 6])).toEqual([3, 0, 1, 2, 5, 4, 6]);
    // a quick Uber on a long button (or a repeat) is not allowed: that kind goes back to normal
    expect(cleanUberOrder([4, 1, 2, 3, 0, 5, 6])).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(cleanUberOrder([1, 1, 2, 3, 5, 4, 6])).toEqual([0, 1, 2, 3, 5, 4, 6]);
  });
  it('putting an Uber on a button swaps it with the one that was there', () => {
    profile.uberOrder = {};
    setUberButton('roxy', 1, 3);
    expect(uberOrderFor('roxy')).toEqual([0, 3, 2, 1, 4, 5, 6]);
    setUberButton('roxy', 4, 5);
    expect(uberOrderFor('roxy')).toEqual([0, 3, 2, 1, 5, 4, 6]);
  });
  it('in a race, R1 does the Uber you put there, and the Trick Book credits that Uber', () => {
    const order = [0, 3, 2, 1, 4, 5, 6];
    const sim = new Sim(COURSES[0], 'race', false, [{ riderId: 'roxy', name: 'R', outfit: 0, gear: 'b-x', local: true, human: true, bot: false, uberOrder: order }], 1);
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
    r.y += 120;
    r.vy = 12;
    r.airT = 0.3;
    r.xtreme = true;
    r.xtremeT = 15;
    step({ boost: true, grabs: UBER_BITS[1] }, 8);
    const base = riderById('roxy');
    expect(r.uber).toBe(1);
    expect(r.rider.ubers[1].name).toBe(base.ubers[3].name);
    for (let i = 0; i < 2000 && !r.grounded; i++) step({});
    const t = events.filter((e) => e.t === 'trick').pop() as SimEvent & { t: 'trick' };
    expect(t.name).toContain(base.ubers[3].name);
    expect(t.book).toContain('u3');
  });
  it('the Trick Book lists Ubers on your buttons, under their own ids', () => {
    const base = riderById('roxy');
    const book = bookFor(withUberOrder(base, [0, 3, 2, 1, 4, 5, 6]));
    const u3 = book.find((b) => b.id === 'u3')!;
    expect(u3.name).toContain(base.ubers[3].name);
    expect(u3.name).toContain('X+R1');
  });
});
