// How far through an Uber's animation to draw a rider. The trick itself (what counts for landing it) runs at its own
// speed in the sim; the animation is stretched over the air there is, so a rider with lots of air left keeps doing the
// trick, slower, and finishes it (board back on the feet) just as they come down, instead of finishing early and
// hanging there doing nothing.

import type { RState } from '../game/sim';
import type { Track } from '../game/track';

/** never slower than this share of the trick's own speed */
const SLOWEST = 0.25;
/** finish the animation this long (seconds) before touching down, so the board is back on the feet */
const LEAD = 0.22;

/**
 * @param shown how far through the animation it is drawn now (0..1)
 * @param done how far through the trick the rider really is (0..1+, from the sim)
 * @param rate the trick's own speed (progress per second)
 * @param tLand seconds until the rider comes down
 */
export function uberPace(shown: number, done: number, rate: number, tLand: number, dt: number): number {
  // the pace that finishes it right before landing: never faster than the trick itself, never much slower
  const fill = (1 - shown) / Math.max(0.05, tLand - LEAD);
  // done but about to land: get the board back on quickly
  const v = done >= 1 && tLand <= LEAD + 0.05 ? Math.max(fill, rate * 3) : Math.max(rate * SLOWEST, Math.min(rate, fill));
  // never ahead of the trick (a trick that won't make it looks exactly as far along as it is)
  return Math.min(Math.min(1, done), shown + v * dt);
}

/** seconds until a rider at height h above the snow, going up at vy, comes down (g: their gravity) */
export function timeToLand(h: number, vy: number, g: number): number {
  return (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * Math.max(0, h)))) / g;
}

/** seconds until a rider in the air comes down on the snow ahead (drawn at s, x, y) */
export function airLeft(T: Track, r: RState, s = r.s, x = r.x, y = r.y): number {
  const g = 15 * (1.12 - r.stats.air * 0.02) * (r.moon > 0 ? 0.45 : 1);
  // follow the flight forward until it meets the snow (the landing slopes after big jumps fall away steeply, so the
  // snow under the rider now says little about where they come down)
  const vs = r.v * Math.cos(r.head);
  const vx = r.v * Math.sin(r.head);
  const h = 1 / 30;
  for (let t = h; t < 8; t += h) {
    if (y + r.vy * t - 0.5 * g * t * t <= T.groundY(s + vs * t, x + vx * t)) {
      // between the last two samples
      return t - h / 2;
    }
  }
  return timeToLand(y - T.groundY(s, x), r.vy, g);
}
