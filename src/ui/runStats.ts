// The run in numbers, for every rider, on the results screen: biggest trick, knockdowns, wipeouts and so on. The best
// in each column is lit.
import type { RState, Sim } from '../game/sim';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

interface Col {
  head: string;
  tip: string;
  /** the number this column ranks by (higher is "better" unless low is) */
  val: (r: RState, sim: Sim) => number;
  show: (r: RState, sim: Sim) => string;
  /** the lit one is the lowest (wipeouts and the like), not the highest */
  low?: boolean;
}

/** how many times this rider knocked someone else down (from everyone else's own count of who got them) */
export const knockdowns = (sim: Sim, idx: number): number => sim.riders.reduce((n, o) => n + (o.idx === idx ? 0 : (o.tally.by[idx] ?? 0)), 0);

const COLS: Col[] = [
  { head: 'Biggest trick', tip: 'the most points from one trick', val: (r) => r.tally.bestPts, show: (r) => (r.tally.best ? `${esc(r.tally.best)} <b>${r.tally.bestPts.toLocaleString()}</b>` : '–') },
  { head: 'Tricks', tip: 'tricks landed', val: (r) => r.tally.tricks, show: (r) => String(r.tally.tricks) },
  { head: 'Ubers', tip: 'Uber tricks landed', val: (r) => r.tally.ubers, show: (r) => String(r.tally.ubers) },
  { head: 'Knockdowns', tip: 'riders you knocked down', val: (r, sim) => knockdowns(sim, r.idx), show: (r, sim) => String(knockdowns(sim, r.idx)) },
  { head: 'Knocked down', tip: 'times someone got you', val: (r) => r.tally.downed, show: (r) => String(r.tally.downed), low: true },
  { head: 'Wipeouts', tip: 'bad landings and rocks', val: (r) => r.tally.wipeouts, show: (r) => String(r.tally.wipeouts), low: true },
  { head: 'Rail falls', tip: 'lost your balance on a rail', val: (r) => r.tally.slips, show: (r) => String(r.tally.slips), low: true },
  { head: 'Biggest air', tip: 'longest time in the air', val: (r) => r.tally.air, show: (r) => `${r.tally.air.toFixed(1)}s` },
  { head: 'Longest grind', tip: 'longest rail grind', val: (r) => r.tally.grind, show: (r) => `${r.tally.grind.toFixed(1)}s` },
  { head: 'Top speed', tip: 'fastest you went', val: (r) => r.tally.top, show: (r) => `${Math.round(r.tally.top * 3.6)} km/h` },
  { head: 'Items', tip: 'items used', val: (r) => r.tally.items, show: (r) => String(r.tally.items) },
];

/** the tricks columns; the rest go in a second table, so each is narrow enough to fit without scrolling sideways */
const TRICK_COLS = ['Biggest trick', 'Tricks', 'Ubers', 'Biggest air', 'Longest grind', 'Top speed'];

/** the two tables (tricks and records, then the rough stuff), riders in the order given (results order), yours marked */
export function runStatsHtml(sim: Sim, order: number[], me: number): string {
  const rs = order.map((i) => sim.riders[i]).filter(Boolean);
  const table = (title: string, cols: Col[]) => {
    const best = cols.map((c) => {
      const vs = rs.map((r) => c.val(r, sim));
      const b = c.low ? Math.min(...vs) : Math.max(...vs);
      // nothing to light when everyone is level (all zero, say)
      return vs.every((v) => v === b) ? null : b;
    });
    const head = `<tr><th></th>${cols.map((c) => `<th title="${c.tip}">${c.head}</th>`).join('')}</tr>`;
    const rows = rs.map((r) => `<tr class="${r.idx === me ? 'me' : ''}"><td class="who">${esc(r.name)}${r.bot ? ' 🤖' : ''}</td>${cols.map((c, k) => `<td class="${best[k] !== null && c.val(r, sim) === best[k] ? 'top' : ''}">${c.show(r, sim)}</td>`).join('')}</tr>`);
    return `<h4>${title}</h4><table>${head}${rows.join('')}</table>`;
  };
  const tricks = COLS.filter((c) => TRICK_COLS.includes(c.head));
  const rough = COLS.filter((c) => !TRICK_COLS.includes(c.head));
  return `<div class="runstats">${table('Run stats', tricks)}${table('Rough stuff', rough)}</div>`;
}
