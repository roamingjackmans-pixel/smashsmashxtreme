// Coming down out of the air onto the ridge between two split trails, you are eased over into one of the trails as you
// fall, never snapped metres sideways in a single frame, and you land in the trail, riding on.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { Sim, noInput } from '../src/game/sim';

describe('landing on the ridge between trails', () => {
  it('eases you off it on the way down, on every course with a split', () => {
    let checked = 0;
    for (const course of COURSES) {
      const probe = new Sim(course, 'race', false, [], 1).track;
      // a few places along each split where the ridge is fully up
      const spots: number[] = [];
      for (let s = 300; s < probe.length - 300 && spots.length < 3; s += 7) if (probe.ridge(s).I > 4 && probe.ridge(s + 60).I > 4 && (!spots.length || s - spots[spots.length - 1] > 400)) spots.push(s);
      for (const s0 of spots)
        for (const [off, h, vy] of [
          [0, 8, -4],
          [0.6, 4, -12],
          [-1.2, 12, 0],
        ]) {
          const sim = new Sim(course, 'race', false, [{ riderId: 'brick', name: 'R', outfit: 0, gear: 'b-plank', local: true, human: true, bot: false }], 1);
          sim.countdown = 0;
          const T = sim.track;
          const r = sim.riders[0];
          const rg = T.ridge(s0);
          r.s = s0;
          r.x = rg.c + off;
          r.y = T.groundY(r.s, r.x) + h;
          r.vy = vy;
          r.v = 22;
          r.head = 0;
          r.grounded = false;
          r.airT = 0.5;
          let maxStep = 0;
          let lx = r.x;
          for (let i = 0; i < 240 && !r.grounded; i++) {
            sim.step(1 / 60, new Map([[0, noInput()]]));
            maxStep = Math.max(maxStep, Math.abs(r.x - lx));
            lx = r.x;
          }
          // a few more frames riding on
          for (let i = 0; i < 20; i++) {
            sim.step(1 / 60, new Map([[0, noInput()]]));
            maxStep = Math.max(maxStep, Math.abs(r.x - lx));
            lx = r.x;
          }
          checked++;
          const tag = `${course.id} s=${s0} off=${off} h=${h}`;
          expect(maxStep, tag).toBeLessThan(0.5);
          expect(r.crash, tag).toBe(0);
          // in a trail, not up on the ridge
          const g = T.ridge(r.s);
          expect(Math.abs(r.x - g.c), tag).toBeGreaterThan(g.I * 0.72 - 0.05);
        }
    }
    expect(checked).toBeGreaterThan(10);
  });
  it('on the snow it is still a wall: carving hard into it, you never get far up it', () => {
    for (const course of COURSES) {
      const sim = new Sim(course, 'race', false, [{ riderId: 'mach', name: 'R', outfit: 0, gear: 's-rent', local: true, human: true, bot: false }], 1);
      sim.countdown = 0;
      const T = sim.track;
      let s0 = -1;
      for (let s = 300; s < T.length - 300 && s0 < 0; s += 7) if (T.ridge(s).I > 4 && T.ridge(s + 80).I > 4) s0 = s;
      if (s0 < 0) continue;
      const r = sim.riders[0];
      const rg = T.ridge(s0);
      const lim = rg.I * 0.72;
      // in the left trail, right at the ridge's foot, aimed hard across into it at speed
      r.s = s0;
      r.x = rg.c - lim - 0.2;
      r.y = T.groundY(r.s, r.x);
      r.v = 34;
      r.head = 0.9;
      let deepest = 0;
      for (let i = 0; i < 90; i++) {
        sim.step(1 / 60, new Map([[0, { ...noInput(), steer: 1 }]]));
        const g = T.ridge(r.s);
        if (g.I > 1.5) deepest = Math.max(deepest, g.I * 0.72 - Math.abs(r.x - g.c));
      }
      expect(deepest, course.id).toBeLessThan(0.7);
    }
  });
});
