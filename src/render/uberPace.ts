// How an Uber is drawn. It plays as the rider really does it: eased into over its first fifth, then as long as it is
// held (past its full length too, still moving); once let go it winds down over a moment (whole-body turns unwinding
// back to upright, the board coming back to the feet) while the rider is still in the air.

/** what to draw for a rider's Uber: which one, how far into it, how far into its pose, and how far left winding down */
export interface UberShow {
  slot: number;
  t: number;
  env: number;
  out: number;
}

/** how long winding down after letting go takes (seconds) */
export const WIND_DOWN = 0.3;
/** the pose eases in over this share of the trick */
const EASE_IN = 0.2;

/**
 * @param prev what was drawn last frame
 * @param slot the Uber the rider is doing (-1: none now)
 * @param p how far into it they are (from the sim)
 * @param rate how fast it goes (progress per second), for winding down
 * @param airborne still in the air (landing or a wipeout ends any Uber at once)
 */
export function uberShow(prev: UberShow | null, slot: number, p: number, rate: number, airborne: boolean, dt: number): UberShow | null {
  if (!airborne) return null;
  if (slot >= 0) return { slot, t: p, env: Math.min(1, p / EASE_IN), out: 1 };
  if (!prev) return null;
  // let go: wind down
  const out = Math.max(0, prev.out - dt / WIND_DOWN);
  if (out <= 0) return null;
  return { slot: prev.slot, t: prev.t + rate * dt, env: Math.min(prev.env, out), out };
}
