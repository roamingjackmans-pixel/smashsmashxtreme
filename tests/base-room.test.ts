// Online rooms: with upgrades and gear on, every game builds every rider with their owner's upgrades and gear (so a
// copy of another player's rider moves like the real one); in a Base room everyone, bots too, rides on raw stats with
// the starter board or skis.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { gearFor, withGear } from '../src/data/gear';
import { riderById } from '../src/data/riders';
import { Sim } from '../src/game/sim';
import { raceEntrants } from '../src/net/entrants';
import type { StartMsg } from '../src/net/online';

const msg = (base: boolean): StartMsg => ({
  k: 'start',
  seed: 5,
  cfg: { course: COURSES[0].id, event: 'race', items: true, bots: 1, base },
  entrants: [
    { riderId: 'roxy', name: 'A', outfit: 0, gear: gearFor('board')[4].id, local: false, human: true, bot: false, owner: 'a', up: { air: 2, tricks: 1.5 } },
    { riderId: 'mach', name: 'B', outfit: 0, gear: gearFor('ski')[3].id, local: false, human: true, bot: false, owner: 'b', up: { speed: 1 } },
    { riderId: 'brick', name: 'Bot', outfit: 0, gear: gearFor('board')[5].id, local: true, human: false, bot: true, skill: 0.8 },
  ],
});

describe('online rooms: upgrades and gear', () => {
  it("with them on, both games build each player's rider with that player's upgrades and gear", () => {
    const onA = new Sim(COURSES[0], 'race', true, raceEntrants(msg(false), 'a', true), 5);
    const onB = new Sim(COURSES[0], 'race', true, raceEntrants(msg(false), 'b', false), 5);
    for (let i = 0; i < 3; i++) expect(onB.riders[i].stats).toEqual(onA.riders[i].stats);
    expect(onA.riders[0].stats).toEqual(withGear(riderById('roxy').stats, gearFor('board')[4].id, { air: 2, tricks: 1.5 }));
    // and who owns what
    expect(onA.riders.map((r) => r.local)).toEqual([true, false, true]);
    expect(onB.riders.map((r) => r.local)).toEqual([false, true, false]);
  });
  it('in a Base room everyone, bots too, rides on raw stats with the starter gear', () => {
    const sim = new Sim(COURSES[0], 'race', true, raceEntrants(msg(true), 'b', false), 5);
    for (const r of sim.riders) {
      const starter = gearFor(r.rider.discipline)[0].id;
      expect(r.stats).toEqual(withGear(r.rider.stats, starter, undefined));
    }
  });
});
