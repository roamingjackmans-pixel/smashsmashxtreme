// Megaramp Mayhem: huge jumps, and sky rails after them that only a rider with Air 7.5 or more can land on. Everyone
// else flies past them and lands safely on the snow.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { Sim, noInput, type Input } from '../src/game/sim';
import { SKY_AIR } from '../src/game/track';

const course = COURSES.find((c) => c.id === 'megaramp')!;

function jump(riderId: string, gear: string, v0: number, megaIdx: number) {
  const sim = new Sim(course, 'race', false, [{ riderId, name: 'R', outfit: 0, gear, local: true, human: true, bot: false }], 1);
  sim.countdown = 0;
  const r = sim.riders[0];
  const T = sim.track;
  const step = (inp: Partial<Input>) => sim.step(1 / 60, new Map([[0, { ...noInput(), ...inp }]]));
  const rp = T.ramps.filter((x) => x.h > 8)[megaIdx];
  r.s = rp.s0 - 30;
  r.x = (rp.x0 + rp.x1) / 2 + 2;
  r.y = T.groundY(r.s, r.x);
  r.v = v0;
  let grind = false;
  let crashed = false;
  let maxAir = 0;
  for (let i = 0; i < 60 * 8; i++) {
    step({});
    if (r.grind >= 0 && T.rails[r.grind].sky) grind = true;
    crashed ||= r.crash > 0;
    if (!r.grounded) maxAir = Math.max(maxAir, r.y - T.baseY(r.s, r.x));
  }
  return { air: r.stats.air, grind, crashed, maxAir };
}

describe('Megaramp Mayhem', () => {
  it('is mostly mega jumps, each with sky rails after it', () => {
    const sim = new Sim(course, 'race', false, [{ riderId: 'fern', name: 'R', outfit: 0, gear: 'b-plank', local: true, human: true, bot: false }], 1);
    const megas = sim.track.ramps.filter((x) => x.h > 8);
    expect(megas.length).toBeGreaterThanOrEqual(15);
    for (const m of megas) expect(sim.track.skyRails.some((rl) => rl.s0 > m.s0 && rl.s0 < m.s0 + 200)).toBe(true);
  });
  for (const v0 of [26, 33])
    for (const [rider, gear] of [
      ['fern', 'b-plank'],
      ['roxy', 'b-x'],
      ['roxy', 'b-plank'],
      ['juno', 'b-x'],
      ['brick', 'b-x'],
    ])
      it(`${rider} on ${gear} at ${v0} m/s: sky rail only with Air ${SKY_AIR}+`, () => {
        for (const k of [0, 3, 7]) {
          const res = jump(rider, gear, v0, k);
          expect(res.maxAir, 'mega ' + k).toBeGreaterThan(12);
          expect(res.grind, `mega ${k}, air ${res.air}`).toBe(res.air >= SKY_AIR);
          expect(res.crashed, 'mega ' + k).toBe(false);
        }
      });
});
