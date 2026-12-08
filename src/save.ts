// The save: medals per rider per event, best scores and times, the Trick Book, chosen gear and outfits. Kept in
// localStorage, and in the cloud (Shoallhell account, game id `sx`) when signed in.
import { COURSES } from './data/courses';
import { defaultGear, GEAR } from './data/gear';
import { RIDERS, riderById, type Outfit } from './data/riders';
import { bookFor } from './data/tricks';

export interface Profile {
  v: 1;
  /** medals[riderId][`${courseId}:${event}`] = 1 bronze, 2 silver, 3 gold */
  medals: Record<string, Record<string, number>>;
  best: Record<string, number>;
  book: Record<string, string[]>;
  gear: Record<string, { gear: string; outfit: number }>;
  rider: string;
  settings: { music: number; sfx: number; voice: boolean };
  updated: number;
  races: number;
}

const KEY = 'smashsmashxtreme.save';

export function freshProfile(): Profile {
  return { v: 1, medals: {}, best: {}, book: {}, gear: {}, rider: 'roxy', settings: { music: 0.55, sfx: 0.8, voice: true }, updated: 0, races: 0 };
}

export let profile: Profile = load();

function load(): Profile {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (p && p.v === 1) return { ...freshProfile(), ...p };
  } catch {
    /* none */
  }
  return freshProfile();
}

let onSave: (() => void) | null = null;
export function setOnSave(f: () => void): void {
  onSave = f;
}
export function save(): void {
  profile.updated = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    /* full or blocked */
  }
  onSave?.();
}
export function replaceProfile(p: Profile): void {
  profile = { ...freshProfile(), ...p };
  save();
}

/** combine two saves: best of every medal, union of every trick */
export function mergeProfiles(a: Profile, b: Profile): Profile {
  const out: Profile = { ...freshProfile(), ...a, medals: {}, best: { ...a.best }, book: {}, gear: { ...b.gear, ...a.gear } };
  for (const src of [a, b])
    for (const [r, m] of Object.entries(src.medals)) {
      out.medals[r] ??= {};
      for (const [k, v] of Object.entries(m)) out.medals[r][k] = Math.max(out.medals[r][k] ?? 0, v);
    }
  for (const [k, v] of Object.entries(b.best)) out.best[k] = k.endsWith(':race') ? Math.min(out.best[k] ?? Infinity, v) : Math.max(out.best[k] ?? 0, v);
  for (const src of [a, b]) for (const [r, list] of Object.entries(src.book)) out.book[r] = [...new Set([...(out.book[r] ?? []), ...list])];
  out.races = Math.max(a.races, b.races);
  return out;
}

export function totalGolds(): number {
  let n = 0;
  for (const m of Object.values(profile.medals)) for (const v of Object.values(m)) if (v >= 3) n++;
  return n;
}
export function riderGolds(id: string): number {
  return Object.values(profile.medals[id] ?? {}).filter((v) => v >= 3).length;
}
export function riderUnlocked(id: string): boolean {
  return totalGolds() >= riderById(id).unlock;
}
export function courseUnlocked(id: string): boolean {
  return totalGolds() >= (COURSES.find((c) => c.id === id)?.unlock ?? 0);
}
export function bookPct(id: string): number {
  const all = bookFor(riderById(id));
  const have = new Set(profile.book[id] ?? []);
  return Math.round((all.filter((e) => have.has(e.id)).length / all.length) * 100);
}
export function outfitUnlocked(riderId: string, o: Outfit): boolean {
  const n = o.need;
  if (n.kind === 'free') return true;
  if (n.kind === 'golds') return riderGolds(riderId) >= n.n;
  if (n.kind === 'book') return bookPct(riderId) >= n.pct;
  return riderGolds(riderId) >= COURSES.length * 2;
}
export function gearUnlocked(id: string): boolean {
  return totalGolds() >= (GEAR.find((g) => g.id === id)?.golds ?? 99);
}
export function loadout(riderId: string): { gear: string; outfit: number } {
  const r = riderById(riderId);
  const g = profile.gear[riderId];
  const gear = g && gearUnlocked(g.gear) && GEAR.find((x) => x.id === g.gear)?.discipline === r.discipline ? g.gear : defaultGear(r.discipline);
  const outfit = g && r.outfits[g.outfit] && outfitUnlocked(riderId, r.outfits[g.outfit]) ? g.outfit : 0;
  return { gear, outfit };
}
export function allRiders() {
  return RIDERS;
}
