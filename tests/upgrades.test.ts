// Upgrade points per event: bronze 3, silver 3 more, gold the last 4 (a straight gold pays all 10); each point is
// +0.2 on a stat, at most 15 points (+3) in one stat, and never more spent than earned.
import { describe, expect, it } from 'vitest';
import { profile, upgradePoints, upgrades, upgradeStats } from '../src/save';

describe('upgrade points', () => {
  it('bronze 3, silver 6, gold 10 per event', () => {
    profile.medals = { roxy: { 'sunpeak:race': 1 } };
    profile.upgrades = {};
    expect(upgradePoints('roxy').earned).toBe(3);
    profile.medals.roxy['sunpeak:race'] = 2;
    expect(upgradePoints('roxy').earned).toBe(6);
    profile.medals.roxy['sunpeak:race'] = 3;
    expect(upgradePoints('roxy').earned).toBe(10);
    // a straight gold on another event pays all 10 at once
    profile.medals.roxy['aurora:showoff'] = 3;
    expect(upgradePoints('roxy').earned).toBe(20);
  });
  it('points become stat steps, capped per stat, never overspent', () => {
    profile.medals = { roxy: { 'sunpeak:race': 3 } };
    profile.upgrades = { roxy: { air: 7, tricks: 99 } };
    const up = upgrades('roxy');
    expect((up.air ?? 0) + (up.tricks ?? 0)).toBeLessThanOrEqual(10);
    expect(up.tricks ?? 0).toBeLessThanOrEqual(15);
    profile.upgrades = { roxy: { air: 5 } };
    expect(upgradeStats('roxy').air).toBeCloseTo(1.0);
    expect(upgradePoints('roxy').left).toBe(5);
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
