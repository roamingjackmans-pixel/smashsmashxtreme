// Shove: press it with a left or right to punch whoever is beside you on that side; they wipe out. No side, no shove;
// the other side is safe; and not while crouched.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { RIDERS } from '../src/data/riders';
import { noInput, Sim, type Input } from '../src/game/sim';
import { knockdowns } from '../src/ui/runStats';

function three() {
  const sim = new Sim(COURSES[0], 'race', false, RIDERS.slice(0, 3).map((r) => ({ riderId: r.id, name: r.name, outfit: 0, gear: 'b-plank', local: true, human: false, bot: true })), 2);
  sim.countdown = 0;
  const [me, left, right] = sim.riders;
  const idle = (mine: Partial<Input> = {}) => sim.step(1 / 60, new Map(sim.riders.map((r) => [r.idx, r === me ? { ...noInput(), ...mine } : noInput()])));
  for (let i = 0; i < 30; i++) idle();
  // side by side: one 2 m to my left, one 2 m to my right
  for (const r of sim.riders) {
    r.s = 400;
    r.v = 15;
    r.head = 0;
  }
  me.x = 0;
  left.x = -2;
  right.x = 2;
  for (const r of sim.riders) r.y = sim.track.groundY(r.s, r.x);
  return { sim, me, left, right, idle };
}

describe('shove', () => {
  it('with no left or right it does nothing', () => {
    const { left, right, idle } = three();
    idle({ shove: true });
    idle({});
    expect(left.crash).toBe(0);
    expect(right.crash).toBe(0);
  });
  it('shove right: the rider on your right goes down, the one on your left does not', () => {
    const { sim, me, left, right, idle } = three();
    idle({ shove: true, steer: 1 });
    expect(right.crash).toBeGreaterThan(0);
    expect(left.crash).toBe(0);
    expect(me.shoveT).toBeGreaterThan(0);
    expect(me.shoveDir).toBe(1);
    expect(knockdowns(sim, me.idx)).toBe(1);
  });
  it('landing a punch fills your boost bar; a punch at nobody does not', () => {
    const { me, idle } = three();
    me.boost = 0.1;
    idle({ shove: true, steer: 1 });
    expect(me.boost).toBe(1);
    const o = three();
    o.left.x = -8;
    o.right.x = 8;
    o.me.boost = 0.1;
    o.idle({ shove: true, steer: 1 });
    expect(o.me.boost).toBeLessThan(0.5);
  });
  it('shove left hits the left', () => {
    const { left, right, idle } = three();
    idle({ shove: true, steer: -1 });
    expect(left.crash).toBeGreaterThan(0);
    expect(right.crash).toBe(0);
  });
  it('press shove, then the side: it goes then', () => {
    const { right, idle } = three();
    idle({ shove: true });
    idle({ shove: true });
    expect(right.crash).toBe(0);
    idle({ shove: true, steer: 1 });
    expect(right.crash).toBeGreaterThan(0);
  });
  it('not while crouched', () => {
    const { right, me, idle } = three();
    idle({ jump: true });
    idle({ jump: true });
    expect(me.charge).toBeGreaterThan(0);
    idle({ jump: true, shove: true, steer: 1 });
    expect(right.crash).toBe(0);
  });
  it('out of reach, nothing', () => {
    const { right, idle } = three();
    right.x = 5;
    idle({ shove: true, steer: 1 });
    expect(right.crash).toBe(0);
  });
});
