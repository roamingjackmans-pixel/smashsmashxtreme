// Rails catch you when you come back down on them (even mid-turn), and with XTREME lit every one of the six Ubers
// fires with X and its buttons in any order: X first, the grab first, or the grab held and then X.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { UBER_BITS } from '../src/data/riders';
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
          press(step, bits);
          expect(r.uber, 'slot ' + slot).toBe(slot);
        });
      });
});
