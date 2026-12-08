// Rails catch you when you come back down on them (even mid-turn), and with XTREME lit every one of the six Ubers
// fires with X and its buttons in any order: X first, the grab first, or the grab held and then X.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { RIDERS, UBER_BITS } from '../src/data/riders';
import { Sim, noInput, type Input } from '../src/game/sim';

function one(rider = 'mach') {
  const sim = new Sim(COURSES[0], 'race', false, [{ riderId: rider, name: 'R', outfit: 0, gear: rider === 'mach' ? 's-rent' : 'b-plank', local: true, human: true, bot: false }], 1);
  sim.countdown = 0;
  const r = sim.riders[0];
  const step = (inp: Partial<Input>, n = 1) => {
    for (let i = 0; i < n; i++) sim.step(1 / 60, new Map([[0, { ...noInput(), ...inp }]]));
  };
  return { sim, r, step };
}

describe('rails', () => {
  it('hop off a rail early, come back down on it turning: back to grinding, no wipeout', () => {
    const { sim, r, step } = one();
    const T = sim.track;
    const rl = T.rails.find((x) => x.s1 - x.s0 > 70)!;
    r.s = rl.s0 + 1;
    r.x = T.railX(rl, r.s);
    r.y = T.groundY(r.s, r.x);
    r.v = 20;
    step({}, 30);
    expect(r.grind).toBeGreaterThanOrEqual(0);
    step({ jump: true, steer: 1 }, 1);
    let crashed = false;
    let back = false;
    for (let i = 0; i < 120 && !back; i++) {
      // still holding the stick over: a spin is turning as the rail comes back up
      step({ steer: i < 25 ? 1 : 0 }, 1);
      crashed ||= r.crash > 0;
      back = r.grind >= 0 && i > 5;
    }
    expect(crashed).toBe(false);
    expect(back).toBe(true);
  });

  const onRail = () => {
    const o = one();
    const T = o.sim.track;
    const rl = T.rails.find((x) => !x.sky && x.s1 - x.s0 > 70)!;
    o.r.s = rl.s0 + 1;
    o.r.x = T.railX(rl, o.r.s);
    o.r.y = T.groundY(o.r.s, o.r.x);
    o.r.v = 20;
    o.step({}, 30);
    expect(o.r.grind).toBeGreaterThanOrEqual(0);
    return { ...o, rl };
  };
  for (const [name, inp, chamber, dir] of [
    ['spin right', { steer: 1 }, 1, 1],
    ['spin left', { steer: -1 }, 1, -1],
    ['back flip', { up: -1 }, 2, -1],
    ['front flip', { up: 1 }, 2, 1],
  ] as const)
    it(`chamber a ${name} on a rail: crouch while grinding, let go to pop off turning that way`, () => {
      const { r, step } = onRail();
      step({ jump: true, ...inp }, 30);
      // still grinding while wound up
      expect(r.grind).toBeGreaterThanOrEqual(0);
      expect(r.charge).toBeGreaterThan(0.9);
      step({}, 1);
      expect(r.grind).toBe(-1);
      expect(r.chamber).toBe(chamber);
      expect(r.chDir).toBe(dir);
      expect(chamber === 1 ? r.spinV * dir : r.flipV * dir).toBeGreaterThan(0);
      // and higher than a tap off the rail
      expect(r.vy).toBeGreaterThan(8);
    });

  it('a quick press that hops you on, let go at once, leaves you grinding', () => {
    const { sim, r, step } = one();
    const T = sim.track;
    const rl = T.rails.find((x) => !x.sky && x.s1 - x.s0 > 70)!;
    // beside the rail, just past its start, and a tap of jump
    r.s = rl.s0 + 8;
    r.x = T.railX(rl, r.s) + 0.8;
    r.y = T.groundY(r.s, r.x);
    r.v = 20;
    for (let i = 0; i < 6 && r.grind < 0; i++) step({ jump: true });
    expect(r.grind).toBeGreaterThanOrEqual(0);
    step({}, 20);
    expect(r.grind).toBeGreaterThanOrEqual(0);
  });

  it('crouched and wound up riding onto a rail: still crouched on it until you let go, then off flipping', () => {
    const { sim, r, step } = one();
    const T = sim.track;
    const rl = T.rails.find((x) => !x.sky && x.s1 - x.s0 > 70)!;
    r.s = rl.s0 - 14;
    r.x = T.railX(rl, rl.s0);
    r.y = T.groundY(r.s, r.x);
    r.v = 20;
    r.head = 0;
    // crouch and wind a back flip on the way in (a spin wind-up still turns you a little)
    for (let i = 0; i < 90 && r.grind < 0; i++) step({ jump: true, up: -1 });
    expect(r.grind).toBeGreaterThanOrEqual(0);
    expect(r.charge).toBeGreaterThan(0.3);
    // still holding: grinding, crouched
    step({ jump: true, up: -1 }, 20);
    expect(r.grind).toBeGreaterThanOrEqual(0);
    expect(r.charge).toBeGreaterThan(0.9);
    // let go: off the rail, already flipping that way
    step({}, 1);
    expect(r.grind).toBe(-1);
    expect(r.chamber).toBe(2);
    expect(r.chDir).toBe(-1);
  });

  it('riding off the end without jumping drops you to the snow, no launch', () => {
    const { r, step, sim, rl } = onRail();
    for (let i = 0; i < 600 && r.grind >= 0; i++) step({});
    expect(r.grind).toBe(-1);
    expect(r.vy).toBeLessThanOrEqual(0);
    const endY = sim.track.railY(rl, rl.s1);
    let top = r.y;
    let frames = 0;
    for (; frames < 120 && !r.grounded; frames++) {
      step({});
      top = Math.max(top, r.y);
    }
    expect(top).toBeLessThanOrEqual(endY + 0.05);
    // a step down, not a float out over the hill
    expect(frames).toBeLessThan(36);
    expect(r.grounded).toBe(true);
    expect(r.crash).toBe(0);
  });
});

describe('Ubers with XTREME lit', () => {
  const orders = {
    'X first': (step: (i: Partial<Input>, n?: number) => void, bits: number) => {
      step({ boost: true }, 3);
      step({ boost: true, grabs: bits }, 12);
    },
    'grab first': (step: (i: Partial<Input>, n?: number) => void, bits: number) => {
      step({ grabs: bits }, 1);
      step({ grabs: bits, boost: true }, 12);
    },
    'grab held, then X': (step: (i: Partial<Input>, n?: number) => void, bits: number) => {
      step({ grabs: bits }, 15);
      step({ grabs: bits, boost: true }, 12);
    },
  };
  for (const [name, press] of Object.entries(orders))
    for (const rider of ['mach', 'roxy'])
      it(`all six fire, ${name} (${rider})`, () => {
        UBER_BITS.forEach((bits, slot) => {
          const { r, step } = one(rider);
          step({}, 10);
          r.grounded = false;
          r.y += 60;
          r.vy = 0;
          r.xtreme = true;
          r.xtremeT = 15;
          press(step, bits);
          expect(r.uber, 'slot ' + slot).toBe(slot);
        });
      });
});

describe('Ubers land', () => {
  // on starting gear, every single-button Uber fits off a kicker and every two-button one off a big ramp
  const offRamp = (riderId: string, slot: number, big: boolean) => {
    const sim = new Sim(COURSES[0], 'race', false, [{ riderId, name: 'R', outfit: 0, gear: 'b-plank', local: true, human: true, bot: false }], 1);
    sim.countdown = 0;
    const r = sim.riders[0];
    const T = sim.track;
    const step = (inp: Partial<Input>, n = 1) => {
      for (let i = 0; i < n; i++) sim.step(1 / 60, new Map([[0, { ...noInput(), ...inp }]]));
    };
    const rp = T.ramps.find((x) => (big ? x.h >= 4 : x.h < 3.2))!;
    r.s = rp.s0 - 25;
    r.x = (rp.x0 + rp.x1) / 2;
    r.y = T.groundY(r.s, r.x);
    r.v = 24;
    r.xtreme = true;
    r.xtremeT = 15;
    for (let n = 0; r.grounded && n < 300; n++) step({ jump: r.s > rp.s0 - 12 });
    step({}, 2);
    step({ boost: true, grabs: UBER_BITS[slot] }, 8);
    const fired = r.uber === slot;
    let crashed = false;
    for (let i = 0; i < 600 && !r.grounded && r.grind < 0; i++) {
      step({}, 1);
      crashed ||= r.crash > 0;
    }
    return { fired, crashed: crashed || r.crash > 0 };
  };
  for (const rd of RIDERS)
    it(rd.name, () => {
      for (let slot = 0; slot < 6; slot++) {
        const res = offRamp(rd.id, slot, slot >= 4);
        expect(res.fired, 'slot ' + slot).toBe(true);
        expect(res.crashed, 'slot ' + slot).toBe(false);
      }
    });
});
