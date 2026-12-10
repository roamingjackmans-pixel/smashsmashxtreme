// Scenery for the themed courses (Neon Metroplex, Sunscorch Dunes, Drive-Thru Drop, Sakura Starfall): what stands
// beside the course, on the ridges between trails, arches over it, and fills the horizon. Everything is built from
// simple rounded shapes, baked into vertex-coloured geometry and instanced or merged per 400 m section so the
// courses stay quick to draw. All names, signs and mascots here are made up for this game.
import { terrainY } from './terrain';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Theme } from '../data/courses';
import { rng, type Track } from '../game/track';

const C = new THREE.Color();
const tmp = { x: 0, y: 0, z: 0 };

export interface SceneryCtx {
  T: Track;
  theme: Theme;
  R: () => number;
  group: THREE.Group;
  animated: ((t: number) => void)[];
  /** one instanced mesh per 400 m section */
  instanced: (geo: THREE.BufferGeometry, material: THREE.Material, items: { s: number; m: THREE.Matrix4 }[], receive?: boolean) => void;
  /** put an object into the section at s (drawn only when the rider is near) */
  addAt: (s: number, o: THREE.Object3D) => void;
  /** the far ring: centre, height and how far out the course reaches, and a test that a spot is clear of it */
  far: { cx: number; cz: number; cy: number; reach: number; clear: (x: number, z: number, rad: number) => boolean };
}

// ------------------------------------------------------------------ building blocks

/** a shape, coloured and moved into place, ready to merge (non-indexed, position + normal + color only) */
function part(g: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry {
  let p = g.index ? g.toNonIndexed() : g.clone();
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  p.applyMatrix4(m);
  for (const k of Object.keys(p.attributes)) if (k !== 'position' && k !== 'normal') p.deleteAttribute(k);
  if (!p.attributes.normal) p.computeVertexNormals();
  C.set(color);
  const n = p.attributes.position.count;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    cols[i * 3] = C.r;
    cols[i * 3 + 1] = C.g;
    cols[i * 3 + 2] = C.b;
  }
  p.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  p = p.index ? p.toNonIndexed() : p;
  return p;
}
const bake = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(parts)!;
const ball = (d = 2) => new THREE.IcosahedronGeometry(1, d);
const rb = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const cyl = (r0: number, r1: number, h: number, seg = 12) => new THREE.CylinderGeometry(r0, r1, h, seg);
const cap = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 4, 10);
const lambert = () => new THREE.MeshLambertMaterial({ vertexColors: true });
const toon = () => new THREE.MeshToonMaterial({ vertexColors: true });

/** a matrix standing a prop at (s, x) on the snow, turned to face the course (plus a spin) and scaled */
function standAt(T: Track, s: number, x: number, sink: number, yaw: number, sc: number | THREE.Vector3): THREE.Matrix4 {
  T.world(s, x, terrainY(T, s, x) - sink, tmp);
  const v = typeof sc === 'number' ? new THREE.Vector3(sc, sc, sc) : sc;
  return new THREE.Matrix4().compose(new THREE.Vector3(tmp.x, tmp.y, tmp.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, T.yawAt(s) + yaw, 0)), v);
}

/** spots beside the course: every `step` m on each side (some skipped), `off` metres out past the fence */
function alongside(ctx: SceneryCtx, step: number, keep: number, off: [number, number], fn: (s: number, x: number, side: number) => void): void {
  const { T, R } = ctx;
  for (let s = -30; s < T.length + 100; s += step) {
    for (const side of [-1, 1]) {
      if (R() > keep) continue;
      const ss = s + R() * step * 0.6;
      const o = off[0] + R() * (off[1] - off[0]);
      fn(ss, side * (T.wAt(ss) + o), side);
    }
  }
}
/** spots on the ridges between two trails */
function onRidges(ctx: SceneryCtx, step: number, keep: number, fn: (s: number, x: number) => void): void {
  const { T, R } = ctx;
  for (let s = 0; s < T.length; s += step) {
    const { c, I } = T.ridge(s);
    if (I < 4 || R() > keep) continue;
    fn(s, c + (R() - 0.5) * I * 0.8);
  }
}
/** spots on a big ring around the whole course, kept clear of it */
function ring(ctx: SceneryCtx, n: number, d0: number, d1: number, rad: number, fn: (x: number, z: number, a: number) => void): void {
  const { far, R } = ctx;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R() * (Math.PI / n);
    let d = far.reach + d0 + R() * (d1 - d0);
    for (let k = 0; k < 20 && !far.clear(far.cx + Math.sin(a) * d, far.cz + Math.cos(a) * d, rad); k++) d += 120;
    fn(far.cx + Math.sin(a) * d, far.cz + Math.cos(a) * d, a);
  }
}
/** an arch over the course at s (shrine gate, burger arch...), built by `make(w)` around the origin */
function archOver(ctx: SceneryCtx, s: number, make: (w: number) => THREE.BufferGeometry, material: THREE.Material): void {
  const { T } = ctx;
  const w = T.wAt(s) + 2.2;
  const g = make(w);
  const m = new THREE.Mesh(g, material);
  T.world(s, 0, T.centerY(s), tmp);
  m.position.set(tmp.x, tmp.y, tmp.z);
  m.rotation.y = T.yawAt(s);
  m.castShadow = false;
  ctx.addAt(s, m);
}
/** banners / signs: a texture atlas of text, one row each */
function signAtlas(names: string[], colors: [string, string][], font = 'italic 900 58px "Arial Black", Impact, sans-serif'): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128 * names.length;
  const g = cv.getContext('2d')!;
  names.forEach((n, i) => {
    const [bg, fg] = colors[i % colors.length];
    g.fillStyle = bg;
    g.fillRect(0, i * 128, 512, 128);
    g.strokeStyle = fg;
    g.lineWidth = 8;
    g.strokeRect(8, i * 128 + 8, 496, 112);
    g.fillStyle = fg;
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = 58;
    while (size > 20) {
      g.font = font.replace('58px', size + 'px');
      if (g.measureText(n).width < 470) break;
      size -= 4;
    }
    g.fillText(n, 256, i * 128 + 66);
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** a quad showing row `row` of an atlas of `rows` rows, w x h, standing at origin facing +z */
function signQuad(w: number, h: number, row: number, rows: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (row + 1 - uv.getY(i)) / rows);
  return g;
}

// ------------------------------------------------------------------ props

function cherryTree(): THREE.BufferGeometry {
  const parts = [part(cyl(0.22, 0.35, 3.2, 8), 0x6b3f3a, 0, 1.6, 0, 0, 0, 0.12)];
  const pinks = [0xffb3d1, 0xff9cc4, 0xffd2e4, 0xffc0da];
  const blobs: [number, number, number, number][] = [
    [0, 4.0, 0, 1.9],
    [1.3, 3.5, 0.4, 1.3],
    [-1.2, 3.6, -0.3, 1.4],
    [0.3, 3.4, -1.2, 1.2],
    [-0.4, 3.3, 1.2, 1.2],
  ];
  blobs.forEach(([x, y, z, r], i) => parts.push(part(ball(1), pinks[i % pinks.length], x, y, z, 0, 0, 0, r, r * 0.85, r)));
  return bake(parts);
}
function lanternPost(): THREE.BufferGeometry {
  return bake([part(cyl(0.08, 0.1, 3.4, 6), 0x3a2a2a, 0, 1.7, 0), part(cyl(0.5, 0.5, 0.12, 8), 0x2a1f1f, 0, 3.45, 0), part(cyl(0.05, 0.05, 0.2, 6), 0x2a1f1f, 0, 2.55, 0)]);
}
function lanternBody(): THREE.BufferGeometry {
  return bake([part(cap(0.36, 0.42), 0xff4b3a, 0, 2.05, 0)]);
}
function toriiGate(w: number): THREE.BufferGeometry {
  const red = 0xe23b2e;
  const ink = 0x1e1a22;
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    parts.push(part(cyl(0.55, 0.62, 13, 12), red, side * w, 6.5, 0));
    parts.push(part(cyl(0.8, 0.8, 1.0, 12), ink, side * w, 0.5, 0));
  }
  parts.push(part(rb(2 * w + 5, 1.1, 1.4, 0.3), ink, 0, 13.4, 0));
  parts.push(part(rb(2 * w + 4, 1.1, 1.2, 0.3), red, 0, 12.5, 0));
  parts.push(part(rb(2 * w + 1.5, 0.8, 0.8, 0.2), red, 0, 10.2, 0));
  parts.push(part(rb(1.2, 2.2, 0.5, 0.15), ink, 0, 11.3, 0.1));
  return bake(parts);
}
/** an original giant robot: chunky, rounded, white and blue with a yellow crest */
function mecha(): THREE.BufferGeometry {
  const W = 0xf2f4fb;
  const B = 0x2d5be3;
  const Rd = 0xe8334a;
  const Y = 0xffd21f;
  const D = 0x3a3f55;
  const p: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    p.push(part(rb(0.9, 2.4, 1.1, 0.3), W, s * 0.7, 1.2, 0));
    p.push(part(rb(1.1, 0.6, 1.6, 0.25), B, s * 0.7, 0.3, 0.2));
    p.push(part(rb(0.8, 2.0, 0.9, 0.3), D, s * 0.7, 3.2, 0));
    p.push(part(rb(1.3, 1.1, 1.3, 0.4), B, s * 1.75, 6.2, 0));
    p.push(part(rb(0.7, 2.2, 0.7, 0.25), W, s * 1.85, 4.6, 0));
    p.push(part(rb(0.8, 0.7, 0.8, 0.25), D, s * 1.85, 3.3, 0));
  }
  p.push(part(rb(1.9, 1.2, 1.3, 0.35), Rd, 0, 4.6, 0));
  p.push(part(rb(2.6, 1.9, 1.6, 0.45), W, 0, 5.9, 0));
  p.push(part(rb(1.4, 0.8, 0.4, 0.2), B, 0, 6.0, 0.75));
  p.push(part(rb(1.0, 1.0, 1.0, 0.35), W, 0, 7.3, 0));
  p.push(part(rb(0.7, 0.25, 0.2, 0.1), 0x5cf2ff, 0, 7.4, 0.5));
  p.push(part(new THREE.ConeGeometry(0.18, 1.4, 4), Y, -0.45, 8.1, 0.35, 0, 0, 0.9));
  p.push(part(new THREE.ConeGeometry(0.18, 1.4, 4), Y, 0.45, 8.1, 0.35, 0, 0, -0.9));
  return bake(p);
}
/** an original lucky cat: round, white, one paw up (the paw is a separate piece so it can wave) */
function luckyCat(): { body: THREE.BufferGeometry; paw: THREE.BufferGeometry } {
  const W = 0xfffaf2;
  const p: THREE.BufferGeometry[] = [];
  p.push(part(ball(2), W, 0, 1.2, 0, 0, 0, 0, 1.2, 1.25, 1.05));
  p.push(part(ball(2), W, 0, 2.75, 0, 0, 0, 0, 1.0, 0.9, 0.9));
  for (const s of [-1, 1]) {
    p.push(part(new THREE.ConeGeometry(0.32, 0.55, 8), W, s * 0.55, 3.55, 0, 0, 0, -s * 0.3));
    p.push(part(new THREE.ConeGeometry(0.18, 0.3, 8), 0xff9cc0, s * 0.55, 3.52, 0.08, 0, 0, -s * 0.3));
    p.push(part(ball(1), 0x222222, s * 0.33, 2.85, 0.8, 0, 0, 0, 0.1, 0.16, 0.06));
  }
  p.push(part(ball(1), 0xff8aa8, 0, 2.62, 0.86, 0, 0, 0, 0.09, 0.07, 0.05));
  p.push(part(cyl(0.7, 0.7, 0.18, 16), 0xe8334a, 0, 2.05, 0.1, 0.25));
  p.push(part(ball(1), 0xffd21f, 0, 1.8, 0.85, 0, 0, 0, 0.22, 0.22, 0.12));
  p.push(part(rb(1.4, 0.9, 0.12, 0.08), 0xffd21f, -0.45, 1.25, 1.05, 0, 0, -0.2));
  const paw = bake([part(cap(0.3, 0.8), W, 0, 0.55, 0), part(ball(1), 0xff9cc0, 0, 1.0, 0.22, 0, 0, 0, 0.14, 0.14, 0.06)]);
  return { body: bake(p), paw };
}

function saguaro(R: () => number): THREE.BufferGeometry {
  const G = 0x3f8a4a;
  const h = 4 + R() * 3;
  const p = [part(cap(0.45, h), G, 0, h / 2 + 0.3, 0)];
  const arms = 1 + Math.floor(R() * 2.2);
  for (let i = 0; i < arms; i++) {
    const s = i % 2 ? 1 : -1;
    const ay = 1.6 + R() * (h - 2.6);
    const up = 1 + R() * 1.6;
    p.push(part(cap(0.3, 0.9), G, s * 0.8, ay, 0, 0, 0, Math.PI / 2));
    p.push(part(cap(0.3, up), G, s * 1.3, ay + up / 2 + 0.1, 0));
  }
  p.push(part(ball(1), 0xffe14d, 0, h + 0.75, 0, 0, 0, 0, 0.25, 0.18, 0.25));
  return bake(p);
}
function barrelCactus(): THREE.BufferGeometry {
  return bake([part(ball(2), 0x4f9a4a, 0, 0.55, 0, 0, 0, 0, 0.75, 0.65, 0.75), part(ball(1), 0xff5f9e, 0, 1.15, 0, 0, 0, 0, 0.25, 0.15, 0.25)]);
}
function tumbleweed(): THREE.BufferGeometry {
  return bake([part(new THREE.IcosahedronGeometry(1, 1), 0xa8834e, 0, 0.8, 0, 0, 0, 0, 0.8, 0.75, 0.8), part(new THREE.IcosahedronGeometry(1, 0), 0x8a6a3a, 0, 0.8, 0, 0.6, 0.5, 0, 0.95, 0.9, 0.95)]);
}
/** a mesa: a fat cylinder with a flat top and banded cliffs */
function mesa(seed: number): THREE.BufferGeometry {
  const R = rng(seed);
  const g = new THREE.CylinderGeometry(0.85, 1, 1, 26, 8);
  const p = g.attributes.position;
  const ph = [R() * 6, R() * 6];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 + Math.sin(a * 5 + ph[0]) * 0.08 + Math.sin(a * 11 + ph[1] + y * 3) * 0.05;
    p.setXYZ(i, x * k, y, z * k);
  }
  g.computeVertexNormals();
  const bands = [0xc2603e, 0xd8865a, 0xb04f35, 0xe0a070, 0xa8462f];
  const cols: number[] = [];
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (n.getY(i) > 0.8) C.set(0xd9a46a);
    else C.set(bands[Math.floor((y + 0.5) * 9) % bands.length]);
    cols.push(C.r, C.g, C.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return g.toNonIndexed();
}
function pyramid(): THREE.BufferGeometry {
  return bake([part(new THREE.ConeGeometry(1, 1, 4), 0xe6bb7a, 0, 0.5, 0, 0, Math.PI / 4)]);
}

/** an original burger, fries, soda, donut, pizza slice, hot dog, ice cream, taco */
function foods(): THREE.BufferGeometry[] {
  const burger = bake([
    part(ball(2), 0xd98b3a, 0, 1.55, 0, 0, 0, 0, 1.5, 0.75, 1.5),
    part(cyl(1.45, 1.45, 0.3, 20), 0xd98b3a, 0, 0.35, 0),
    part(cyl(1.55, 1.55, 0.35, 20), 0x5a2e1a, 0, 0.75, 0),
    part(rb(2.6, 0.12, 2.6, 0.05), 0xffc414, 0, 0.98, 0, 0, Math.PI / 4),
    part(cyl(1.65, 1.6, 0.14, 14), 0x5bc23a, 0, 1.08, 0),
    part(cyl(1.4, 1.4, 0.1, 18), 0xe8382b, 0, 1.18, 0),
    ...[0, 1, 2, 3, 4].map((i) => part(ball(0), 0xfff4d6, Math.cos(i * 1.3) * 0.8, 2.25, Math.sin(i * 1.3) * 0.8, 0, i, 0, 0.12, 0.06, 0.18)),
  ]);
  const fryParts = [part(rb(1.4, 1.6, 0.9, 0.12), 0xe8222b, 0, 0.8, 0), part(rb(0.6, 0.5, 0.05, 0.1), 0xffc414, 0, 0.9, 0.46)];
  for (let i = 0; i < 9; i++) fryParts.push(part(rb(0.16, 1.4, 0.16, 0.04), 0xffd96b, -0.5 + (i % 5) * 0.25, 1.7 + (i % 3) * 0.12, -0.2 + Math.floor(i / 5) * 0.35, (i % 3) * 0.08 - 0.08, 0, (i % 4) * 0.07 - 0.1));
  const fries = bake(fryParts);
  const soda = bake([
    part(cyl(0.75, 0.55, 2.4, 18), 0xffffff, 0, 1.2, 0),
    part(cyl(0.77, 0.77, 0.5, 18), 0xe8222b, 0, 1.4, 0),
    part(cyl(0.8, 0.8, 0.14, 18), 0xf2f2f2, 0, 2.46, 0),
    part(cyl(0.06, 0.06, 1.3, 6), 0xff4fa0, 0.2, 3.0, 0, 0, 0, -0.2),
  ]);
  const donut = bake([
    part(new THREE.TorusGeometry(0.9, 0.45, 12, 24), 0xd79a55, 0, 1.4, 0),
    part(new THREE.TorusGeometry(0.9, 0.42, 10, 24), 0xff8fc6, 0, 1.4, 0.12, 0, 0, 0, 1.02, 1.02, 0.7),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => part(rb(0.2, 0.06, 0.06, 0.02), [0xffffff, 0x3ad1ff, 0xffe14d, 0x7a5cff][i % 4], Math.cos(i * 0.8) * 0.9, 1.4 + Math.sin(i * 0.8) * 0.9, 0.5, 0, 0, i)),
  ]);
  const pizza = bake([
    part(new THREE.CylinderGeometry(1.8, 1.8, 0.2, 3, 1, false, 0, Math.PI / 3), 0xffc94a, 0, 0.12, 0),
    part(cap(0.18, 1.6), 0xc77a32, 0.9, 0.2, 1.56, 0, Math.PI / 6, Math.PI / 2),
    ...[0, 1, 2].map((i) => part(cyl(0.2, 0.2, 0.08, 12), 0xc4302b, 0.35 + i * 0.25, 0.25, 0.5 + i * 0.3)),
  ]);
  const hotdog = bake([
    part(cap(0.45, 2.0), 0xe0a050, 0, 0.5, 0, 0, 0, Math.PI / 2, 1, 1, 1.2),
    part(cap(0.28, 2.4), 0xb8452e, 0, 0.85, 0, 0, 0, Math.PI / 2),
    part(rb(2.2, 0.08, 0.14, 0.04), 0xffd21f, 0, 1.13, 0),
  ]);
  const cone = bake([
    part(new THREE.ConeGeometry(0.6, 1.8, 12), 0xd99a4a, 0, 0.9, 0, Math.PI),
    part(ball(2), 0xfff1d6, 0, 2.0, 0, 0, 0, 0, 0.75, 0.6, 0.75),
    part(ball(2), 0xff9cc4, 0, 2.55, 0, 0, 0, 0, 0.55, 0.45, 0.55),
    part(ball(1), 0xe8222b, 0, 3.05, 0, 0, 0, 0, 0.15, 0.15, 0.15),
  ]);
  const taco = bake([
    part(new THREE.CylinderGeometry(1, 1, 1.6, 16, 1, true, 0, Math.PI), 0xf2c14e, 0, 1.0, 0, 0, 0, Math.PI / 2),
    part(rb(1.5, 0.3, 1.5, 0.12), 0x5bc23a, 0, 1.25, 0),
    part(rb(1.3, 0.25, 1.3, 0.1), 0x8a4a2a, 0, 1.1, 0),
  ]);
  return [burger, fries, soda, donut, pizza, hotdog, cone, taco];
}

// ------------------------------------------------------------------ the themes

export function themedScenery(ctx: SceneryCtx): void {
  const d = ctx.theme.decor;
  if (d === 'city') city(ctx);
  else if (d === 'anime') anime(ctx);
  else if (d === 'food') food(ctx);
  else if (d === 'desert') desert(ctx);
}
/** do these themes draw their own horizon (instead of snowy peaks)? */
export const OWN_HORIZON = new Set(['city', 'desert']);

// ---- Neon Metroplex
function windowTex(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#272c40';
  g.fillRect(0, 0, 128, 128);
  const R = rng(77);
  const lit = ['#ffd98a', '#fff3c4', '#8ff4ff', '#ffb0e8'];
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 4; x++) {
      const on = R() < 0.55;
      g.fillStyle = on ? lit[Math.floor(R() * lit.length)] : '#151a2a';
      g.fillRect(x * 32 + 6, y * 32 + 8, 20, 18);
    }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
/** a box building with window UVs that repeat every `tile` metres */
function building(w: number, h: number, dp: number, tile: number, tint: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, dp).toNonIndexed();
  g.translate(0, h / 2, 0);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const n = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(n.getX(i));
    const ny = Math.abs(n.getY(i));
    if (ny > 0.5) uv.setXY(i, 0.01, 0.01);
    else uv.setXY(i, (uv.getX(i) * (nx > 0.5 ? dp : w)) / tile, (uv.getY(i) * h) / tile);
  }
  C.set(tint);
  const cols = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    const roof = n.getY(i) > 0.5 ? 0.6 : 1;
    cols[i * 3] = C.r * roof;
    cols[i * 3 + 1] = C.g * roof;
    cols[i * 3 + 2] = C.b * roof;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}
function city(ctx: SceneryCtx): void {
  const { T, R, far } = ctx;
  const tex = windowTex();
  const winMat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.85, vertexColors: true, roughness: 0.7 });
  const tints = [0xb8c0e0, 0x9aa6d0, 0xd0c4e8, 0xa8d0e0, 0xe0c8c0, 0x8890b8];
  // buildings: two rows on each side, the far row taller; merged per 400 m section
  const bySeg = new Map<number, THREE.BufferGeometry[]>();
  const neon: { s: number; m: THREE.Matrix4 }[] = [];
  for (const [step, off0, off1, h0, h1] of [
    [16, 10, 18, 14, 45],
    [22, 26, 50, 30, 110],
  ] as const) {
    alongside(ctx, step, 0.92, [off0, off1], (s, x, side) => {
      const w = 9 + R() * 8;
      const dp = 9 + R() * 8;
      const h = h0 + Math.pow(R(), 1.5) * (h1 - h0);
      const g = building(w, h, dp, 4, tints[Math.floor(R() * tints.length)]);
      g.applyMatrix4(standAt(T, s, x + side * dp * 0.3, 3, 0, 1));
      const k = Math.floor(Math.max(0, s) / 400);
      if (!bySeg.has(k)) bySeg.set(k, []);
      bySeg.get(k)!.push(g);
      // a glowing rooftop sign on some
      if (R() < 0.35) {
        T.world(s, x, terrainY(T, s, x) - 3 + h + 1.2, tmp);
        neon.push({ s, m: new THREE.Matrix4().compose(new THREE.Vector3(tmp.x, tmp.y, tmp.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, T.yawAt(s) + Math.PI / 2, 0)), new THREE.Vector3(w * 0.7, 2.2, 0.5)) });
      }
    });
  }
  for (const [k, list] of bySeg) {
    const m = new THREE.Mesh(mergeGeometries(list)!, winMat);
    m.receiveShadow = true;
    ctx.addAt(k * 400 + 1, m);
  }
  const neonMat = new THREE.MeshBasicMaterial({ color: ctx.theme.accent });
  ctx.instanced(new THREE.BoxGeometry(1, 1, 1), neonMat, neon);
  const neonMat2 = new THREE.MeshBasicMaterial({ color: ctx.theme.accent2 });
  ctx.instanced(
    new THREE.BoxGeometry(1, 1, 1),
    neonMat2,
    neon.filter((_, i) => i % 2).map((n) => ({ s: n.s, m: n.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.2, 0)).multiply(new THREE.Matrix4().makeScale(0.6, 0.4, 1)) })),
  );
  // street lamps along the fence
  const poles: { s: number; m: THREE.Matrix4 }[] = [];
  const bulbs: { s: number; m: THREE.Matrix4 }[] = [];
  for (let s = 20; s < T.length; s += 28)
    for (const side of [-1, 1]) {
      const x = side * (T.wAt(s) + 3.4);
      poles.push({ s, m: standAt(T, s, x, 0, side > 0 ? Math.PI / 2 : -Math.PI / 2, 1) });
      T.world(s, side * (T.wAt(s) + 1.6), terrainY(T, s, x) + 7.1, tmp);
      bulbs.push({ s, m: new THREE.Matrix4().makeTranslation(tmp.x, tmp.y, tmp.z) });
    }
  const lampGeo = bake([part(cyl(0.12, 0.16, 7.4, 6), 0x2a2d3a, 0, 3.7, 0), part(cyl(0.07, 0.07, 1.9, 6), 0x2a2d3a, 0, 7.25, 0.9, Math.PI / 2)]);
  ctx.instanced(lampGeo, lambert(), poles);
  ctx.instanced(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), bulbs);
  // parked cars and little park trees on the ridges
  const cars: { s: number; m: THREE.Matrix4 }[][] = [[], [], []];
  const trees: { s: number; m: THREE.Matrix4 }[] = [];
  onRidges(ctx, 9, 0.7, (s, x) => {
    if (R() < 0.5) cars[Math.floor(R() * 3)].push({ s, m: standAt(T, s, x, 0.1, R() * 6.28, 1) });
    else trees.push({ s, m: standAt(T, s, x, 0.2, R() * 6.28, 0.8 + R() * 0.5) });
  });
  [0xffd21f, 0xe8334a, 0x2d5be3].forEach((col, i) =>
    ctx.instanced(
      bake([
        part(rb(4.2, 1.0, 1.9, 0.35), col, 0, 0.75, 0),
        part(rb(2.4, 0.8, 1.7, 0.35), i === 0 ? 0x222833 : col, -0.2, 1.5, 0),
        part(rb(2.2, 0.55, 1.75, 0.2), 0x9fd8ff, -0.2, 1.5, 0),
        ...[-1.3, 1.3].flatMap((x) => [-0.95, 0.95].map((z) => part(cyl(0.38, 0.38, 0.3, 12), 0x1a1a1a, x, 0.38, z, Math.PI / 2))),
      ]),
      lambert(),
      cars[i],
    ),
  );
  ctx.instanced(bake([part(cyl(0.12, 0.16, 1.6, 6), 0x5b3a24, 0, 0.8, 0), part(ball(1), 0x2f8a52, 0, 2.2, 0, 0, 0, 0, 1.2, 1.1, 1.2)]), lambert(), trees);
  // the skyline: a ring of towers all round the horizon
  const farMat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, fog: false });
  const towers: THREE.BufferGeometry[] = [];
  ring(ctx, 150, 450, 1300, 60, (x, z) => {
    const w = 30 + R() * 50;
    const h = 120 + Math.pow(R(), 1.3) * 380;
    const g = building(w, h, w * (0.7 + R() * 0.5), 14, tints[Math.floor(R() * tints.length)]);
    if (R() < 0.3) {
      const sp = part(new THREE.ConeGeometry(w * 0.25, h * 0.3, 6), 0x9aa6d0, 0, h + h * 0.15, 0);
      sp.deleteAttribute('normal');
      sp.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(sp.attributes.position.count * 2).fill(0.01), 2));
      const n2 = g.clone();
      n2.deleteAttribute('normal');
      towers.push(mergeGeometries([n2, sp])!.translate(x, far.cy - 260, z));
    } else {
      g.deleteAttribute('normal');
      g.rotateY(R() * 6);
      towers.push(g.translate(x, far.cy - 260, z));
    }
  });
  const sky = new THREE.Mesh(mergeGeometries(towers)!, farMat);
  sky.renderOrder = -5;
  ctx.group.add(sky);
}

// ---- Sakura Starfall
function anime(ctx: SceneryCtx): void {
  const { T, R, far } = ctx;
  const trees: { s: number; m: THREE.Matrix4 }[] = [];
  alongside(ctx, 6, 0.8, [3, 45], (s, x) => trees.push({ s, m: standAt(T, s, x, 0.2, R() * 6.28, 0.8 + R() * 0.9) }));
  onRidges(ctx, 5, 0.55, (s, x) => trees.push({ s, m: standAt(T, s, x, 0.2, R() * 6.28, 0.7 + R() * 0.6) }));
  ctx.instanced(cherryTree(), toon(), trees);
  // paper lanterns on posts along the fence
  const posts: { s: number; m: THREE.Matrix4 }[] = [];
  for (let s = 30; s < T.length; s += 24) for (const side of [-1, 1]) posts.push({ s, m: standAt(T, s, side * (T.wAt(s) + 3.2), 0, 0, 1) });
  ctx.instanced(lanternPost(), toon(), posts);
  ctx.instanced(lanternBody(), new THREE.MeshBasicMaterial({ color: 0xff6a4a }), posts);
  // kira-kira: sparkling stars hanging in the air beside the course
  const stars: { s: number; m: THREE.Matrix4 }[] = [];
  alongside(ctx, 9, 0.7, [-1, 30], (s, x) => {
    T.world(s, x, terrainY(T, s, x) + 4 + R() * 9, tmp);
    const sc = 0.5 + R() * 0.9;
    stars.push({ s, m: new THREE.Matrix4().compose(new THREE.Vector3(tmp.x, tmp.y, tmp.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R() * 6.28, 0)), new THREE.Vector3(sc, sc, sc)) });
  });
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.42 : 1;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.25, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
  starGeo.center();
  ctx.instanced(starGeo, new THREE.MeshBasicMaterial({ color: 0xfff27a }), stars.filter((_, i) => i % 2 === 0));
  ctx.instanced(starGeo, new THREE.MeshBasicMaterial({ color: 0xff8fd0 }), stars.filter((_, i) => i % 2 === 1));
  // shrine gates over the course
  const gateMat = toon();
  for (let s = 260; s < T.length - 200; s += 330 + R() * 160) {
    if (T.ridge(s).I > 0.5) continue;
    archOver(ctx, s, toriiGate, gateMat);
  }
  // on the horizon: a big snow-capped cone, giant robots, and a giant waving cat
  {
    const a = R() * 6.28;
    let d = far.reach + 1200;
    while (!far.clear(far.cx + Math.sin(a) * d, far.cz + Math.cos(a) * d, 700)) d += 150;
    const g = new THREE.ConeGeometry(1, 1, 40, 6);
    const p = g.attributes.position;
    const cols: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      C.set(y > 0.18 ? 0xffffff : 0x8a7ab8);
      if (y > 0.18 && y < 0.24 && i % 3 === 0) C.set(0x8a7ab8);
      cols.push(C.r, C.g, C.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const fuji = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    fuji.scale.set(900, 620, 900);
    fuji.position.set(far.cx + Math.sin(a) * d, far.cy - 280 + 310, far.cz + Math.cos(a) * d);
    ctx.group.add(fuji);
  }
  const mechaGeo = mecha();
  const mMat = new THREE.MeshToonMaterial({ vertexColors: true, fog: false });
  let k = 0;
  ring(ctx, 5, 350, 700, 120, (x, z, a) => {
    if (k++ === 2) return;
    const m = new THREE.Mesh(mechaGeo, mMat);
    m.scale.setScalar(16 + R() * 6);
    m.position.set(x, far.cy - 150, z);
    m.rotation.y = a + Math.PI;
    ctx.group.add(m);
  });
  {
    const cat = luckyCat();
    const g = new THREE.Group();
    g.add(new THREE.Mesh(cat.body, mMat));
    const paw = new THREE.Mesh(cat.paw, mMat);
    paw.position.set(0.95, 1.9, 0.3);
    g.add(paw);
    const a = R() * 6.28 + 3;
    let d = far.reach + 500;
    while (!far.clear(far.cx + Math.sin(a) * d, far.cz + Math.cos(a) * d, 120)) d += 100;
    g.position.set(far.cx + Math.sin(a) * d, far.cy - 160, far.cz + Math.cos(a) * d);
    g.rotation.y = a + Math.PI;
    g.scale.setScalar(45);
    ctx.group.add(g);
    ctx.animated.push((t) => (paw.rotation.z = 0.5 + Math.sin(t * 3) * 0.5));
  }
}

// ---- Drive-Thru Drop
const CHAINS: [string, string, number, number][] = [
  // name, sign colours, roof colour, wall colour
  ['MEGA MUNCH', '#e8222b/#ffc414', 0xe8222b, 0xfff0d0],
  ['CLUCK SHACK', '#ffffff/#d6262b', 0xd6262b, 0xffffff],
  ['TACO TWISTER', '#6a2bd6/#ffd21f', 0x6a2bd6, 0xffe9a8],
  ['SLICE PALACE', '#1f9a4a/#ffffff', 0x1f9a4a, 0xfff4e0],
  ['DONUT DYNASTY', '#ff6fb5/#ffffff', 0xff6fb5, 0xfff0f6],
  ['SPUD STOP', '#ffc414/#5a2e1a', 0x5a2e1a, 0xffe7a8],
  ['NOODLE NOW', '#111111/#ff5a2b', 0x111111, 0xffe2d0],
  ['SHAKE SHAFT', '#2bc6ff/#ffffff', 0x2b7aff, 0xe8f8ff],
];
function food(ctx: SceneryCtx): void {
  const { T, R, far } = ctx;
  const atlas = signAtlas(
    CHAINS.map((c) => c[0]),
    CHAINS.map((c) => c[1].split('/') as [string, string]),
  );
  const signMat = new THREE.MeshBasicMaterial({ map: atlas, side: THREE.DoubleSide });
  const shops = new Map<number, THREE.BufferGeometry[]>();
  const signs = new Map<number, THREE.BufferGeometry[]>();
  const push = (m: Map<number, THREE.BufferGeometry[]>, s: number, g: THREE.BufferGeometry) => {
    const k = Math.floor(Math.max(0, s) / 400);
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(g);
  };
  // the strip: a restaurant every so often on each side, each with a tall sign facing the course
  alongside(ctx, 45, 0.85, [9, 16], (s, x, side) => {
    const ci = Math.floor(R() * CHAINS.length);
    const [, , roof, wall] = CHAINS[ci];
    const M = standAt(T, s, x + side * 4, 0.5, side > 0 ? Math.PI / 2 : -Math.PI / 2, 1);
    const w = 12 + R() * 5;
    push(
      shops,
      s,
      bake([
        part(rb(w, 4.2, 9, 0.4), wall, 0, 2.1, 0),
        part(rb(w + 1, 1.0, 10, 0.4), roof, 0, 4.6, 0),
        part(rb(w * 0.6, 1.6, 0.2, 0.1), 0x8fd8ff, 0, 2.0, 4.55),
        part(rb(2.2, 2.8, 0.2, 0.1), 0x6a4a2a, w * 0.3, 1.4, 4.55),
        part(rb(w + 0.6, 0.5, 2.2, 0.2), roof, 0, 3.6, 5.3),
      ]).applyMatrix4(M),
    );
    // the sign pole beside it, its board turned to the riders
    const ps = s - 6;
    const px = side * (T.wAt(ps) + 5.5);
    push(shops, ps, bake([part(cyl(0.3, 0.35, 11, 8), 0x555a66, 0, 5.5, 0)]).applyMatrix4(standAt(T, ps, px, 0, 0, 1)));
    for (const face of [0, Math.PI])
      push(signs, ps, signQuad(7, 1.75, ci, CHAINS.length).translate(0, 11.5, 0.16).rotateY(face).applyMatrix4(standAt(T, ps, px, 0, Math.PI - side * 0.55, 1)));
  });
  const shopMat = lambert();
  for (const [k, list] of shops) ctx.addAt(k * 400 + 1, new THREE.Mesh(mergeGeometries(list)!, shopMat));
  for (const [k, list] of signs) {
    const g = mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)))!;
    ctx.addAt(k * 400 + 1, new THREE.Mesh(g, signMat));
  }
  // giant food beside the course and on the ridges
  const kinds = foods();
  const lists: { s: number; m: THREE.Matrix4 }[][] = kinds.map(() => []);
  alongside(ctx, 8, 0.7, [3, 26], (s, x) => lists[Math.floor(R() * kinds.length)].push({ s, m: standAt(T, s, x, 0.1, R() * 6.28, 2.4 + R() * 2.8) }));
  // and some properly giant ones a little further out
  alongside(ctx, 40, 0.6, [28, 60], (s, x) => lists[Math.floor(R() * kinds.length)].push({ s, m: standAt(T, s, x, 0.5, R() * 6.28, 8 + R() * 7) }));
  onRidges(ctx, 10, 0.6, (s, x) => lists[Math.floor(R() * kinds.length)].push({ s, m: standAt(T, s, x, 0.1, R() * 6.28, 1.2 + R() * 1.2) }));
  const foodMat = lambert();
  kinds.forEach((g, i) => ctx.instanced(g, foodMat, lists[i]));
  // and enormous food on the horizon
  const farMat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });
  ring(ctx, 14, 300, 900, 160, (x, z, a) => {
    const m = new THREE.Mesh(kinds[Math.floor(R() * kinds.length)], farMat);
    m.scale.setScalar(55 + R() * 45);
    m.position.set(x, far.cy - 200, z);
    m.rotation.y = a + R();
    ctx.group.add(m);
  });
  // ketchup-and-mustard arches over the course now and then
  const archMat = lambert();
  for (let s = 300; s < T.length - 200; s += 420 + R() * 200) {
    if (T.ridge(s).I > 0.5) continue;
    archOver(
      ctx,
      s,
      (w) => {
        const tor = new THREE.TorusGeometry(w, 0.9, 10, 32, Math.PI);
        return bake([part(tor, 0xffc414, 0, 0, 0), part(new THREE.TorusGeometry(w + 1.6, 0.5, 8, 32, Math.PI), 0xe8222b, 0, 0, 0)]);
      },
      archMat,
    );
  }
}

// ---- Sunscorch Dunes
function desert(ctx: SceneryCtx): void {
  const { T, R, far } = ctx;
  const cacti = [0, 1, 2].map(() => saguaro(R));
  const lists: { s: number; m: THREE.Matrix4 }[][] = [[], [], []];
  const barrels: { s: number; m: THREE.Matrix4 }[] = [];
  const weeds: { s: number; m: THREE.Matrix4 }[] = [];
  alongside(ctx, 7, 0.75, [3, 50], (s, x) => {
    const r = R();
    if (r < 0.45) lists[Math.floor(R() * 3)].push({ s, m: standAt(T, s, x, 0.3, R() * 6.28, 0.8 + R() * 0.6) });
    else if (r < 0.75) barrels.push({ s, m: standAt(T, s, x, 0.2, R() * 6.28, 0.7 + R() * 0.8) });
    else weeds.push({ s, m: standAt(T, s, x, 0.2, R() * 6.28, 0.6 + R() * 0.6) });
  });
  onRidges(ctx, 7, 0.6, (s, x) => (R() < 0.5 ? lists[Math.floor(R() * 3)] : barrels).push({ s, m: standAt(T, s, x, 0.3, R() * 6.28, 0.7 + R() * 0.5) }));
  const mat = lambert();
  cacti.forEach((g, i) => ctx.instanced(g, mat, lists[i]));
  ctx.instanced(barrelCactus(), mat, barrels);
  ctx.instanced(tumbleweed(), mat, weeds);
  // a few tumbleweeds rolling across the course
  const rolling: { m: THREE.Mesh; s: number; x: number; v: number; w: number }[] = [];
  const tw = tumbleweed();
  for (let s = 200; s < T.length - 100; s += 260 + R() * 200) {
    const m = new THREE.Mesh(tw, mat);
    m.scale.setScalar(0.9);
    ctx.addAt(s, m);
    rolling.push({ m, s, x: (R() - 0.5) * 30, v: (R() < 0.5 ? -1 : 1) * (3 + R() * 3), w: T.wAt(s) + 6 });
  }
  let last = 0;
  ctx.animated.push((t) => {
    const dt = Math.min(0.1, t - last);
    last = t;
    for (const r of rolling) {
      if (!r.m.visible) continue;
      r.x += r.v * dt;
      if (Math.abs(r.x) > r.w) r.v = -r.v;
      T.world(r.s, r.x, terrainY(T, r.s, r.x) + Math.abs(Math.sin(t * 4 + r.s)) * 0.6, tmp);
      r.m.position.set(tmp.x, tmp.y, tmp.z);
      r.m.rotation.set(t * 3 * Math.sign(r.v), 0, t * 2);
    }
  });
  // mesas and buttes all round, and three pyramids off to one side
  const farMat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });
  const mesas = [0, 1, 2].map((v) => mesa(T.course.seed + v * 17));
  ring(ctx, 22, 500, 1300, 300, (x, z) => {
    const m = new THREE.Mesh(mesas[Math.floor(R() * 3)], farMat);
    const rad = 120 + R() * 260;
    const h = 120 + R() * 220;
    m.scale.set(rad, h, rad * (0.6 + R() * 0.6));
    m.position.set(x, far.cy - 280 + h / 2, z);
    m.rotation.y = R() * 6;
    ctx.group.add(m);
  });
  const pyr = pyramid();
  const a = R() * 6.28;
  let d = far.reach + 900;
  while (!far.clear(far.cx + Math.sin(a) * d, far.cz + Math.cos(a) * d, 500)) d += 150;
  [
    [0, 0, 340],
    [380, 160, 240],
    [-300, 260, 180],
  ].forEach(([ox, oz, sz]) => {
    const m = new THREE.Mesh(pyr, farMat);
    m.scale.set(sz * 1.6, sz, sz * 1.6);
    m.position.set(far.cx + Math.sin(a) * d + ox, far.cy - 280, far.cz + Math.cos(a) * d + oz);
    ctx.group.add(m);
  });
}

/** a sand surface: warm speckle and wind ripples, tiling */
let sandTex: THREE.Texture | null = null;
export function sandTexture(): THREE.Texture {
  if (sandTex) return sandTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f6e2bc';
  g.fillRect(0, 0, 256, 256);
  const R = rng(31);
  for (let i = 0; i < 4200; i++) {
    const v = 200 + Math.floor(R() * 55);
    g.fillStyle = 'rgba(' + v + ',' + (v - 30) + ',' + (v - 80) + ',0.45)';
    g.fillRect(R() * 256, R() * 256, 1 + R() * 1.5, 1 + R() * 1.5);
  }
  g.strokeStyle = 'rgba(170,120,60,0.28)';
  for (let i = 0; i < 26; i++) {
    g.lineWidth = 2 + R() * 2;
    g.beginPath();
    const y = (i / 26) * 256 + R() * 4;
    g.moveTo(0, y);
    for (let x = 0; x <= 256; x += 8) g.lineTo(x, y + Math.sin(x * 0.04 + i * 0.7) * 5);
    g.stroke();
  }
  sandTex = new THREE.CanvasTexture(c);
  sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping;
  sandTex.colorSpace = THREE.SRGBColorSpace;
  sandTex.anisotropy = 8;
  return sandTex;
}
