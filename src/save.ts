// The save: medals per rider per event, best scores and times, the Trick Book, chosen gear and outfits. Kept in
// localStorage, and in the cloud (Shoallhell account, game id `sx`) when signed in.
import { COURSES } from './data/courses';
import { defaultGear, GEAR } from './data/gear';
import { cleanUberOrder, RIDERS, riderById, shopUber, STAT_KEYS, UBER_TIERS, type Outfit, type Stats, type UberPick } from './data/riders';
import { bookFor } from './data/tricks';
import { cosmeticById, type Looks, type PowerSlot } from './data/cosmetics';

export interface Profile {
  v: 1;
  /** medals[riderId][`${courseId}:${event}`] = 1 bronze, 2 silver, 3 gold */
  medals: Record<string, Record<string, number>>;
  best: Record<string, number>;
  book: Record<string, string[]>;
  gear: Record<string, { gear: string; outfit: number }>;
  /** stat points each rider has spent (earned from their medals) */
  upgrades: Record<string, Partial<Stats>>;
  /** Store: coins, what has been bought, what each rider wears, and the power looks */
  coins: number;
  owned: string[];
  looks: Record<string, Omit<Looks, 'powers'>>;
  powers: Partial<Record<PowerSlot, string>>;
  rider: string;
  /** which Uber each button does, per rider (see withUberOrder); a rider without one has the usual order */
  uberOrder?: Record<string, UberPick[]>;
  /** the old Uber looks (flares on Ubers) were taken out of the Store and paid back */
  ubRefunded?: boolean;
  /** names you gave your riders (riderId -> name); a rider without one goes by their own */
  names?: Record<string, string>;
  settings: { music: number; sfx: number; voice: boolean };
  updated: number;
  races: number;
}

const KEY = 'skisnowboardxtreme.save';
/** where saves were kept before the game was renamed: read once, so nobody loses their progress */
const LEGACY_KEY = 'smashsmashxtreme.save';

export function freshProfile(): Profile {
  return { v: 1, medals: {}, best: {}, book: {}, gear: {}, upgrades: {}, coins: 0, owned: [], looks: {}, powers: {}, rider: 'roxy', settings: { music: 0.55, sfx: 0.8, voice: true }, updated: 0, races: 0 };
}

/** the old Uber looks and what they cost: gone from the Store, so anyone who bought one gets the coins back (once) */
const UBER_LOOK_PRICES: Record<string, number> = { 'p-ub-bubbles': 100, 'p-ub-frost': 150, 'p-ub-comet': 200, 'p-ub-zap': 300, 'p-ub-ghost': 500, 'p-ub-hearts': 700, 'p-ub-orbit': 1050, 'p-ub-galaxy': 1550, 'p-ub-tornado': 2300, 'p-ub-fireworks': 3400, 'p-ub-blackhole': 5050, 'p-ub-nova': 7500 };
export function retireUberLooks(p: Profile): Profile {
  const old = (p.owned ?? []).filter((id) => id in UBER_LOOK_PRICES);
  if (!p.ubRefunded) {
    p.coins = (p.coins ?? 0) + old.reduce((a, id) => a + UBER_LOOK_PRICES[id], 0);
    p.ubRefunded = true;
  }
  p.owned = (p.owned ?? []).filter((id) => !(id in UBER_LOOK_PRICES));
  const pw = (p.powers ?? {}) as Record<string, string>;
  for (const k of ['uber1', 'uber2', 'uber3']) delete pw[k];
  return p;
}

export let profile: Profile = load();

function load(): Profile {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem(LEGACY_KEY) || 'null');
    if (p && p.v === 1) return retireUberLooks({ ...freshProfile(), ...p });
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
  profile = retireUberLooks({ ...freshProfile(), ...p });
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
  for (const [k, v] of Object.entries(b.best)) out.best[k] = k.endsWith(':race') || k.endsWith(':carnage') ? Math.min(out.best[k] ?? Infinity, v) : Math.max(out.best[k] ?? 0, v);
  for (const src of [a, b]) for (const [r, list] of Object.entries(src.book)) out.book[r] = [...new Set([...(out.book[r] ?? []), ...list])];
  out.races = Math.max(a.races, b.races);
  out.upgrades = { ...(b.upgrades ?? {}), ...(a.upgrades ?? {}) };
  out.uberOrder = { ...(b.uberOrder ?? {}), ...(a.uberOrder ?? {}) };
  out.coins = Math.max(a.coins ?? 0, b.coins ?? 0);
  out.owned = [...new Set([...(a.owned ?? []), ...(b.owned ?? [])])];
  out.looks = { ...(b.looks ?? {}), ...(a.looks ?? {}) };
  out.powers = { ...(b.powers ?? {}), ...(a.powers ?? {}) };
  out.names = { ...(b.names ?? {}), ...(a.names ?? {}) };
  out.ubRefunded = !!(a.ubRefunded || b.ubRefunded);
  return out;
}

/** the longest a rider's name can be */
export const NAME_MAX = 20;
/** what a rider is called: the name you gave them, else their own */
export function riderName(id: string): string {
  return profile.names?.[id]?.trim() || riderById(id).name;
}
/** rename a rider (an empty name goes back to their own) */
export function renameRider(id: string, name: string): void {
  const n = name.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  profile.names ??= {};
  if (!n || n === riderById(id).name) delete profile.names[id];
  else profile.names[id] = n;
  save();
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
/** a board or skis is unlocked by that rider's own golds */
export function gearUnlocked(id: string, riderId: string): boolean {
  const g = GEAR.find((x) => x.id === id);
  return !!g && g.discipline === riderById(riderId).discipline && riderGolds(riderId) >= g.golds;
}
export function loadout(riderId: string): { gear: string; outfit: number } {
  const r = riderById(riderId);
  const g = profile.gear[riderId];
  const gear = g && gearUnlocked(g.gear, riderId) ? g.gear : defaultGear(r.discipline);
  const outfit = g && r.outfits[g.outfit] && outfitUnlocked(riderId, r.outfits[g.outfit]) ? g.outfit : 0;
  return { gear, outfit };
}
/**
 * Upgrade points, earned per event with each rider: bronze 1, silver 3, gold 6 (a straight gold pays all 6; 8 courses x
 * 3 events: up to 144). Each point is +0.1 on one of that rider's stats (all 144: +14.4 in all), at most 60 points (+6)
 * in any one stat.
 */
export const MEDAL_POINTS = [0, 1, 3, 6];
export const POINT_VALUE = 0.1;
export const MAX_PER_STAT = 60;
export function upgradePoints(riderId: string): { earned: number; spent: number; left: number } {
  const earned = Object.values(profile.medals[riderId] ?? {}).reduce((a, m) => a + (MEDAL_POINTS[m] ?? 0), 0);
  const spent = Object.values(upgrades(riderId)).reduce((a, b) => a + (b ?? 0), 0);
  return { earned, spent, left: Math.max(0, earned - spent) };
}
/** the points a rider has put into each stat (never more than they have earned) */
export function upgrades(riderId: string): Partial<Stats> {
  const up: Partial<Stats> = {};
  for (const k of STAT_KEYS) up[k] = Math.max(0, Math.min(MAX_PER_STAT, Math.round(profile.upgrades[riderId]?.[k] ?? 0)));
  const earned = Object.values(profile.medals[riderId] ?? {}).reduce((a, m) => a + (MEDAL_POINTS[m] ?? 0), 0);
  // more spent than earned (points are worth less than they were): scale the whole build down to fit, keeping its shape
  const total = Object.values(up).reduce((a, b) => a + (b ?? 0), 0);
  if (total > earned) {
    const k = earned / total;
    for (const s of STAT_KEYS) up[s] = Math.floor((up[s] ?? 0) * k);
    let left = earned - Object.values(up).reduce((a, b) => a + (b ?? 0), 0);
    for (const s of STAT_KEYS) {
      if (left <= 0) break;
      if ((profile.upgrades[riderId]?.[s] ?? 0) > (up[s] ?? 0)) {
        up[s] = (up[s] ?? 0) + 1;
        left--;
      }
    }
  }
  return up;
}
/** which Uber each button does for a rider: their own list's index, or a Store Uber's id (only ones you own) */
export function uberOrderFor(riderId: string): UberPick[] {
  const o = cleanUberOrder(profile.uberOrder?.[riderId]);
  for (const tier of UBER_TIERS) for (const s of tier) if (typeof o[s] === 'string' && !profile.owned.includes(o[s] as string)) o[s] = freeOwn(o, tier);
  return o;
}
/** one of the rider's own Ubers of this kind that is on none of its buttons */
function freeOwn(o: UberPick[], tier: number[]): number {
  return tier.find((ix) => !tier.some((s) => o[s] === ix)) ?? tier[0];
}
/** the Ubers that can go on a button: the rider's own of its kind, then the Store ones of that kind you own */
export function uberChoices(slot: number): UberPick[] {
  const k = UBER_TIERS.findIndex((t) => t.includes(slot));
  return [...UBER_TIERS[k], ...profile.owned.filter((id) => shopUber(id)?.tier === k)];
}
/** put an Uber on button `slot`: if it is already on another of its kind's buttons the two swap; else it replaces */
export function setUberButton(riderId: string, slot: number, pick: UberPick): void {
  const o = uberOrderFor(riderId);
  const was = o.indexOf(pick);
  if (was >= 0) o[was] = o[slot];
  o[slot] = pick;
  profile.uberOrder ??= {};
  profile.uberOrder[riderId] = cleanUberOrder(o);
}
/** take a Store Uber off this rider's buttons (their own Uber goes back on) */
export function takeOffUber(riderId: string, id: string): void {
  const o = uberOrderFor(riderId);
  for (const tier of UBER_TIERS) for (const s of tier) if (o[s] === id) o[s] = freeOwn(o, tier);
  profile.uberOrder ??= {};
  profile.uberOrder[riderId] = cleanUberOrder(o);
}
/** what those points add to the rider's stats */
export function upgradeStats(riderId: string): Partial<Stats> {
  const out: Partial<Stats> = {};
  for (const [k, v] of Object.entries(upgrades(riderId))) if (v) out[k as keyof Stats] = v * POINT_VALUE;
  return out;
}
/** what a rider wears (only things that are owned and fit the rider), plus the player's power looks */
export function looksFor(riderId: string): Looks {
  const r = riderById(riderId);
  const l = profile.looks[riderId] ?? {};
  const own = (id?: string) => (id && profile.owned.includes(id) ? id : undefined);
  const ride = own(l.ride);
  const powers: Looks['powers'] = {};
  for (const [slot, id] of Object.entries(profile.powers ?? {})) if (own(id)) powers[slot as PowerSlot] = id;
  return {
    ride: ride && cosmeticById(ride)?.discipline === r.discipline ? ride : undefined,
    head: own(l.head),
    clothes: own(l.clothes),
    acc: own(l.acc),
    powers,
  };
}
export function allRiders() {
  return RIDERS;
}
