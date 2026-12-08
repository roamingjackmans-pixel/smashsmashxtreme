// The trick catalogue. Grabs come from the four grab buttons alone or in pairs (10 per discipline); spins and flips are
// counted on landing; rails and Ubers have their own entries. Each rider has their own Trick Book of everything here.
import type { Discipline, Rider } from './riders';

/** grab buttons are bits: 1 = G1 (J), 2 = G2 (K), 4 = G3 (L), 8 = G4 (I) */
export const GRAB_NAMES: Record<Discipline, Record<number, string>> = {
  board: {
    1: 'Indy',
    2: 'Melon',
    4: 'Nose Grab',
    8: 'Tail Grab',
    3: 'Method',
    5: 'Japan',
    9: 'Stalefish',
    6: 'Crail',
    10: 'Roast Beef',
    12: 'Seatbelt',
  },
  ski: {
    1: 'Mute',
    2: 'Safety',
    4: 'Tip Grab',
    8: 'Tail Grab',
    3: 'Japan Air',
    5: 'Truck Driver',
    9: 'Critical',
    6: 'Iron Cross',
    10: 'Daffy',
    12: 'Spread Eagle',
  },
};

export const GRAB_POINTS: Record<number, number> = { 1: 150, 2: 150, 4: 175, 8: 175, 3: 300, 5: 325, 9: 325, 6: 350, 10: 375, 12: 400 };

export const SPIN_DEGREES = [180, 360, 540, 720, 900, 1080, 1260, 1440];

export interface BookEntry {
  id: string;
  name: string;
  group: 'Grabs' | 'Spins' | 'Flips' | 'Rails' | 'Ubers';
  points: number;
}

export function bookFor(r: Rider): BookEntry[] {
  const out: BookEntry[] = [];
  for (const [bits, name] of Object.entries(GRAB_NAMES[r.discipline])) out.push({ id: `g${bits}`, name, group: 'Grabs', points: GRAB_POINTS[Number(bits)] });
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
  r.ubers.forEach((u, i) => out.push({ id: `u${i}`, name: u.name, group: 'Ubers', points: u.points }));
  return out;
}

export function spinPoints(deg: number): number {
  const n = deg / 180;
  return Math.round(60 * n * n + 90 * n);
}

export const XTREME = 'XTREME';
