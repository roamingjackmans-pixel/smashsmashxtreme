// Every course and event plays to the end with bots: nobody gets stuck, nothing goes NaN, tricks get landed.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { gearFor } from '../src/data/gear';
import { RIDERS } from '../src/data/riders';
import { botInput } from '../src/game/bot';
import { Sim, type Input } from '../src/game/sim';

function run(courseIdx: number, event: 'race' | 'showoff', skill: number, seed = 7) {
  const c = COURSES[courseIdx];
  const sim = new Sim(
    c,
    event,
    event === 'race',
    RIDERS.map((r) => ({ riderId: r.id, name: r.name, outfit: 0, gear: gearFor(r.discipline)[0].id, local: true, human: false, bot: true, skill })),
    seed,
  );
  const stats = new Map<number, { tricks: number; crashes: number; maxV: number; pts: number; ubers: number; items: number; air: number; best: string }>();
  sim.riders.forEach((r) => stats.set(r.idx, { tricks: 0, crashes: 0, maxV: 0, pts: 0, ubers: 0, items: 0, air: 0, best: "" }));
  const dt = 1 / 60;
  for (let i = 0; i < 60 * 900 && !sim.riders.every((r) => r.finished); i++) {
    const inputs = new Map<number, Input>();
    for (const r of sim.riders) inputs.set(r.idx, botInput(sim, r, dt));
    sim.step(dt, inputs);
    for (const e of sim.events) {
      const st = stats.get(e.r)!;
      if (e.t === 'trick') {
        st.tricks++;
        st.pts += e.pts;
        if (!st.best || e.pts > Number(st.best.split(":")[0])) st.best = `${e.pts}:${e.name}`;
        if (e.uber) st.ubers++;
      }
      if (e.t === 'crash') st.crashes++;
      if (e.t === 'fire') st.items++;
    }
    sim.events.length = 0;
    for (const r of sim.riders) {
      const st = stats.get(r.idx)!;
      st.maxV = Math.max(st.maxV, r.v);
      if (!r.grounded && r.grind < 0) st.air += dt;
      expect(Number.isFinite(r.s + r.x + r.y + r.v)).toBe(true);
    }
  }
  return { sim, stats };
}

describe('bots play every course', () => {
  for (let ci = 0; ci < COURSES.length; ci++)
    for (const ev of ['race', 'showoff'] as const)
      it(`${COURSES[ci].name} ${ev}`, () => {
        const { sim, stats } = run(ci, ev, 0.7);
        const rows = sim.riders
          .map((r) => {
            const s = stats.get(r.idx)!;
            return `${r.name.padEnd(16)} ${r.finished ? r.finishT.toFixed(1).padStart(6) : '   DNF'}s  max ${(s.maxV * 3.6).toFixed(0).padStart(3)}km/h  tricks ${String(s.tricks).padStart(3)} ubers ${s.ubers} crashes ${String(s.crashes).padStart(2)} items ${s.items} air ${s.air.toFixed(0)}s  score ${r.score}  best ${s.best}`;
          })
          .join('\n');
        console.log(`${COURSES[ci].name} ${ev}\n${rows}`);
        if (ev === 'race') expect(sim.riders.every((r) => r.finished)).toBe(true);
        // a Showoff clock should almost never run out: every bot reaches the bottom with at least 20% of it to spare
        if (ev === 'showoff') expect(sim.riders.every((r) => r.finished && r.finishT < COURSES[ci].showoffTime * 0.8)).toBe(true);
        expect(sim.riders.some((r) => r.score > 0)).toBe(true);
        // (a whole course with ten bots: give a slow CI machine room)
      }, 30000);
});
