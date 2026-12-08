// Mystery gems: the further back, the stronger. Leaders never see the back-only items and the back never sees the
// leaders' decoy. The Yeti Rampage runs at 150 km/h and flattens whoever it meets; the Frost Comet lands on the
// leader; the Snow Portal swaps you with a random rider ahead.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { RIDERS } from '../src/data/riders';
import { noInput, Sim, type ItemKind, type Input } from '../src/game/sim';

function field(n = 6, seed = 3) {
  const sim = new Sim(COURSES[0], 'race', true, RIDERS.slice(0, n).map((r) => ({ riderId: r.id, name: r.name, outfit: 0, gear: 'b-plank', local: true, human: false, bot: true })), seed);
  sim.countdown = 0;
  return sim;
}
const roll = (sim: Sim, idx: number): ItemKind => (sim as unknown as { rollItem: (r: unknown) => ItemKind }).rollItem(sim.riders[idx]);

describe('mystery gems by place', () => {
  it('leaders get weak items; the very back gets the wild ones', () => {
    const sim = field();
    sim.riders.forEach((r, i) => (r.place = i + 1));
    const front = new Set<ItemKind>();
    const back = new Set<ItemKind>();
    for (let i = 0; i < 3000; i++) {
      front.add(roll(sim, 0));
      back.add(roll(sim, 5));
    }
    for (const strong of ['rampage', 'portal', 'comet', 'yeti', 'blizzard'] as ItemKind[]) expect(front.has(strong)).toBe(false);
    expect(front.has('decoy')).toBe(true);
    expect(back.has('decoy')).toBe(false);
    expect(back.has('rampage')).toBe(true);
    expect(back.has('portal')).toBe(true);
    expect(back.has('comet')).toBe(true);
  });
});

describe('the wild items', () => {
  const run = (sim: Sim, frames: number) => {
    for (let i = 0; i < frames; i++) sim.step(1 / 60, new Map(sim.riders.map((r) => [r.idx, noInput() as Input])));
  };
  it('a Yeti Rampage runs at 150 km/h and flattens riders in its way', () => {
    const sim = field(2);
    const [yeti, victim] = sim.riders;
    run(sim, 30);
    victim.s = yeti.s + 60;
    victim.x = yeti.x;
    yeti.item = 'rampage';
    yeti.ammo = 1;
    sim.useItem(yeti);
    let hit = false;
    for (let i = 0; i < 240 && !hit; i++) {
      run(sim, 1);
      victim.x = yeti.x;
      hit = victim.crash > 0;
    }
    expect(yeti.v * 3.6).toBeGreaterThan(140);
    expect(hit).toBe(true);
  });
  it('an Avalanche outruns even a boosting rider', () => {
    const sim = field(1);
    const [a] = sim.riders;
    run(sim, 30);
    a.v = 30;
    a.item = 'avalanche';
    a.ammo = 1;
    sim.useItem(a);
    const p = sim.projs.find((q) => q.kind === 'avalanche')!;
    const s0 = p.s;
    run(sim, 60 * 5);
    // a rider flat out on boost goes about 40 m/s (144 km/h): in 5 s the avalanche is well clear of one
    expect(p.s - s0).toBeGreaterThan(40 * 5 + 30);
  });
  it('an Avalanche takes one trail where the course splits, never the ridge between', () => {
    let splits = 0;
    for (const course of COURSES) {
      const sim = new Sim(course, 'race', true, [{ riderId: RIDERS[0].id, name: 'A', outfit: 0, gear: 'b-plank', local: true, human: false, bot: true }], 3);
      sim.countdown = 0;
      const T = sim.track;
      // the first place the trail is fully split
      let sp = -1;
      for (let s = 300; s < T.length - 400 && sp < 0; s += 5) if (T.lanes(s).length === 2 && T.ridge(s).I > 4) sp = s;
      if (sp < 0) continue;
      splits++;
      const a = sim.riders[0];
      a.s = sp - 150;
      a.x = 0;
      a.y = T.groundY(a.s, 0);
      a.v = 30;
      a.item = 'avalanche';
      a.ammo = 1;
      sim.useItem(a);
      const p = sim.projs.find((q) => q.kind === 'avalanche')!;
      let onRidge = 0;
      let inSplit = 0;
      for (let i = 0; i < 60 * 8 && p.ttl > 0; i++) {
        sim.step(1 / 60, new Map([[0, noInput()]]));
        a.s = p.s - 200;
        const ls = T.lanes(p.s);
        if (ls.length === 2 && T.ridge(p.s).I > 4) {
          inSplit++;
          if (p.x > ls[0][1] && p.x < ls[1][0]) onRidge++;
        }
      }
      expect(inSplit, course.name).toBeGreaterThan(10);
      expect(onRidge, course.name).toBe(0);
    }
    expect(splits).toBeGreaterThan(2);
  });
  it("an Avalanche's spray knocks down riders well out to its side", () => {
    const sim = field(2);
    const [a, b] = sim.riders;
    run(sim, 30);
    a.v = 25;
    a.item = 'avalanche';
    a.ammo = 1;
    sim.useItem(a);
    const p = sim.projs.find((q) => q.kind === 'avalanche')!;
    p.vx = 0;
    b.s = p.s + 60;
    let hit = false;
    for (let i = 0; i < 240 && !hit; i++) {
      // a rider coasting along 2 m beyond the edge of the ball
      b.x = p.x + p.r + 2;
      b.v = 5;
      run(sim, 1);
      hit = b.crash > 0;
    }
    expect(hit).toBe(true);
  });
  it('a Frost Comet lands on the leader', () => {
    const sim = field(3);
    run(sim, 30);
    const [a, , c] = sim.riders;
    c.s = a.s + 200;
    sim.places();
    a.item = 'comet';
    a.ammo = 1;
    sim.useItem(a);
    let hit = false;
    for (let i = 0; i < 60 * 4 && !hit; i++) {
      run(sim, 1);
      hit = c.crash > 0;
    }
    expect(hit).toBe(true);
  });
  it('a Snow Portal swaps you with a random rider ahead, not always 1st', () => {
    const hit = new Set<number>();
    for (let k = 0; k < 40; k++) {
      const sim = field(4, 100 + k);
      run(sim, 30 + k);
      const [a, b, c, d] = sim.riders;
      b.s = a.s + 100;
      c.s = a.s + 200;
      d.s = a.s + 300;
      sim.places();
      const before = sim.riders.map((o) => o.s);
      a.item = 'portal';
      a.ammo = 1;
      sim.useItem(a);
      // exactly one of the others traded places with a
      const moved = [b, c, d].filter((o) => Math.abs(o.s - before[0]) < 1);
      expect(moved.length).toBe(1);
      expect(a.s).toBeCloseTo(before[moved[0].idx], 0);
      hit.add(moved[0].idx);
    }
    expect(hit.size).toBe(3);
  });
});
