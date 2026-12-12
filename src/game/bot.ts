// Bots: pick a line (ramps, rails, item boxes, the inside of turns), dodge rocks, trick to fit the air they get,
// boost and use items. `skill` (0-1) is how well they do all of it.
import type { Input, RState, Sim } from './sim';
import { airRates, noInput, UBER_GEAR_BACK, uberRate } from './sim';
import { UBER_BITS } from '../data/riders';

const GRABS = [1, 2, 4, 8, 5, 3, 10, 12];

/**
 * How good a run's bots are, from the course's tier and the golds the player's current rider has won (that rider's own):
 * skill (0-1, how well they ride), gear (which of their six boards or skis: never better than the ones this rider's
 * golds have unlocked) and up (stat points spent on upgrades, a little under what this rider has earned). Kept easy
 * enough that a fast rider who rides well wins, while a slow one has to ride close to perfectly to beat the fast bots.
 */
export function botLevel(tier: number, golds: number, showoff: boolean): { skill: number; gear: number; up: number } {
  const g = Math.max(0, golds);
  const skill = Math.min(SKILL_MAX, SKILL0 + tier * SKILL_TIER + g * SKILL_GOLD) + (showoff ? -0.1 : 0);
  // the gear a rider's golds unlock: 0, 1, 2, 3, 4 golds, then the best at 6
  const gear = Math.max(0, Math.min(5, (g >= 6 ? 5 : Math.min(4, g)) + GEAR_OFF));
  const up = Math.min(12, g * UP_GOLD);
  return { skill, gear, up };
}
// tuned with a sweep of whole races on every course: a good fast rider (Brick, Marco) wins 80-100% at every stage;
// a slow one (Fern, Roxy) mostly loses unless they ride near-perfectly (then about half)
const SKILL0 = 0.4;
const SKILL_TIER = 0.06;
const SKILL_GOLD = 0.02;
const SKILL_MAX = 0.85;
const GEAR_OFF = 0;
const UP_GOLD = 0.45;

export function botInput(sim: Sim, r: RState, dt: number): Input {
  const inp = noInput();
  const T = sim.track;
  const b = r.brain;
  const sk = r.skill;
  const showoff = sim.event === 'showoff';
  if (r.crash > 0 || r.finished) return inp;

  if (r.grounded || r.grind >= 0) {
    // choose a target line from what is coming up
    const ahead = r.s + 18 + r.v * 0.8;
    let tx = -Math.sign(T.yawAt(r.s + 40) - T.yawAt(r.s)) * T.wAt(r.s) * 0.35;
    let want = 0;
    for (const rp of T.ramps) {
      if (rp.s0 + rp.len < r.s + 4 || rp.s0 > ahead + 30) continue;
      const pri = rp.big ? 3 : showoff ? 2 : 1 + sk;
      if (pri > want) {
        want = pri;
        tx = (rp.x0 + rp.x1) / 2;
      }
      // pre-wind before the lip
      const lip = rp.s0 + rp.len;
      if (r.s > lip - r.v * (0.45 + 0.25 * sk) && r.s < lip && Math.abs(r.x - (rp.x0 + rp.x1) / 2) < (rp.x1 - rp.x0) / 2) inp.jump = r.s < lip - 0.6;
    }
    if (showoff || sk > 0.5)
      for (const rl of T.rails) {
        if (rl.s0 < r.s + 6 || rl.s0 > ahead) continue;
        if (want < 2) {
          want = 2;
          tx = rl.x0;
        }
        if (Math.abs(r.x - rl.x0) < 1 && rl.s0 - r.s < 4) inp.jump = true;
      }
    // on a rail: the good ones crouch near its end and wind up a trick to pop off with (the end lets go for them)
    if (r.grind >= 0 && (showoff || sk > 0.4)) {
      const left = T.rails[r.grind].s1 - r.s;
      if (left > 0 && left < r.v * 0.55) inp.jump = true;
    }
    if (sim.items && !r.item && want < 2)
      for (const bx of T.boxes) {
        if (bx.s < r.s + 5 || bx.s > ahead + 20) continue;
        let best = bx.xs[0];
        for (const x of bx.xs) if (Math.abs(x - r.x) < Math.abs(best - r.x)) best = x;
        tx = best;
        want = 2;
      }
    for (const p of T.pads) if (p.s > r.s + 5 && p.s < ahead && want < 2) tx = p.x;
    // dodge rocks
    for (const h of T.hazards) {
      if (h.s < r.s || h.s > r.s + 30 + r.v * 0.5) continue;
      const projected = r.x + Math.sin(r.head) * (h.s - r.s);
      if (Math.abs(projected - h.x) < h.r + 2.2 && sk > 0.15) tx = h.x + (r.x > h.x ? 1 : -1) * (h.r + 3.5);
    }
    // and items in flight that are near
    for (const p of sim.projs) if (p.kind === 'mine' && p.s > r.s && p.s - r.s < 25 && Math.abs(p.x - r.x) < 3) tx = p.x + (r.x > p.x ? 4 : -4);
    // at a split, keep to one trail (the one the plan points into, else the nearer one)
    const look = T.lanes(r.s + 25 + r.v * 0.6);
    const here = T.lanes(r.s);
    const ls = here.length === 2 ? here : look;
    if (ls.length === 2) {
      if (b.lane === 0) b.lane = Math.abs(tx - (ls[0][0] + ls[0][1]) / 2) < Math.abs(tx - (ls[1][0] + ls[1][1]) / 2) ? -1 : 1;
      if (here.length === 2) b.lane = r.x < (here[0][1] + here[1][0]) / 2 ? -1 : 1;
      const [lo, hi] = ls[b.lane < 0 ? 0 : 1];
      tx = Math.max(lo + 2.5, Math.min(hi - 2.5, tx));
    } else b.lane = 0;
    b.targetX += (tx - b.targetX) * Math.min(1, dt * (2 + sk * 4));
    // never aim more than ~35 degrees across the hill (that is how a slow rider ends up stopped sideways)
    const desired = Math.max(-0.6, Math.min(0.6, Math.atan2(b.targetX - r.x, Math.max(22, 14 + r.v * 0.4))));
    inp.steer = Math.max(-1, Math.min(1, (desired - r.head) * 3));
    inp.up = Math.abs(inp.steer) < 0.3 ? 1 : 0;
    // boost on the straights
    if (!showoff && r.boost > 0.25 + (1 - sk) * 0.3 && Math.abs(r.head) < 0.3) inp.boost = true;
    if (r.xtreme && !showoff) inp.boost = true;
    // shove a neighbour now and then
    // (a shove goes the way the stick points: toward them)
    if (!showoff && sk > 0.4 && sim.clock > 12)
      for (const o of sim.riders)
        if (o !== r && !o.finished && o.crash <= 0 && Math.abs(o.s - r.s) < 2.5 && Math.abs(o.x - r.x) < 2.8 && sim.rnd() < 0.0025) {
          inp.shove = true;
          inp.steer = Math.sign(o.x - r.x) || 1;
        }
    // on a rail they balance: steer against the tip, a little late and loose the less skilled they are
    if (r.grind >= 0) {
      const late = (1 - sk) * 0.5;
      const want = -(r.bal * (1.1 + sk * 0.9) + r.balV * (0.4 - late * 0.3));
      // the less skilled ones lose focus now and then (and sometimes fall off)
      const lapse = Math.sin(r.grindT * 1.7 + r.idx * 2.1) > 0.3 + sk * 0.9;
      inp.steer = lapse ? 0 : Math.max(-1, Math.min(1, want));
    }
    // crouched for a jump: choose the trick now and wind up for it with the stick
    if (inp.jump) {
      if (b.plan !== 1) {
        b.plan = 1;
        const R = sim.rnd;
        b.spinDir = R() < 0.5 ? -1 : 1;
        b.flipDir = R() < 0.3 + sk * 0.3 ? (R() < 0.6 ? -1 : 1) : 0;
      }
      // (on a rail the stick also balances: wind a little less and keep correcting)
      const bal = r.grind >= 0 ? Math.max(-1, Math.min(1, -(r.bal * 1.6 + r.balV * 0.4))) : 0;
      if (b.flipDir) {
        inp.up = b.flipDir;
        inp.steer = bal;
      } else inp.steer = r.grind >= 0 ? Math.max(-1, Math.min(1, b.spinDir * 0.65 + bal * 0.6)) : b.spinDir;
    } else if (r.charge <= 0) b.plan = 0;
    // riding switch: ride it out a moment, then a quick tap back turns them around
    if (r.sw && r.grounded && r.grind < 0 && !inp.jump && r.charge <= 0) {
      b.swT += dt;
      const wait = 0.8 + (1 - sk) * 1.6;
      if (b.swT > wait && b.swT < wait + 0.08) inp.up = -1;
      else if (b.swT > wait + 1) b.swT = 0;
    } else b.swT = 0;
  } else {
    // in the air: how long until we land?
    const g = 15 * (1.12 - r.stats.air * 0.02);
    const h = r.y - T.groundY(r.s + r.v * 0.6, r.x);
    const tLand = (r.vy + Math.sqrt(Math.max(0, r.vy * r.vy + 2 * g * Math.max(0, h)))) / g;
    const R = sim.rnd;
    const rates = airRates(r);
    const sr = r.chamber === 2 ? 0 : r.chamber === 1 ? rates.spin : rates.spin * 0.5;
    const fr = r.chamber === 2 ? rates.flip : r.chamber === 1 ? rates.flip * 0.35 : rates.flip * 0.5;
    if (b.plan !== 2) {
      b.plan = 2;
      b.grab = GRABS[Math.floor(R() * GRABS.length)];
      b.tweakAt = sk > 0.35 && R() < 0.4 + sk * 0.4 ? 0.25 + R() * 0.3 : 99;
      // an Uber that fits this air
      b.uber = -1;
      if (r.xtreme && R() < 0.85) {
        const fits = r.rider.ubers.map((u, i) => [i, u.time / uberRate(r.stats)] as const).filter(([, d]) => d + UBER_GEAR_BACK + 0.3 < tLand);
        if (fits.length) b.uber = fits[Math.floor(R() * fits.length)][0];
      }
      if (!r.chamber && R() < 0.6) b.spinDir = R() < 0.5 ? -1 : 1;
    }
    const margin = 0.35 - sk * 0.2 + (R() < 0.002 * (1 - sk) ? 0.6 : 0);
    if (b.uber >= 0 && r.uber < 0 && !r.uberUsed) {
      inp.boost = true;
      inp.grabs = UBER_BITS[b.uber];
    } else if (r.uber >= 0) {
      // in it: hold it to the end (the good ones hold on longer with air to spare) and let go in time to land
      const u = r.rider.ubers[r.uber];
      const p = r.uberT / u.time;
      const left = tLand - 0.3 - margin * 0.5;
      // (it plays to 100% by itself; past that only the good ones hold on, while there is air)
      // (and leave time to wind down and get the gear back on before touchdown)
      const keep = p < 1 || (sk > 0.6 && left > UBER_GEAR_BACK + 0.6);
      if (keep) inp.grabs = UBER_BITS[r.uber];
    } else if (r.uber < 0) {
      // keep the rotation going while the rest of it fits
      if (r.chamber === 2) {
        if (tLand > (2 * Math.PI) / fr + margin) inp.up = b.flipDir || r.chDir;
        if (tLand < 0.45 && sk > 0.5) inp.steer = b.spinDir * 0.6;
      } else if (sr > 0 && tLand > Math.PI / sr + margin + 0.1) inp.steer = b.spinDir;
      if (r.airT > 0.15 && tLand > 0.35 + margin && (showoff || sk > 0.3)) {
        inp.grabs = b.grab;
        // (X with a grab calls an Uber while XTREME is lit, so then they don't tweak)
        if (r.grabTime > b.tweakAt && tLand > 0.45 + margin && !r.xtreme) inp.boost = true;
      }
    }
  }
  // items
  if (r.item && r.roll <= 0) {
    b.itemWait += dt;
    const it = r.item;
    let use = b.itemWait > 3 + (1 - sk) * 4;
    if (it === 'snowball' || it === 'avalanche') use ||= sim.riders.some((o) => o !== r && o.s > r.s && o.s - r.s < 40 && Math.abs(o.x - r.x) < 6);
    if (it === 'mine') use ||= sim.riders.some((o) => o !== r && o.s < r.s && r.s - o.s < 15);
    if (it === 'rocket' || it === 'yeti' || it === 'blizzard' || it === 'comet' || it === 'rampage' || it === 'portal' || it === 'magnet' || it === 'penguins') use ||= b.itemWait > 1;
    if (it === 'shield') use ||= true;
    if (it === 'moon') use ||= b.itemWait > 0.5 && r.grounded;
    if (it === 'decoy') use ||= sim.riders.some((o) => o !== r && o.s < r.s && r.s - o.s < 25);
    if (use) {
      inp.item = true;
      b.itemWait = 0;
    }
  }
  return inp;
}
