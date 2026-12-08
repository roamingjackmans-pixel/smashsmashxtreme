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
}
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
  w: Float32Array;
  bank: Float32Array;
  ramps: Ramp[] = [];
  rails: Rail[] = [];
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

    // features
    const show = event === 'showoff';
    let s = 90;
    let lastBoxes = 0;
    while (s < course.length - 140) {
      const w = this.wAt(s);
      const r = R();
      if (items && s - lastBoxes > 230) {
        this.boxes.push({ s, xs: [-0.55, -0.18, 0.18, 0.55].map((f) => f * w) });
        lastBoxes = s;
        s += 30;
        continue;
      }
      if (r < (show ? 0.36 : 0.3)) {
        // a kicker somewhere across the course
        const wid = 6 + R() * 8;
        const cx = (R() * 2 - 1) * (w - wid / 2 - 1);
        const h = 1.6 + R() * 1.6;
        this.ramps.push({ s0: s, len: 8 + h * 2.5, h, x0: cx - wid / 2, x1: cx + wid / 2, big: false });
        // a second one beside it sometimes
        if (R() < 0.45) {
          const cx2 = cx > 0 ? cx - wid - 4 - R() * 4 : cx + wid + 4 + R() * 4;
          if (Math.abs(cx2) < w - 4) this.ramps.push({ s0: s + 6, len: 8 + h * 2.5, h: h * 0.9, x0: cx2 - 3, x1: cx2 + 3, big: false });
        }
        s += 45 + R() * 30;
      } else if (r < (show ? 0.6 : 0.46)) {
        // the big one: full width
        const h = 4 + R() * 2.5;
        this.ramps.push({ s0: s, len: 16 + h * 2.4, h, x0: -w + 0.5, x1: w - 0.5, big: true });
        s += 110 + R() * 40;
      } else if (r < (show ? 0.82 : 0.66)) {
        // rails
        const len = 60 + R() * 50;
        const cx = (R() * 2 - 1) * (w * 0.45);
        const drift = (R() * 2 - 1) * 4;
        this.rails.push({ s0: s, s1: s + len, x0: cx, x1: cx + drift, h: 0.9 + R() * 0.5 });
        const side = cx > 0 ? -6 : 6;
        if (R() < 0.5) this.rails.push({ s0: s + 4, s1: s + len - 6, x0: cx + side, x1: cx + drift + side, h: 0.9 + R() * 0.4 });
        s += len + 25 + R() * 20;
      } else if (r < 0.8) {
        this.pads.push({ s, x: (R() * 2 - 1) * w * 0.6 });
        if (R() < 0.5) this.pads.push({ s: s + 12, x: (R() * 2 - 1) * w * 0.6 });
        s += 35 + R() * 20;
      } else {
        // open snow: nothing in the way (no rocks or mounds on the course)
        s += 30 + R() * 25;
      }
    }
    // a run of boost pads to the finish
    this.pads.push({ s: course.length - 90, x: -4 }, { s: course.length - 90, x: 4 });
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
  /** the snow without ramps: the centreline, banked, with berms up the sides */
  baseY(s: number, x: number): number {
    const [i, f] = this.at(s);
    const cy = this.py[i] + (this.py[i + 1] - this.py[i]) * f;
    const w = this.w[i] + (this.w[i + 1] - this.w[i]) * f;
    const bank = this.bank[i] + (this.bank[i + 1] - this.bank[i]) * f;
    const ax = Math.abs(x);
    let y = cy + bank * x;
    const e = ax - (w - 3);
    if (e > 0) y += e < 6 ? e * e * 0.16 : 5.76 + (e - 6) * 0.3;
    return y;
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
  /** a rail rises from the snow over its first 7 m, so you can ride straight onto it */
  railH(r: Rail, s: number): number {
    const k = Math.max(0, Math.min(1, (s - r.s0) / 7));
    return 0.12 + (r.h - 0.12) * k;
  }
  railY(r: Rail, s: number): number {
    const x = this.railX(r, s);
    return this.baseY(s, x) + this.railH(r, s);
  }
  railX(r: Rail, s: number): number {
    return r.x0 + ((s - r.s0) / (r.s1 - r.s0)) * (r.x1 - r.x0);
  }
}
