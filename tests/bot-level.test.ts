// How hard a run's bots are comes from the course and the golds your current rider has won, not every rider's added up.
import { describe, expect, it } from 'vitest';
import { botLevel } from '../src/game/bot';

describe('bot level', () => {
  it('a new rider faces gentle bots on stock gear', () => {
    const l = botLevel(0, 0, false);
    expect(l.skill).toBeLessThan(0.45);
    expect(l.gear).toBe(0);
    expect(l.up).toBe(0);
  });
  it('bots never ride better gear than your golds have unlocked, nor spend more points than you earned', () => {
    for (const g of [0, 1, 3, 5, 6, 12, 24]) {
      const l = botLevel(2, g, false);
      expect(l.gear).toBeLessThanOrEqual(g >= 6 ? 5 : g);
      expect(l.up).toBeLessThan(Math.max(1, g * 0.6));
    }
  });
  it('a 12-gold rider on Magma Mountain meets bots well short of perfect', () => {
    expect(botLevel(2, 12, false).skill).toBeLessThan(0.8);
  });
  it('more golds, and later courses, make them better; showoffs a little easier; nothing past the caps', () => {
    expect(botLevel(0, 10, false).skill).toBeGreaterThan(botLevel(0, 2, false).skill);
    expect(botLevel(2, 2, false).skill).toBeGreaterThan(botLevel(0, 2, false).skill);
    expect(botLevel(2, 5, true).skill).toBeLessThan(botLevel(2, 5, false).skill);
    expect(botLevel(5, 999, false).skill).toBeLessThanOrEqual(0.85);
    expect(botLevel(5, 999, false).gear).toBe(5);
    expect(botLevel(5, 999, false).up).toBe(12);
  });
});
