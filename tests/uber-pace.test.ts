// An Uber with lots of air to spare is drawn stretched over that air: the rider keeps doing it (slower) and finishes
// it, board back on the feet, right as they land, never hanging there finished and doing nothing. A trick that won't
// make it is drawn exactly as far along as it really is.
import { describe, expect, it } from 'vitest';
import { COURSES } from '../src/data/courses';
import { RIDERS, UBER_BITS } from '../src/data/riders';
import { Sim, noInput, uberRate, type Input } from '../src/game/sim';
import { airLeft, uberPace } from '../src/render/uberPace';

const DT = 1 / 60;

function flight(riderId: string, courseIdx: number, slot: number, delay: number) {
  const sim = new Sim(COURSES[courseIdx], 'race', false, [{ riderId, name: 'R', outfit: 0, gear: 'b-plank', local: true, human: true, bot: false }], 1);
  sim.countdown = 0;
  const r = sim.riders[0];
  const T = sim.track;
  const step = (inp: Partial<Input>) => sim.step(DT, new Map([[0, { ...noInput(), ...inp }]]));
  // a big ramp well clear of any split (landing on the ridge between trails knocks you sideways)
  const clear = (s0: number) => [0, 30, 60, 90, 120, 150, 180].every((d) => T.lanes(s0 + d).length === 1);
  const rp = T.ramps.find((x) => x.h >= 4 && x.s0 > 200 && clear(x.s0))!;
  r.s = rp.s0 - 25;
  r.x = (rp.x0 + rp.x1) / 2;
  r.y = T.groundY(r.s, r.x);
  r.v = 26;
  r.xtreme = true;
  r.xtremeT = 15;
  for (let n = 0; r.grounded && n < 300; n++) step({ jump: r.s > rp.s0 - 12 });
  for (let i = 0; i < delay; i++) step({});
  let shown = 0;
  const trace: { shown: number; done: number }[] = [];
  for (let i = 0; i < 900 && !r.grounded && r.grind < 0 && r.crash <= 0; i++) {
    step(i < 8 ? { boost: true, grabs: UBER_BITS[slot] } : {});
    if (r.uber < 0 || r.grounded) continue;
    const u = r.rider.ubers[r.uber];
    shown = uberPace(shown, r.uberT / u.time, uberRate(r.stats) / u.time, airLeft(T, r), DT);
    trace.push({ shown, done: r.uberT / u.time });
  }
  return { trace, crashed: r.crash > 0 };
}

describe('Uber animation pace', () => {
  for (const rd of RIDERS)
    it(`${rd.name}: with air to spare the R2 Uber keeps going and finishes as they land`, () => {
      // a big ramp on the volcano course (lots of air)
      const { trace, crashed } = flight(rd.id, 2, 3, 2);
      expect(crashed).toBe(false);
      expect(trace.length).toBeGreaterThan(30);
      // finished on screen by touchdown (board back on)
      expect(trace[trace.length - 1].shown).toBeGreaterThan(0.97);
      // and never finished early: at most a few tenths of a second drawn finished before landing
      const finishedFrames = trace.filter((f) => f.shown >= 1).length;
      expect(finishedFrames * DT).toBeLessThan(0.45);
      // always moving while still in the air
      for (let i = 1; i < trace.length; i++) if (trace[i - 1].shown < 1) expect(trace[i].shown).toBeGreaterThan(trace[i - 1].shown);
    });
  it("a late Uber that won't make it is drawn as far along as it is", () => {
    const { trace } = flight('brick', 1, 3, 60);
    expect(trace.length).toBeGreaterThan(5);
    for (const f of trace) expect(Math.abs(f.shown - Math.min(1, f.done))).toBeLessThan(0.03);
  });
});
