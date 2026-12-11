// How hard a run's bots are comes from the course and the golds your current rider has won, not every rider's added up.
import { describe, expect, it } from 'vitest';
import { botLevel } from '../src/game/bot';

describe('bot level', () => {
  it('a rider with a couple of golds faces gentle bots on the first courses', () => {
    const l = botLevel(0, 2, false);
    expect(l.skill).toBeLessThan(0.55);
    expect(l.prog).toBeLessThan(0.15);
  });
  it('more golds with this rider, and later courses, make them better', () => {
    expect(botLevel(0, 10, false).skill).toBeGreaterThan(botLevel(0, 2, false).skill);
    expect(botLevel(3, 2, false).skill).toBeGreaterThan(botLevel(0, 2, false).skill);
    expect(botLevel(2, 8, false).prog).toBeGreaterThan(botLevel(2, 2, false).prog);
  });
  it('showoffs are a little easier, and nothing goes past the caps', () => {
    expect(botLevel(2, 5, true).skill).toBeLessThan(botLevel(2, 5, false).skill);
    expect(botLevel(5, 999, false).skill).toBeLessThanOrEqual(0.97);
    expect(botLevel(5, 999, false).prog).toBeLessThanOrEqual(1);
  });
});
