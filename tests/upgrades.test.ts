// Upgrade points per event: bronze 1, silver 3, gold 6 (a straight gold pays all 6; 24 events: 144); each point is
// +0.1 on a stat, at most 60 points (+6) in one stat, no stat past 15, and never more spent than earned.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { STAT_CAP, withGear } from '../src/data/gear';
import { riderById } from '../src/data/riders';
import { MAX_PER_STAT, POINT_VALUE, profile, upgradePoints, upgrades, upgradeStats } from '../src/save';

describe('upgrade points', () => {
  it('bronze 1, silver 3, gold 6 per event', () => {
    profile.medals = { roxy: { 'sunpeak:race': 1 } };
    profile.upgrades = {};
    expect(upgradePoints('roxy').earned).toBe(1);
    profile.medals.roxy['sunpeak:race'] = 2;
    expect(upgradePoints('roxy').earned).toBe(3);
    profile.medals.roxy['sunpeak:race'] = 3;
    expect(upgradePoints('roxy').earned).toBe(6);
    profile.medals.roxy['aurora:showoff'] = 3;
    expect(upgradePoints('roxy').earned).toBe(12);
  });
  it('every gold on every event: 144 points, +14.4 in all', () => {
    const all: Record<string, number> = {};
    for (const c of COURSES) for (const e of ['race', 'showoff', 'carnage']) all[`${c.id}:${e}`] = 3;
    profile.medals = { roxy: all };
    expect(upgradePoints('roxy').earned).toBe(144);
    expect(144 * POINT_VALUE).toBeCloseTo(14.4);
  });
  it('points become +0.1 steps, at most +6 in a stat, never overspent', () => {
    profile.medals = { roxy: { 'sunpeak:race': 3, 'aurora:race': 3 } };
    profile.upgrades = { roxy: { air: 7, tricks: 99 } };
    const up = upgrades('roxy');
    expect((up.air ?? 0) + (up.tricks ?? 0)).toBeLessThanOrEqual(12);
    expect(up.tricks ?? 0).toBeLessThanOrEqual(MAX_PER_STAT);
    expect(MAX_PER_STAT * POINT_VALUE).toBeCloseTo(6);
    profile.upgrades = { roxy: { air: 5 } };
    expect(upgradeStats('roxy').air).toBeCloseTo(0.5);
    expect(upgradePoints('roxy').left).toBe(7);
  });
  it('an old build worth more than is earned now is scaled down, keeping its shape', () => {
    profile.medals = { roxy: { 'sunpeak:race': 3 } };
    profile.upgrades = { roxy: { air: 10, tricks: 10, speed: 0 } };
    const up = upgrades('roxy');
    expect((up.air ?? 0) + (up.tricks ?? 0)).toBe(6);
    expect(up.air).toBe(3);
    expect(up.tricks).toBe(3);
  });
  it('no stat goes past 15 with gear and upgrades', () => {
    expect(STAT_CAP).toBe(15);
    const s = withGear(riderById('brick').stats, 'b-x', { speed: 6 });
    expect(s.speed).toBe(15);
  });
});

import { gearUnlocked, loadout } from '../src/save';
describe('boards and skis unlock per rider', () => {
  it('golds won with another rider do not count', () => {
    profile.medals = { roxy: { 'sunpeak:race': 3, 'sunpeak:showoff': 3, 'aurora:race': 3 }, juno: {} };
    profile.gear = { juno: { gear: 'b-carve', outfit: 0 } };
    expect(gearUnlocked('b-carve', 'roxy')).toBe(true);
    expect(gearUnlocked('b-carve', 'juno')).toBe(false);
    expect(gearUnlocked('b-pop', 'juno')).toBe(false);
    // Juno can't ride a board she never earned
    expect(loadout('juno').gear).toBe('b-plank');
    // and skis are never a snowboarder's
    expect(gearUnlocked('s-twin', 'roxy')).toBe(false);
  });
});
