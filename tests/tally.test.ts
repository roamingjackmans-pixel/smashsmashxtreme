// The run stats shown at the end: counted as you ride, and a knockdown is credited to whoever caused it.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { RIDERS } from '../src/data/riders';
import { botInput } from '../src/game/bot';
import { noInput, Sim, type Input } from '../src/game/sim';
import { knockdowns } from '../src/ui/runStats';

const field = (n: number, seed = 4) => {
  const sim = new Sim(COURSES[0], 'race', true, RIDERS.slice(0, n).map((r) => ({ riderId: r.id, name: r.name, outfit: 0, gear: 'b-plank', local: true, human: false, bot: true, skill: 0.8 })), seed);
  sim.countdown = 0;
  return sim;
};

describe('run stats', () => {
  it('a bot race fills them in', () => {
    const sim = field(4);
    for (let i = 0; i < 60 * 70; i++) sim.step(1 / 60, new Map(sim.riders.map((r) => [r.idx, botInput(sim, r, 1 / 60)])));
    for (const r of sim.riders) {
      expect(r.tally.tricks, r.name).toBeGreaterThan(0);
      expect(r.tally.bestPts).toBeGreaterThan(0);
      expect(r.tally.best).not.toBe('');
      expect(r.tally.air).toBeGreaterThan(0.5);
      expect(r.tally.top * 3.6).toBeGreaterThan(60);
    }
  });
  it("an avalanche's knockdown counts for whoever threw it", () => {
    const sim = field(2);
    const [a, b] = sim.riders;
    const idle = () => sim.step(1 / 60, new Map(sim.riders.map((r) => [r.idx, noInput() as Input])));
    for (let i = 0; i < 30; i++) idle();
    a.item = 'avalanche';
    a.ammo = 1;
    sim.useItem(a);
    const p = sim.projs.find((q) => q.kind === 'avalanche')!;
    p.vx = 0;
    b.s = p.s + 40;
    for (let i = 0; i < 240 && b.crash <= 0; i++) {
      b.x = p.x;
      b.v = 5;
      idle();
    }
    expect(b.tally.downed).toBe(1);
    expect(knockdowns(sim, a.idx)).toBe(1);
    expect(a.tally.items).toBe(1);
    expect(b.tally.wipeouts).toBe(0);
  });
  it('a bad landing is a wipeout, not a knockdown', () => {
    const sim = field(1);
    const r = sim.riders[0];
    for (let i = 0; i < 20; i++) sim.step(1 / 60, new Map([[0, noInput()]]));
    r.grounded = false;
    r.y += 6;
    r.vy = 0;
    r.airT = 1;
    r.spin = Math.PI / 2;
    for (let i = 0; i < 120 && r.crash <= 0; i++) sim.step(1 / 60, new Map([[0, noInput()]]));
    expect(r.tally.wipeouts).toBe(1);
    expect(r.tally.downed).toBe(0);
  });
});
