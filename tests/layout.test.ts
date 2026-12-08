// Every trail stays interesting: from anywhere on the course, in whichever trail you are in (both sides of a split),
// there is a jump or a rail coming up within ~130 m (about 4 seconds), or a rail beside you already.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { Track } from '../src/game/track';

/** which trail x is in at s: -1 left of the ridge, 1 right of it, 0 where the course is one trail */
function side(T: Track, s: number, x: number): number {
  const { c, I } = T.ridge(s);
  return I < 1.5 ? 0 : x < c ? -1 : 1;
}

describe('no long empty stretches', () => {
  for (const c of COURSES)
    for (const ev of ['race', 'showoff'] as const)
      it(`${c.name} ${ev}`, () => {
        const T = new Track(c, ev, ev === 'race');
        const reach = 130;
        let worst = 0;
        let where = '';
        for (let s = 100; s < c.length - 260; s += 5) {
          const ls = T.lanes(s);
          for (const [lo, hi] of ls) {
            const mySide = ls.length === 1 ? 0 : side(T, s, (lo + hi) / 2);
            // a thing counts if it is in my trail when I get there (or the course is one trail there, or here)
            const mine = (fs: number, x: number) => {
              const theirs = side(T, fs, x);
              return mySide === 0 || theirs === 0 || theirs === mySide;
            };
            let next = Infinity;
            for (const r of T.ramps) if (r.s0 + r.len >= s && mine(r.s0, (r.x0 + r.x1) / 2)) next = Math.min(next, Math.max(0, r.s0 - s));
            for (const r of T.rails) {
              const at = Math.max(s, r.s0);
              if (r.s1 >= s && mine(at, T.railX(r, at))) next = Math.min(next, Math.max(0, r.s0 - s));
            }
            if (next > worst) {
              worst = next;
              where = `s=${s} trail=[${lo.toFixed(0)},${hi.toFixed(0)}]`;
            }
          }
        }
        expect(worst, `longest wait for a jump or rail: ${worst.toFixed(0)} m at ${where}`).toBeLessThanOrEqual(reach);
      });
});
