// Who is in an online race, as each game builds it (kept apart from the socket code so tests can use it).
import { gearFor } from '../data/gear';
import { riderById } from '../data/riders';
import type { Entrant } from '../game/sim';
import type { StartMsg } from './online';

/**
 * The riders of a race as this game builds them (every game builds them the same way): which ones it owns, and each
 * with their owner's upgrades and gear, or, in a Base room, everyone on raw stats with the starter board or skis.
 */
export function raceEntrants(m: StartMsg, myUserId: string, host: boolean): Entrant[] {
  return m.entrants.map((e) => ({
    ...e,
    local: e.bot ? host : e.owner === myUserId,
    gear: m.cfg.base ? gearFor(riderById(e.riderId).discipline)[0].id : e.gear,
    up: m.cfg.base ? undefined : e.up,
  }));
}
