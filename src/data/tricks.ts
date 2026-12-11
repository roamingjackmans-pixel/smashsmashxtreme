// The trick catalogue. Grabs come from the four grab buttons alone or in pairs (10 per discipline); spins and flips are
// counted on landing; rails and Ubers have their own entries. Each rider has their own Trick Book of everything here.
import { UBER_BUTTONS, type Discipline, type Rider } from './riders';

/**
 * Grab buttons are bits: 1 = L1 (LB, keyboard J), 2 = R1 (RB, K), 4 = L2 (LT, L), 8 = R2 (RT, I). Eight grabs: the four
 * alone and four pairs (L1+L2, L1+R1, R1+R2, L2+R2). Each has its own pose (render/riderModel.ts); pressing boost (X /
 * Shift) while holding one tweaks it.
 */
export const GRAB_NAMES: Record<Discipline, Record<number, string>> = {
  board: { 1: 'Melon', 2: 'Indy', 4: 'Nose Grab', 8: 'Tail Grab', 5: 'Japan', 3: 'Method', 10: 'Stalefish', 12: 'Rocket Air' },
  ski: { 1: 'Safety', 2: 'Mute', 4: 'Tip Grab', 8: 'Tail Grab', 5: 'Japan Air', 3: 'Iron Cross', 10: 'Critical', 12: 'Daffy' },
};
export const GRAB_BUTTONS: Record<number, string> = { 1: 'L1', 2: 'R1', 4: 'L2', 8: 'R2', 5: 'L1+L2', 3: 'L1+R1', 10: 'R1+R2', 12: 'L2+R2' };
export const GRAB_POINTS: Record<number, number> = { 1: 150, 2: 150, 4: 175, 8: 175, 5: 325, 3: 300, 10: 375, 12: 400 };

/** the buttons held, as one of the eight grabs (the two cross pairs and three or four at once fall back to a pair) */
export function resolveGrab(bits: number): number {
  bits &= 15;
  if (!bits || GRAB_POINTS[bits]) return bits;
  if ((bits & 3) === 3) return 3;
  if ((bits & 12) === 12) return 12;
  if ((bits & 5) === 5) return 5;
  if ((bits & 10) === 10) return 10;
  return bits & 2 ? 2 : bits & 1 ? 1 : bits & 8 ? 8 : 4;
}

export const SPIN_DEGREES = [180, 360, 540, 720, 900, 1080, 1260, 1440];

export interface BookEntry {
  id: string;
  name: string;
  group: 'Grabs' | 'Spins' | 'Flips' | 'Rails' | 'Ubers';
  points: number;
}

export function bookFor(r: Rider): BookEntry[] {
  const out: BookEntry[] = [];
  for (const [bits, name] of Object.entries(GRAB_NAMES[r.discipline])) out.push({ id: `g${bits}`, name: `${name} (${GRAB_BUTTONS[Number(bits)]})`, group: 'Grabs', points: GRAB_POINTS[Number(bits)] });
  out.push({ id: 'g-tweak', name: 'Tweaked grab (grab, then X)', group: 'Grabs', points: 400 });
  for (const d of SPIN_DEGREES) out.push({ id: `s${d}`, name: `${d}`, group: 'Spins', points: spinPoints(d) });
  out.push({ id: 'f-front', name: 'Front Flip', group: 'Flips', points: 500 });
  out.push({ id: 'f-back', name: 'Back Flip', group: 'Flips', points: 500 });
  out.push({ id: 'f-dfront', name: 'Double Front Flip', group: 'Flips', points: 1200 });
  out.push({ id: 'f-dback', name: 'Double Back Flip', group: 'Flips', points: 1200 });
  out.push({ id: 'f-cork', name: 'Cork (a flip and a 540 or more)', group: 'Flips', points: 1500 });
  out.push({ id: 'f-triple', name: 'Triple Flip', group: 'Flips', points: 2400 });
  out.push({ id: 'r-grind', name: 'Rail Grind', group: 'Rails', points: 200 });
  out.push({ id: 'r-long', name: 'Long Grind (3 seconds)', group: 'Rails', points: 800 });
  out.push({ id: 'r-spin', name: 'Spin off a Rail', group: 'Rails', points: 400 });
  r.ubers.forEach((u, i) => out.push({ id: u.id ?? `u${u.ix ?? i}`, name: `${u.name} (X+${UBER_BUTTONS[i]})`, group: 'Ubers', points: u.points }));
  return out;
}

export function spinPoints(deg: number): number {
  const n = deg / 180;
  return Math.round(60 * n * n + 90 * n);
}

export const XTREME = 'XTREME';
