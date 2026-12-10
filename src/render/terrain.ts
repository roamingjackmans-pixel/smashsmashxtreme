// The height of the ground as drawn. On the course and just beside it this is exactly the ground the riders ride
// (Track.baseY, the physics' formula); further out, past the fence where nobody rides, the mountainside has its own
// lumps and gullies on top. The snow mesh and everything standing on it (trees, rocks, signs) use this, so nothing
// floats or sinks.
import type { Track } from '../game/track';
import { fbm } from './noise';

/** how far past the course's edge the mountainside's own relief starts (metres) */
export const RELIEF_FROM = 4;

/** the mountainside's own relief at (s, x): zero on and near the course, growing further out */
export function relief(T: Track, s: number, x: number): number {
  const out = Math.abs(x) - T.wAt(s);
  if (out <= RELIEF_FROM) return 0;
  const k = Math.min(1, (out - RELIEF_FROM) / 60);
  return fbm(s * 0.006, x * 0.006, 4) * 26 * k + fbm(s * 0.03 + 7, x * 0.03, 3) * 4 * Math.min(1, (out - RELIEF_FROM) / 12);
}

/** the drawn ground's height at (s, x) */
export function terrainY(T: Track, s: number, x: number): number {
  return T.baseY(s, x) + relief(T, s, x);
}
