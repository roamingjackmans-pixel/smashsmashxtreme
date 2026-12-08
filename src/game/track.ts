// A course as data. Everything on it is addressed in track space: s = metres down the course (horizontal distance
// along the centreline), x = metres right of the centreline, and world height y. Riders move in that space, which
// keeps the physics cheap and robust (no mesh collision): the ground height at (s, x) is a formula.
import type { Course, EventKind } from '../data/courses';

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Ramp {
  s0: number;
  len: number;
  h: number;
  x0: number;
  x1: number;
  big: boolean;
}
export interface Rail {
  s0: number;
  s1: number;
  x0: number;
  x1: number;
  h: number;
  /** a sky rail: high up after a mega jump, only for riders with Air SKY_AIR or more; it slopes down to the snow at
   * its end */
  sky?: boolean;
}
/** the Air stat a rider needs to land on a sky rail */
export const SKY_AIR = 7.5;
export interface Pad {
  s: number;
  x: number;
}
export interface BoxRow {
  s: number;
  xs: number[];
}
export interface Hazard {
  s: number;
  x: number;
  r: number;
  kind: number;
}

export const DS = 2;
export const WALL = 1.6;

export class Track {
  course: Course;
  event: EventKind;
  n: number;
  length: number;
  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  yaw: Float32Array;
  grade: Float32Array;
  /** half-width of the whole corridor */
  w: Float32Array;
  bank: Float32Array;
  /** where the course splits: a rocky ridge of half-width isl (0 = no ridge) centred at islC, islH tall */
  isl: Float32Array;
  islC: Float32Array;
  /** the layout, for the map and the bots: 'single', 'open' (twice as wide) or 'split' (two trails) */
  sections: { s0: number; s1: number; kind: 'single' | 'open' | 'split' }[] = [];
  ramps: Ramp[] = [];
  rails: Rail[] = [];
  /** the sky rails among them */
  skyRails: Rail[] = [];
  pads: Pad[] = [];
  boxes: BoxRow[] = [];
  hazards: Hazard[] = [];
  /** for fast lookups: feature lists sorted by s */
  private rampIdx: Int16Array;

  constructor(course: Course, event: EventKind, items: boolean) {
    this.course = course;
    this.event = event;
    const R = rng(course.seed);
    this.length = course.length;
    const n = Math.ceil(course.length / DS) + 60;
    this.n = n;
    this.px = new Float32Array(n);
    this.py = new Float32Array(n);
    this.pz = new Float32Array(n);
    this.yaw = new Float32Array(n);
    this.grade = new Float32Array(n);
    this.w = new Float32Array(n);
    this.bank = new Float32Array(n);
    this.isl = new Float32Array(n);
    this.islC = new Float32Array(n);

    // the line: yaw and grade as sums of slow waves
    const yw = [0, 1, 2].map(() => ({ a: (0.3 + R() * 0.5) * course.twist, l: 280 + R() * 520, p: R() * 6.28 }));
    const gw = [0, 1].map(() => ({ a: 0.05 + R() * 0.06, l: 200 + R() * 300, p: R() * 6.28 }));
    const ww = { a: 4 + R() * 3, l: 300 + R() * 200, p: R() * 6.28 };
    let x = 0;
    let y = 0;
    let z = 0;
    for (let i = 0; i < n; i++) {
      const s = i * DS;
      let yawv = 0;
      for (const k of yw) yawv += k.a * Math.sin((s / k.l) * 6.283 + k.p);
      // calmer at the very start and end so the gates are straight
      const calm = Math.min(1, s / 150, Math.max(0, (course.length + 40 - s) / 150));
      yawv *= calm;
      let g = course.grade;
      for (const k of gw) g += k.a * Math.sin((s / k.l) * 6.283 + k.p);
      g = Math.max(0.08, g);
      if (s < 40) g = 0.12;
      if (s > course.length) g = 0.06;
      this.yaw[i] = yawv;
      this.grade[i] = g;
      this.px[i] = x;
      this.py[i] = y;
      this.pz[i] = z;
      x += Math.sin(yawv) * DS;
      z += Math.cos(yawv) * DS;
      y -= g * DS;
      this.w[i] = 17 + ww.a * Math.sin((s / ww.l) * 6.283 + ww.p);
    }
    // bank into turns: the outside of a turn is higher
    for (let i = 0; i < n; i++) {
      const a = this.yaw[Math.max(0, i - 3)];
      const b = this.yaw[Math.min(n - 1, i + 3)];
      const curv = (b - a) / (6 * DS);
      this.bank[i] = Math.max(-0.16, Math.min(0.16, curv * 18));
    }
    for (let i = 0; i < n; i++) if (i * DS < 60) this.w[i] = Math.min(this.w[i], 15);

    // the layout: one trail, then it opens up to twice as wide, splits into two trails around a rocky ridge, meets
    // back up, and opens again
    {
      let at = 0;
      let kind: 'single' | 'open' | 'split' = 'single';
      let len = 150;
      while (at < course.length + 100) {
        const end = Math.min(course.length + 120, at + len);
        this.sections.push({ s0: at, s1: end, kind });
        at = end;
        const r = R();
        if (at > course.length - 260) {
          kind = 'single';
          len = 999;
        } else if (kind === 'single') {
          // (the mega-jump course stays mostly one wide trail, so the big jumps and their sky rails fit)
          kind = r < (course.layout === 'mega' ? 0.25 : 0.55) ? 'split' : 'open';
          len = kind === 'split' ? 300 + R() * 220 : 150 + R() * 130;
        } else if (kind === 'open') {
          kind = r < (course.layout === 'mega' ? 0.2 : 0.6) ? 'split' : 'single';
          len = kind === 'split' ? 300 + R() * 220 : 130 + R() * 120;
        } else {
          kind = r < 0.55 ? 'single' : 'open';
          len = kind === 'single' ? 130 + R() * 120 : 150 + R() * 130;
        }
      }
      const tw = new Float32Array(n);
      const ti = new Float32Array(n);
      const tc = new Float32Array(n);
      for (const sec of this.sections) {
        const off = (R() * 2 - 1) * 0.16;
        for (let i = Math.floor(sec.s0 / DS); i < Math.min(n, Math.ceil(sec.s1 / DS)); i++) {
          const base = this.w[i];
          tw[i] = sec.kind === 'single' ? base : Math.min(36, base * 2);
          ti[i] = sec.kind === 'split' ? tw[i] * 0.24 : 0;
          tc[i] = sec.kind === 'split' ? off * tw[i] : 0;
        }
      }
      // ease between sections over about 70 m
      const H = 18;
      for (let i = 0; i < n; i++) {
        let a = 0;
        let b = 0;
        let c = 0;
        let k = 0;
        for (let j = Math.max(0, i - H); j <= Math.min(n - 1, i + H); j++) {
          a += tw[j];
          b += ti[j];
          c += tc[j];
          k++;
        }
        this.w[i] = Math.max(this.w[i] * 0.98, a / k);
        this.isl[i] = b / k < 1.2 ? 0 : b / k;
        this.islC[i] = c / k;
      }
    }

    // features, trail by trail: every trail (both sides of a split too) gets a jump or a rail every 60-100 m in a race
    // (45-75 m in a showoff): never much more than about 4 seconds of riding without something to hit. A rail counts
    // until its end. Nothing is placed where it would cross a ridge. Boost pads and item gems come on top.
    const show = event === 'showoff';
    const gapMin = show ? 40 : 55;
    const gapMax = show ? 68 : 82;
    /** does [x0, x1] stay inside one trail all the way from s0 to s1? */
    const fits = (x0: number, x1: number, s0: number, s1: number): boolean => {
      for (let s = s0; s <= s1 + 0.01; s += 6) {
        if (!this.lanes(s).some(([lo, hi]) => x0 >= lo + 0.5 && x1 <= hi - 0.5)) return false;
      }
      return true;
    };
    /** the part of the trail around x that stays open all the way from s0 to s1 (null if x leaves every trail) */
    const span = (x: number, s0: number, s1: number): [number, number] | null => {
      let lo = -1e9;
      let hi = 1e9;
      for (let s = s0; s <= s1 + 0.01; s += 4) {
        const l = this.lanes(s).find(([a, b]) => x >= a && x <= b);
        if (!l) return null;
        lo = Math.max(lo, l[0]);
        hi = Math.min(hi, l[1]);
      }
      return hi > lo ? [lo, hi] : null;
    };
    /** one jump or rail in the trail [lo, hi] at s; returns where it ends, or -1 if nothing fits */
    const place = (s: number, lo: number, hi: number): number => {
      const kinds = R() < (show ? 0.42 : 0.4) ? ['rail', 'kicker', 'big'] : R() < (show ? 0.5 : 0.3) ? ['big', 'kicker', 'rail'] : ['kicker', 'rail', 'big'];
      for (const kind of kinds) {
        if (kind === 'kicker') {
          const h = 1.6 + R() * 1.6;
          const len = 8 + h * 2.5;
          const wid = Math.min(hi - lo - 2, 6 + R() * 8);
          if (wid < 4) continue;
          const cx = lo + 1 + wid / 2 + R() * Math.max(0, hi - lo - wid - 2);
          if (!fits(cx - wid / 2, cx + wid / 2, s, s + len)) continue;
          this.ramps.push({ s0: s, len, h, x0: cx - wid / 2, x1: cx + wid / 2, big: false });
          // a second kicker beside it when there is room
          const cx2 = cx - lo > hi - cx ? cx - wid / 2 - 7 : cx + wid / 2 + 7;
          if (R() < 0.45 && fits(cx2 - 3, cx2 + 3, s + 6, s + 6 + len)) this.ramps.push({ s0: s + 6, len, h: h * 0.9, x0: cx2 - 3, x1: cx2 + 3, big: false });
          return s + len;
        }
        if (kind === 'big') {
          const h = 4 + R() * 2.5;
          const len = 16 + h * 2.4;
          const sp = span((lo + hi) / 2, s, s + len);
          if (!sp || sp[1] - sp[0] < 10) continue;
          this.ramps.push({ s0: s, len, h, x0: sp[0] + 0.5, x1: sp[1] - 0.5, big: true });
          return s + len;
        }
        // a rail (sometimes a pair)
        const len = 45 + R() * 45;
        const mid = (lo + hi) / 2;
        const half = (hi - lo) / 2 - 3;
        if (half < 2) continue;
        const cx = mid + (R() * 2 - 1) * half * 0.6;
        const drift = Math.max(lo + 2 - cx, Math.min(hi - 2 - cx, (R() * 2 - 1) * 4));
        if (!fits(Math.min(cx, cx + drift) - 1, Math.max(cx, cx + drift) + 1, s, s + len)) continue;
        this.rails.push({ s0: s, s1: s + len, x0: cx, x1: cx + drift, h: 0.9 + R() * 0.5 });
        const side = cx > mid ? -6 : 6;
        if (R() < 0.5 && fits(Math.min(cx, cx + drift) + side - 1, Math.max(cx, cx + drift) + side + 1, s + 4, s + len - 6)) this.rails.push({ s0: s + 4, s1: s + len - 6, x0: cx + side, x1: cx + drift + side, h: 0.9 + R() * 0.4 });
        return s + len;
      }
      // nothing else fits (a narrow or shifting trail): a small kicker right in the middle
      const h = 1.4 + R() * 0.8;
      for (const mid of [(lo + hi) / 2, lo + 2.5, hi - 2.5]) {
        if (hi - lo >= 5 && fits(mid - 1.8, mid + 1.8, s, s + 10)) {
          this.ramps.push({ s0: s, len: 10, h, x0: mid - 1.8, x1: mid + 1.8, big: false });
          return s + 10;
        }
      }
      return -1;
    };
    // Megaramp Mayhem: every so often a jump the size of a building, with sky rails where a high flyer comes down
    const mega = course.layout === 'mega';
    let lastMega = -999;
    /** where a rider launched off a mega ramp comes back down through height hR above the snow (Air SKY_AIR) */
    const comeDown = (s0: number, len: number, h: number, x: number, v: number, hR: number): number => {
      const airK = 0.55 + SKY_AIR * 0.04;
      const g = 15 * (1.12 - SKY_AIR * 0.02);
      const lip = s0 + len;
      const grade = this.gradeAt(lip);
      let vy = Math.min(v * 0.75, ((1.7 * h) / len - grade) * v) * airK;
      let y = this.baseY(lip, x) + h;
      let s = lip;
      const dt = 1 / 30;
      for (let k = 0; k < 400; k++) {
        vy -= g * dt;
        y += vy * dt;
        s += v * dt;
        v -= v * 0.02 * dt;
        if (vy < 0 && y - this.baseY(s, x) <= hR) return s;
      }
      return s;
    };
    const placeMega = (s: number, lo: number, hi: number): number => {
      if (hi - lo < 13 || s - lastMega < 230) return -1;
      const h = 9 + R() * 3;
      const len = h * 2.2;
      const sp = span((lo + hi) / 2, s, s + len);
      if (!sp || sp[1] - sp[0] < 13) return -1;
      [lo, hi] = sp;
      const cx = (lo + hi) / 2;
      const hR = 5 + R() * 1.5;
      // a slower rider comes down sooner, a faster one later: the rail runs from one to past the other
      const sA = comeDown(s, len, h, cx, 24, hR) - 6;
      const sB = comeDown(s, len, h, cx, 36, hR) + 30;
      const pair = hi - lo > 22;
      const xs = pair ? [cx - 5, cx + 5] : [cx];
      if (!xs.every((x) => fits(x - 1.5, x + 1.5, sA, sB))) return -1;
      this.ramps.push({ s0: s, len, h, x0: lo + 0.5, x1: hi - 0.5, big: true });
      for (const x of xs) this.rails.push({ s0: sA, s1: sB, x0: x, x1: x, h: hR, sky: true });
      lastMega = s;
      return sB;
    };

    // when each trail is due its next thing (two trails: index 0 left, 1 right; one trail: both share it)
    const due = [100, 100];
    let lastBoxes = 0;
    let lastPad = 0;
    for (let s = 90; s < course.length - 140; s += 4) {
      const ls = this.lanes(s);
      if (items && s - lastBoxes > 230) {
        const xs: number[] = [];
        for (const [lo, hi] of ls) for (const f of ls.length === 1 ? [0.2, 0.4, 0.6, 0.8] : [0.33, 0.67]) xs.push(lo + (hi - lo) * f);
        this.boxes.push({ s, xs });
        lastBoxes = s;
      }
      if (ls.length === 1) {
        if (s >= Math.min(due[0], due[1])) {
          let end = mega ? placeMega(s, ls[0][0], ls[0][1]) : -1;
          if (end < 0) end = place(s, ls[0][0], ls[0][1]);
          if (end > 0) due[0] = due[1] = end + gapMin + R() * (gapMax - gapMin);
        }
      } else {
        for (let li = 0; li < 2; li++) {
          if (s < due[li]) continue;
          let end = mega ? placeMega(s, ls[li][0], ls[li][1]) : -1;
          if (end < 0) end = place(s, ls[li][0], ls[li][1]);
          if (end > 0) due[li] = end + gapMin + R() * (gapMax - gapMin);
        }
      }
      // boost pads now and then, in any trail
      if (s - lastPad > 140 && R() < 0.04) {
        const [lo, hi] = ls[Math.floor(R() * ls.length)];
        this.pads.push({ s, x: lo + 3 + R() * Math.max(0, hi - lo - 6) });
        lastPad = s;
      }
    }
    // a last sweep: anywhere a trail would still go more than ~4 s without a jump or rail, drop a kicker into it
    {
      const side = (s: number, x: number) => {
        const { c, I } = this.ridge(s);
        return I < 1.5 ? 0 : x < c ? -1 : 1;
      };
      for (let s = 100; s < course.length - 260; s += 5) {
        const ls = this.lanes(s);
        for (const [lo, hi] of ls) {
          const me = ls.length === 1 ? 0 : side(s, (lo + hi) / 2);
          const mine = (fs: number, x: number) => {
            const o = side(fs, x);
            return me === 0 || o === 0 || o === me;
          };
          let next = Infinity;
          for (const r of this.ramps) if (r.s0 + r.len >= s && r.s0 - s < next && mine(r.s0, (r.x0 + r.x1) / 2)) next = Math.max(0, r.s0 - s);
          for (const r of this.rails) if (r.s1 >= s && r.s0 - s < next && mine(Math.max(s, r.s0), this.railX(r, Math.max(s, r.s0)))) next = Math.max(0, r.s0 - s);
          if (next <= 115) continue;
          for (let k = 60; k <= 110; k += 5) {
            const at = s + k;
            const l2 = this.lanes(at).find(([a, b]) => mine(at, (a + b) / 2) && side(at, (a + b) / 2) === (me || side(at, (a + b) / 2)));
            if (!l2) continue;
            const mid = (l2[0] + l2[1]) / 2;
            if (l2[1] - l2[0] >= 5 && fits(mid - 1.8, mid + 1.8, at, at + 10)) {
              this.ramps.push({ s0: at, len: 10, h: 1.4 + R() * 0.8, x0: mid - 1.8, x1: mid + 1.8, big: false });
              break;
            }
          }
        }
      }
    }
    // a run of boost pads to the finish
    this.pads.push({ s: course.length - 90, x: -4 }, { s: course.length - 90, x: 4 });
    this.skyRails = this.rails.filter((r) => r.sky);
    this.ramps.sort((a, b) => a.s0 - b.s0);
    this.rampIdx = new Int16Array(Math.ceil(n * DS / 20) + 2).fill(-1);
    // per 20 m bucket, the first ramp that might cover it
    this.ramps.forEach((rp, i) => {
      const b0 = Math.floor(rp.s0 / 20);
      const b1 = Math.floor((rp.s0 + rp.len) / 20);
      for (let b = b0; b <= b1; b++) if (this.rampIdx[b] === -1) this.rampIdx[b] = i;
    });
  }

  /** index and fraction for s */
  private at(s: number): [number, number] {
    const f = Math.max(0, Math.min(this.n - 1.001, s / DS));
    const i = Math.floor(f);
    return [i, f - i];
  }
  wAt(s: number): number {
    const [i, f] = this.at(s);
    return this.w[i] + (this.w[i + 1] - this.w[i]) * f;
  }
  yawAt(s: number): number {
    const [i, f] = this.at(s);
    return this.yaw[i] + (this.yaw[i + 1] - this.yaw[i]) * f;
  }
  gradeAt(s: number): number {
    const [i, f] = this.at(s);
    return this.grade[i] + (this.grade[i + 1] - this.grade[i]) * f;
  }
  centerY(s: number): number {
    const [i, f] = this.at(s);
    return this.py[i] + (this.py[i + 1] - this.py[i]) * f;
  }
  /** the snow without ramps: the centreline, banked, with berms up the sides and a ridge where the course splits */
  baseY(s: number, x: number): number {
    const [i, f] = this.at(s);
    const cy = this.py[i] + (this.py[i + 1] - this.py[i]) * f;
    const w = this.w[i] + (this.w[i + 1] - this.w[i]) * f;
    const bank = this.bank[i] + (this.bank[i + 1] - this.bank[i]) * f;
    const ax = Math.abs(x);
    let y = cy + bank * x;
    const e = ax - (w - 3);
    if (e > 0) y += e < 6 ? e * e * 0.16 : 5.76 + (e - 6) * 0.3;
    const I = this.isl[i] + (this.isl[i + 1] - this.isl[i]) * f;
    if (I > 0) {
      const d = Math.abs(x - (this.islC[i] + (this.islC[i + 1] - this.islC[i]) * f));
      if (d < I) {
        const t = 1 - d / I;
        y += Math.min(1, I / 5) * 9 * t * t * (3 - 2 * t);
      }
    }
    return y;
  }
  /** the ridge between two trails at s: its centre and half-width (I = 0: no split here) */
  ridge(s: number): { c: number; I: number } {
    const [i, f] = this.at(s);
    return { c: this.islC[i] + (this.islC[i + 1] - this.islC[i]) * f, I: this.isl[i] + (this.isl[i + 1] - this.isl[i]) * f };
  }
  /** the rideable stretches across the course at s: one, or two either side of a ridge */
  lanes(s: number): [number, number][] {
    const w = this.wAt(s) - 1.5;
    const { c, I } = this.ridge(s);
    if (I < 1.5) return [[-w, w]];
    return [
      [-w, c - I * 0.8],
      [c + I * 0.8, w],
    ];
  }
  rampH(s: number, x: number): number {
    const b = Math.floor(s / 20);
    let i = this.rampIdx[Math.max(0, Math.min(this.rampIdx.length - 1, b))];
    if (i < 0) return 0;
    let h = 0;
    for (; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      if (r.s0 > s) break;
      const t = (s - r.s0) / r.len;
      if (t < 0 || t > 1 || x < r.x0 || x > r.x1) continue;
      const v = r.h * Math.pow(t, 1.7);
      if (v > h) h = v;
    }
    return h;
  }
  groundY(s: number, x: number): number {
    return this.baseY(s, x) + this.rampH(s, x);
  }
  /** world position of (s, x) at height y */
  world(s: number, x: number, y: number, out: { x: number; y: number; z: number }): void {
    const [i, f] = this.at(s);
    const cx = this.px[i] + (this.px[i + 1] - this.px[i]) * f;
    const cz = this.pz[i] + (this.pz[i + 1] - this.pz[i]) * f;
    const yaw = this.yaw[i] + (this.yaw[i + 1] - this.yaw[i]) * f;
    // right = (-cos yaw, 0, sin yaw)
    out.x = cx - Math.cos(yaw) * x;
    out.y = y;
    out.z = cz + Math.sin(yaw) * x;
  }
  /** a rail rises from the snow over its first 7 m, so you can ride straight onto it. A sky rail starts high and
   * comes down to the snow over its last 18 m. */
  railH(r: Rail, s: number): number {
    if (r.sky) {
      const e = Math.max(0, Math.min(1, (r.s1 - s) / 18));
      return 0.6 + (r.h - 0.6) * e * e * (3 - 2 * e);
    }
    const k = Math.max(0, Math.min(1, (s - r.s0) / 7));
    return 0.12 + (r.h - 0.12) * k;
  }
  railY(r: Rail, s: number): number {
    const x = this.railX(r, s);
    return this.baseY(s, x) + this.railH(r, s);
  }
  /** the heading (radians off straight downhill) of a rail's line */
  railHead(r: Rail, _s?: number): number {
    return Math.atan2(r.x1 - r.x0, r.s1 - r.s0);
  }
  railX(r: Rail, s: number): number {
    return r.x0 + ((s - r.s0) / (r.s1 - r.s0)) * (r.x1 - r.x0);
  }
}
