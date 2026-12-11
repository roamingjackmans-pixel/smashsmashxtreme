// How an Uber is drawn. It plays as the rider really does it: eased into over its first fifth, then as long as it is
// held (past its full length too, still moving); once let go it winds down in two parts while the rider is still in
// the air: first the moves unwind (whole-body turns back to upright) and the board or skis fly back in under the
// feet, then (the last LOCK of it) they are clicked back on and the rider stamps them down. Landing part way through
// winding down finishes it quickly on the snow.

/** what to draw for a rider's Uber: which one, how far into it, how far into its pose, and how far left winding down */
export interface UberShow {
  slot: number;
  t: number;
  env: number;
  out: number;
}

/** how long winding down after letting go takes (seconds) */
export const WIND_DOWN = 0.7;
/** the last share of winding down: the gear is back on the feet and the rider stamps it on */
export const LOCK = 0.4;
/** touched down while still winding down: the rest takes this long (seconds) */
export const LAND_FINISH = 0.15;
/** the pose eases in over this share of the trick */
const EASE_IN = 0.2;

/**
 * @param prev what was drawn last frame
 * @param slot the Uber the rider is doing (-1: none now)
 * @param p how far into it they are (from the sim)
 * @param rate how fast it goes (progress per second), for winding down
 * @param airborne still in the air (off the snow and off rails)
 * @param wiped wiped out: any Uber ends at once
 */
export function uberShow(prev: UberShow | null, slot: number, p: number, rate: number, airborne: boolean, dt: number, wiped = false): UberShow | null {
  if (wiped) return null;
  if (slot >= 0) return airborne ? { slot, t: p, env: Math.min(1, p / EASE_IN), out: 1 } : null;
  if (!prev) return null;
  // let go: wind down (quickly once on the snow)
  const out = Math.max(0, prev.out - dt / (airborne ? WIND_DOWN : LAND_FINISH));
  if (out <= 0) return null;
  return { slot: prev.slot, t: prev.t + rate * dt, env: Math.min(prev.env, Math.max(0, (out - LOCK) / (1 - LOCK))), out };
}
