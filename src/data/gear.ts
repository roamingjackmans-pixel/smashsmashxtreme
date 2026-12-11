// Boards (snowboarders) and skis (skiers). Each rider unlocks better ones with their own gold medals (a rider can win
// six: three courses, Race and Showoff); golds won with somebody else do not count. They add to the rider's stats.
import type { Discipline, Stats } from './riders';

export interface Gear {
  id: string;
  name: string;
  discipline: Discipline;
  /** golds this rider needs (of their six) */
  golds: number;
  /** added to the rider's stats (a stat never goes past STAT_CAP) */
  bonus: Partial<Stats>;
  color: number;
  stripe: number;
  blurb: string;
}

export const GEAR: Gear[] = [
  { id: 'b-plank', name: 'Rental Plank', discipline: 'board', golds: 0, bonus: {}, color: 0x5c6b7a, stripe: 0xdddddd, blurb: 'It is a board. Mostly.' },
  { id: 'b-pop', name: 'Popsicle', discipline: 'board', golds: 1, bonus: { tricks: 1, air: 1 }, color: 0xff6fb5, stripe: 0x7ef9ff, blurb: 'Light and poppy. Spins easy.' },
  { id: 'b-bolt', name: 'Thunderbolt', discipline: 'board', golds: 2, bonus: { speed: 1, boost: 2 }, color: 0x2e2bff, stripe: 0xffe600, blurb: 'Stiff, fast, hungry for boost.' },
  { id: 'b-carve', name: 'Carvinator', discipline: 'board', golds: 3, bonus: { edge: 2, stability: 1, speed: 1 }, color: 0x101010, stripe: 0xff3030, blurb: 'Rails a turn like it is on tracks.' },
  { id: 'b-nova', name: 'Supernova', discipline: 'board', golds: 4, bonus: { speed: 2, air: 2, tricks: 1 }, color: 0xff7a00, stripe: 0xffffff, blurb: 'Glows at night. Flies all day.' },
  { id: 'b-x', name: 'XTREME X1', discipline: 'board', golds: 6, bonus: { speed: 2, edge: 2, air: 2, tricks: 2, stability: 1, boost: 2 }, color: 0xffd400, stripe: 0x111111, blurb: 'The best board on the mountain.' },
  { id: 's-rent', name: 'Rental Sticks', discipline: 'ski', golds: 0, bonus: {}, color: 0x7a6a5c, stripe: 0xeeeeee, blurb: 'Smells like the last guy.' },
  { id: 's-twin', name: 'Twin Tips', discipline: 'ski', golds: 1, bonus: { tricks: 1, air: 1 }, color: 0x2bd9a0, stripe: 0xff2bd0, blurb: 'Ride them forwards or backwards.' },
  { id: 's-gs', name: 'GS Rockets', discipline: 'ski', golds: 2, bonus: { speed: 2, edge: 1 }, color: 0xd90429, stripe: 0xffffff, blurb: 'Race skis. Long, mean, fast.' },
  { id: 's-pow', name: 'Powder Hounds', discipline: 'ski', golds: 3, bonus: { stability: 2, boost: 1, air: 1 }, color: 0x3a0ca3, stripe: 0x4cc9f0, blurb: 'Fat and floaty. Hard to knock down.' },
  { id: 's-comet', name: 'Comets', discipline: 'ski', golds: 4, bonus: { speed: 2, tricks: 2, boost: 1 }, color: 0x00b4d8, stripe: 0xffd60a, blurb: 'Leave a trail of glitter.' },
  { id: 's-x', name: 'XTREME XS', discipline: 'ski', golds: 6, bonus: { speed: 2, edge: 2, air: 2, tricks: 2, stability: 1, boost: 2 }, color: 0xffd400, stripe: 0x111111, blurb: 'The best skis on the mountain.' },
];

export const gearById = (id: string): Gear | undefined => GEAR.find((g) => g.id === id);
export const gearFor = (d: Discipline): Gear[] => GEAR.filter((g) => g.discipline === d);
export const defaultGear = (d: Discipline): string => (d === 'board' ? 'b-plank' : 's-rent');

/** no stat goes past this, with gear and upgrades */
export const STAT_CAP = 15;
export function withGear(base: Stats, gearId: string | undefined, up?: Partial<Stats>): Stats {
  const g = gearId ? gearById(gearId) : undefined;
  const out = { ...base };
  if (up) for (const [k, v] of Object.entries(up)) out[k as keyof Stats] = Math.min(STAT_CAP, out[k as keyof Stats] + (v ?? 0));
  if (g) for (const [k, v] of Object.entries(g.bonus)) out[k as keyof Stats] = Math.min(STAT_CAP, out[k as keyof Stats] + (v ?? 0));
  return out;
}
