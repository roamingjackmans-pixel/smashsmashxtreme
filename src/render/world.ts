// Builds the 3D world for a Track: the snow (in chunks, so the camera only draws what it sees), ramps, rails, boost
// pads, item boxes, rocks, the forest / ice / lava beside the course, mountains, sky, gates and banners.
import * as THREE from 'three';
import type { Theme } from '../data/courses';
import { DS, rng, type Track } from '../game/track';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat } from './riderModel';
import { OWN_HORIZON, sandTexture, themedScenery } from './themes';

const tmp = { x: 0, y: 0, z: 0 };
const C = new THREE.Color();

export function textTexture(lines: string[], bg: string, fg: string, w = 512, h = 128, font = 'italic 900 64px "Arial Black", Impact, sans-serif'): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, w / 2, (h / (lines.length + 1)) * (i + 1)));
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export interface WorldBits {
  group: THREE.Group;
  boxes: { bi: number; k: number; i: number }[];
  gems: THREE.InstancedMesh | null;
  gemPos: THREE.Vector3[];
  padTex: THREE.Texture;
  animated: ((t: number) => void)[];
  sky: THREE.Mesh;
  skyGroup: THREE.Group;
  /** scenery by 400 m stretch of the course, so far-off stretches can be skipped */
  segments: { s0: number; s1: number; objs: THREE.Object3D[] }[];
}

export function buildWorld(T: Track, theme: Theme): WorldBits {
  const group = new THREE.Group();
  const animated: ((t: number) => void)[] = [];
  // the course is long: scenery goes in 400 m sections, and only the sections near the rider are drawn
  const SEG = 400;
  const segments: WorldBits['segments'] = [];
  const segOf = (s: number) => {
    const k = Math.max(0, Math.floor(s / SEG));
    while (segments.length <= k) segments.push({ s0: segments.length * SEG, s1: (segments.length + 1) * SEG, objs: [] });
    return segments[k];
  };
  /** one instanced mesh per section for a list of placed copies */
  const instanced = (geo: THREE.BufferGeometry, material: THREE.Material, items: { s: number; m: THREE.Matrix4 }[], receive = false) => {
    const by = new Map<number, THREE.Matrix4[]>();
    for (const it of items) {
      const k = Math.max(0, Math.floor(it.s / SEG));
      if (!by.has(k)) by.set(k, []);
      by.get(k)!.push(it.m);
    }
    for (const [k, list] of by) {
      const im = new THREE.InstancedMesh(geo, material, list.length);
      list.forEach((m, i) => im.setMatrixAt(i, m));
      im.computeBoundingSphere();
      im.receiveShadow = receive;
      group.add(im);
      segOf(k * SEG).objs.push(im);
    }
  };
  const R = rng(T.course.seed + 7);

  // ---------------------------------------------------------------- the snow, in 80 m chunks: smooth, textured, with
  // rock showing through on the steep ridge sides and the outer slopes
  const cols = [-70, -48, -32, -21, -13.5, -8.5, -5, -3, -1.6, -0.6];
  const inner = 30;
  const snow = new THREE.Color(theme.snow);
  const shade = new THREE.Color(theme.snowShade);
  const ground = new THREE.Color(theme.ground);
  const rock = new THREE.Color(theme.rock ?? (theme.decor === 'lava' ? 0x3a2a2c : theme.decor === 'ice' ? 0x3c4a78 : 0x6b6560));
  const sand = theme.surface === 'sand';
  const snowMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: sand ? 0.97 : 0.88, metalness: 0, map: sand ? sandTexture() : snowTexture(), normalMap: snowNormal(), normalScale: new THREE.Vector2(sand ? 0.3 : 0.12, sand ? 0.3 : 0.12) });
  const noise = (a: number, b: number) => Math.sin(a * 0.13 + b * 0.71) * 0.5 + Math.sin(a * 0.37 - b * 0.23) * 0.3 + Math.sin(a * 0.91 + b * 1.37) * 0.2;
  const CH = 40;
  for (let i0 = 0; i0 < T.n - 1; i0 += CH) {
    const i1 = Math.min(T.n - 1, i0 + CH);
    const pos: number[] = [];
    const col: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    let nc = 0;
    for (let i = i0; i <= i1; i++) {
      const s = i * DS;
      const w = T.w[i];
      const I = T.isl[i];
      const ic = T.islC[i];
      const xs: number[] = [];
      for (const c of cols) xs.push(-w + c);
      for (let k = 0; k <= inner; k++) xs.push(-w + (2 * w * k) / inner);
      for (let k = cols.length - 1; k >= 0; k--) xs.push(w - cols[k]);
      nc = xs.length;
      xs.forEach((x, k) => {
        const outer = Math.abs(x) > w + 3;
        const n1 = noise(s, x);
        // the outer slopes are rough terrain; the course itself only has a whisper of texture
        const jitter = outer ? n1 * (Math.abs(x) - w) * 0.09 : n1 * 0.04;
        T.world(s, x, T.baseY(s, x) + jitter, tmp);
        pos.push(tmp.x, tmp.y, tmp.z);
        uv.push(tmp.x / 16, tmp.z / 16);
        const d = I > 0 ? Math.abs(x - ic) / I : 9;
        if (d < 1) {
          // the ridge: snowy top, rocky streaks down its steep sides
          const steep = Math.sin(Math.min(1, d) * Math.PI);
          C.copy(snow).lerp(rock, Math.max(0, steep * (0.55 + 0.45 * n1)) * 0.85);
        } else if (outer) {
          C.copy(ground).lerp(shade, 0.25 + 0.2 * n1);
          if (n1 > 0.45 && Math.abs(x) > w + 10) C.lerp(rock, Math.min(1, (n1 - 0.45) * 3));
        } else {
          const edge = Math.abs(x) > w - 3 ? 0.4 : 0;
          C.copy(snow).lerp(shade, edge + 0.08 + 0.06 * n1);
        }
        col.push(C.r, C.g, C.b);
      });
    }
    const rows = i1 - i0 + 1;
    for (let r = 0; r < rows - 1; r++)
      for (let k = 0; k < nc - 1; k++) {
        const a = r * nc + k;
        const b = a + 1;
        const c = a + nc;
        const d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, snowMat);
    segOf(i0 * DS).objs.push(m);
    m.receiveShadow = true;
    group.add(m);
  }

  // course edge: a line of fence posts with a coloured net
  {
    const posts: THREE.Matrix4[] = [];
    const netPos: number[] = [];
    for (const side of [-1, 1]) {
      let prev: THREE.Vector3 | null = null;
      for (let s = 0; s < T.length + 40; s += 8) {
        const x = side * (T.wAt(s) + 2.4);
        T.world(s, x, T.baseY(s, x), tmp);
        const p = new THREE.Vector3(tmp.x, tmp.y, tmp.z);
        posts.push(new THREE.Matrix4().makeTranslation(p.x, p.y + 0.6, p.z));
        if (prev) netPos.push(prev.x, prev.y + 0.3, prev.z, p.x, p.y + 0.3, p.z, p.x, p.y + 1.0, p.z, prev.x, prev.y + 0.3, prev.z, p.x, p.y + 1.0, p.z, prev.x, prev.y + 1.0, prev.z);
        prev = p;
      }
    }
    const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 1.2, 0.12), mat(0x333333), posts.length);
    posts.forEach((m, i) => pm.setMatrixAt(i, m));
    group.add(pm);
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.Float32BufferAttribute(netPos, 3));
    ng.computeVertexNormals();
    group.add(new THREE.Mesh(ng, new THREE.MeshBasicMaterial({ color: theme.accent, transparent: true, opacity: 0.55, side: THREE.DoubleSide, fog: true })));
  }

  // ---------------------------------------------------------------- ramps (all in one mesh)
  const rampSnow = new THREE.Color(theme.snow).lerp(new THREE.Color(theme.accent2), 0.12);
  {
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const flags: THREE.Matrix4[] = [];
    for (const rp of T.ramps) {
      const ns = 10;
      const nx = rp.big ? 8 : 3;
      const lip = new THREE.Color(rp.big ? theme.accent : theme.accent2);
      let base = pos.length / 3;
      for (let a = 0; a <= ns; a++) {
        const s = rp.s0 + (rp.len * a) / ns - (a === ns ? 0.001 : 0);
        for (let b = 0; b <= nx; b++) {
          const x = rp.x0 + ((rp.x1 - rp.x0) * b) / nx;
          T.world(s, x, T.groundY(s, x) + 0.02, tmp);
          pos.push(tmp.x, tmp.y, tmp.z);
          C.copy(a >= ns - 1 ? lip : rampSnow);
          if (a < ns - 1 && b % 2 === 1) C.lerp(shade, 0.12);
          col.push(C.r, C.g, C.b);
        }
      }
      for (let a = 0; a < ns; a++)
        for (let b = 0; b < nx; b++) {
          const i = base + a * (nx + 1) + b;
          idx.push(i, i + nx + 1, i + 1, i + 1, i + nx + 1, i + nx + 2);
        }
      // the lip face and the sides drop to the snow
      base = pos.length / 3;
      const sEnd = rp.s0 + rp.len - 0.001;
      for (let b = 0; b <= nx; b++) {
        const x = rp.x0 + ((rp.x1 - rp.x0) * b) / nx;
        T.world(sEnd, x, T.groundY(sEnd, x), tmp);
        pos.push(tmp.x, tmp.y, tmp.z);
        T.world(sEnd, x, T.baseY(sEnd, x) - 0.2, tmp);
        pos.push(tmp.x, tmp.y, tmp.z);
        col.push(shade.r, shade.g, shade.b, shade.r, shade.g, shade.b);
      }
      for (let b = 0; b < nx; b++) {
        const i = base + b * 2;
        idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
      }
      for (const side of [0, 1]) {
        const x = side ? rp.x1 : rp.x0;
        const b0 = pos.length / 3;
        const c = rp.big ? lip : shade;
        for (let a = 0; a <= ns; a++) {
          const s = rp.s0 + (rp.len * a) / ns - (a === ns ? 0.001 : 0);
          T.world(s, x, T.groundY(s, x), tmp);
          pos.push(tmp.x, tmp.y, tmp.z);
          T.world(s, x, T.baseY(s, x) - 0.2, tmp);
          pos.push(tmp.x, tmp.y, tmp.z);
          col.push(c.r, c.g, c.b, c.r, c.g, c.b);
        }
        for (let a = 0; a < ns; a++) {
          const i = b0 + a * 2;
          if (side) idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
          else idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
        }
      }
      if (rp.big)
        for (const x of [rp.x0, rp.x1]) {
          T.world(sEnd, x, T.groundY(sEnd, x), tmp);
          flags.push(new THREE.Matrix4().makeTranslation(tmp.x, tmp.y + 0.8, tmp.z));
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const rm = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
    rm.receiveShadow = true;
    rm.castShadow = true;
    group.add(rm);
    if (flags.length) {
      const fm = new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 1.6, 4), mat(theme.accent, 0.5), flags.length);
      flags.forEach((m, i) => fm.setMatrixAt(i, m));
      fm.computeBoundingSphere();
      group.add(fm);
    }
  }

  // ---------------------------------------------------------------- rails (one glowing mesh, posts instanced)
  {
    const railMat = new THREE.MeshLambertMaterial({ color: theme.accent2, emissive: theme.accent2, emissiveIntensity: 0.7 });
    const tubes: THREE.BufferGeometry[] = [];
    const posts: THREE.Matrix4[] = [];
    for (const rl of T.rails) {
      const pts: THREE.Vector3[] = [];
      for (let s = rl.s0; s <= rl.s1 + 0.01; s += 2) {
        const x = T.railX(rl, s);
        const by = T.baseY(s, x);
        const rh = T.railH(rl, s);
        T.world(s, x, by + rh, tmp);
        pts.push(new THREE.Vector3(tmp.x, tmp.y, tmp.z));
        if (Math.round(s - rl.s0) % 6 === 0) {
          T.world(s, x, by, tmp);
          posts.push(new THREE.Matrix4().compose(new THREE.Vector3(tmp.x, tmp.y + rh / 2, tmp.z), new THREE.Quaternion(), new THREE.Vector3(1, rh, 1)));
        }
      }
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, rl.sky ? 0.16 : 0.08, 6);
      tube.deleteAttribute('uv');
      tubes.push(tube);
    }
    if (tubes.length) group.add(new THREE.Mesh(mergeGeometries(tubes), railMat));
    if (posts.length) {
      const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 1, 0.1), mat(0x444455), posts.length);
      posts.forEach((m, i) => pm.setMatrixAt(i, m));
      pm.computeBoundingSphere();
      group.add(pm);
    }
  }

  // ---------------------------------------------------------------- boost pads (one mesh)
  // Each pad is a small grid laid right onto the snow (so it lies flat however the slope banks), with bright chevrons
  // streaming down it toward the way you ride, pulsing.
  const padCv = document.createElement('canvas');
  padCv.width = 64;
  padCv.height = 128;
  {
    const g = padCv.getContext('2d')!;
    g.fillStyle = '#0b0f14';
    g.fillRect(0, 0, 64, 128);
    // side rails
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(0, 0, 4, 128);
    g.fillRect(60, 0, 4, 128);
    const acc = '#' + new THREE.Color(theme.accent2).getHexString();
    for (let k = 0; k < 3; k++) {
      const y0 = k * 42.67;
      // each chevron fades from the accent at its tail to white at its tip (the tip points down the hill)
      const gr = g.createLinearGradient(0, y0 + 34, 0, y0 + 2);
      gr.addColorStop(0, acc);
      gr.addColorStop(1, '#ffffff');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(6, y0 + 36);
      g.lineTo(32, y0 + 12);
      g.lineTo(58, y0 + 36);
      g.lineTo(58, y0 + 24);
      g.lineTo(32, y0 + 0);
      g.lineTo(6, y0 + 24);
      g.closePath();
      g.fill();
    }
  }
  const padTex = new THREE.CanvasTexture(padCv);
  padTex.wrapT = THREE.RepeatWrapping;
  padTex.repeat.set(1, 1.6);
  padTex.colorSpace = THREE.SRGBColorSpace;
  const padMat = new THREE.MeshBasicMaterial({ map: padTex, transparent: true, opacity: 0.97 });
  {
    const pads: THREE.BufferGeometry[] = [];
    const NS = 8;
    const NX = 4;
    const LEN = 5.5;
    const W = 3.6;
    for (const p of T.pads) {
      const pos: number[] = [];
      const uv: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= NS; i++) {
        // up the hill first: v runs from 0 there to 1 at its downhill end
        const s = p.s - LEN / 2 + (i / NS) * LEN;
        for (let j = 0; j <= NX; j++) {
          const x = p.x - W / 2 + (j / NX) * W;
          T.world(s, x, T.groundY(s, x) + 0.05, tmp);
          pos.push(tmp.x, tmp.y, tmp.z);
          uv.push(1 - j / NX, i / NS);
        }
      }
      for (let i = 0; i < NS; i++)
        for (let j = 0; j < NX; j++) {
          const a0 = i * (NX + 1) + j;
          const b0 = a0 + NX + 1;
          idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
        }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      pads.push(geo);
    }
    if (pads.length) {
      const m = new THREE.Mesh(mergeGeometries(pads), padMat);
      m.material.side = THREE.DoubleSide;
      group.add(m);
    }
  }
  // the chevrons race down the pad, and the whole pad pulses
  animated.push((t) => {
    padTex.offset.y = -t * 3.2;
    padMat.color.setScalar(0.8 + 0.2 * (0.5 + 0.5 * Math.sin(t * 9)));
  });

  // ---------------------------------------------------------------- mystery gems (item boxes), instanced
  const boxes: WorldBits['boxes'] = [];
  const gemPos: THREE.Vector3[] = [];
  T.boxes.forEach((b, bi) =>
    b.xs.forEach((x, k) => {
      T.world(b.s, x, T.baseY(b.s, x) + 1.5, tmp);
      gemPos.push(new THREE.Vector3(tmp.x, tmp.y, tmp.z));
      boxes.push({ bi, k, i: gemPos.length - 1 });
    }),
  );
  let gems: THREE.InstancedMesh | null = null;
  if (gemPos.length) {
    const gemGeo = new THREE.OctahedronGeometry(0.95, 0);
    gemGeo.scale(1, 1.25, 1);
    gems = new THREE.InstancedMesh(gemGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x222222, flatShading: true, transparent: true, opacity: 0.92 }), gemPos.length);
    const c = new THREE.Color();
    gemPos.forEach((p, i) => {
      gems!.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z));
      gems!.setColorAt(i, c.setHSL((i * 0.13) % 1, 1, 0.55));
    });
    gems.computeBoundingSphere();
    group.add(gems);
  }

  // ---------------------------------------------------------------- rocks, trees, ice in the way (merged)
  {
    const parts: THREE.BufferGeometry[] = [];
    const o = new THREE.Object3D();
    for (const h of T.hazards) {
      T.world(h.s, h.x, T.baseY(h.s, h.x), tmp);
      let g: THREE.BufferGeometry;
      o.rotation.set(0, 0, 0);
      if (theme.decor === 'ice') {
        g = new THREE.OctahedronGeometry(1, 0);
        paint(g, theme.accent2);
        o.scale.set(h.r * 0.8, h.r * 2.2, h.r * 0.8);
        o.position.set(tmp.x, tmp.y + h.r * 1.2, tmp.z);
      } else if (h.kind === 1 && theme.decor === 'pines') {
        g = pineGeometry().clone();
        o.scale.setScalar(1.3);
        o.position.set(tmp.x, tmp.y, tmp.z);
      } else {
        g = new THREE.DodecahedronGeometry(1, 0);
        paint(g, theme.decor === 'lava' ? 0x2b1d1d : 0x6f7682);
        o.scale.set(h.r * 1.1, h.r * 0.8, h.r);
        o.position.set(tmp.x, tmp.y + h.r * 0.35, tmp.z);
        o.rotation.set(R() * 3, R() * 3, 0);
      }
      o.updateMatrix();
      g = (g.index ? g.toNonIndexed() : g).applyMatrix4(o.matrix);
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'color') g.deleteAttribute(k);
      parts.push(g);
    }
    if (parts.length) {
      const g = mergeGeometries(parts);
      g.computeVertexNormals();
      group.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: theme.decor === 'ice' ? theme.accent2 : 0, emissiveIntensity: theme.decor === 'ice' ? 0.35 : 0 })));
    }
  }

  // ---------------------------------------------------------------- beside the course
  const themed = theme.decor === 'city' || theme.decor === 'anime' || theme.decor === 'food' || theme.decor === 'desert';
  if (!themed) {
  const decorGeo = theme.decor === 'pines' ? pineGeometry() : theme.decor === 'ice' ? new THREE.OctahedronGeometry(1, 0) : spireGeometry();
  const decorMat = theme.decor === 'ice' ? new THREE.MeshLambertMaterial({ color: theme.accent2, emissive: theme.accent2, emissiveIntensity: 0.35, flatShading: true }) : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const mats4: { s: number; m: THREE.Matrix4 }[] = [];
  for (let s = -40; s < T.length + 120; s += 3.2) {
    for (const side of [-1, 1]) {
      if (R() < 0.35) continue;
      const w = T.wAt(s);
      const off = 4 + Math.pow(R(), 1.6) * 52;
      const x = side * (w + off);
      T.world(s, x, T.baseY(s, x), tmp);
      const sc = theme.decor === 'ice' ? 0.8 + R() * 2.2 : 0.7 + R() * 1.1;
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(tmp.x, tmp.y - 0.2, tmp.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(theme.decor === 'ice' ? (R() - 0.5) * 0.5 : 0, R() * 6.28, theme.decor === 'ice' ? (R() - 0.5) * 0.5 : 0)),
        theme.decor === 'ice' ? new THREE.Vector3(sc * 0.6, sc * 2.6, sc * 0.6) : new THREE.Vector3(sc, sc * (0.9 + R() * 0.4), sc),
      );
      mats4.push({ s, m });
    }
  }
  // trees (or crystals, or spires) up on the ridges between trails
  for (let s2 = 0; s2 < T.length; s2 += 4) {
    const { c, I } = T.ridge(s2);
    if (I < 4 || R() < 0.45) continue;
    const x = c + (R() - 0.5) * I * 0.9;
    T.world(s2, x, T.baseY(s2, x), tmp);
    const sc = 0.8 + R() * 0.9;
    mats4.push({ s: s2, m: new THREE.Matrix4().compose(new THREE.Vector3(tmp.x, tmp.y - 0.3, tmp.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R() * 6.28, 0)), theme.decor === 'ice' ? new THREE.Vector3(sc * 0.6, sc * 2.6, sc * 0.6) : new THREE.Vector3(sc, sc, sc)) });
  }
  instanced(decorGeo, decorMat, mats4);
  }

  if (theme.decor === 'lava') {
    // glowing lava rivers down both outer slopes
    const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff4d00, fog: true });
    for (const side of [-1, 1]) {
      const pos: number[] = [];
      const idx: number[] = [];
      let n = 0;
      for (let s = -20; s < T.length + 60; s += 6) {
        const w = T.wAt(s);
        const wig = Math.sin(s * 0.02) * 4;
        for (const x of [w + 10 + wig, w + 16 + wig]) {
          T.world(s, side * x, T.baseY(s, side * x) + 0.15, tmp);
          pos.push(tmp.x, tmp.y, tmp.z);
        }
        if (n > 0) {
          const a = (n - 1) * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
        n++;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      const lm = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xff4d00, side: THREE.DoubleSide }));
      group.add(lm);
      animated.push((t) => (lm.material as THREE.MeshBasicMaterial).color.setHSL(0.04 + Math.sin(t * 2) * 0.015, 1, 0.5 + Math.sin(t * 3 + side) * 0.06));
    }
    void lavaMat;
  }

  // ---------------------------------------------------------------- mountains far away: craggy peaks with snow caps
  // a ring around the whole course, starting past its farthest point, so no peak ever sits on the course
  const mid = Math.floor(T.n / 2);
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < T.n; i++) {
    cx += T.px[i];
    cz += T.pz[i];
  }
  cx /= T.n;
  cz /= T.n;
  const cy = T.py[mid];
  let reach = 0;
  for (let i = 0; i < T.n; i += 4) reach = Math.max(reach, Math.hypot(T.px[i] - cx, T.pz[i] - cz));
  /** true if a peak of this radius at (x, z) keeps well clear of every part of the course */
  const clear = (x: number, z: number, rad: number) => {
    for (let i = 0; i < T.n; i += 4) if (Math.hypot(T.px[i] - x, T.pz[i] - z) < rad * 1.1 + T.w[i] + 700) return false;
    return true;
  };
  const mtnMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, fog: false });
  const peaks = [0, 1, 2].map((v) => peakGeometry(T.course.seed * 13 + v, theme));
  if (themed)
    themedScenery({
      T,
      theme,
      R,
      group,
      animated,
      instanced,
      addAt: (s, o) => {
        group.add(o);
        segOf(s).objs.push(o);
      },
      far: { cx, cz, cy, reach, clear },
    });
  for (let i = 0; i < (OWN_HORIZON.has(theme.decor) ? 0 : 24); i++) {
    const a = (i / 24) * Math.PI * 2 + R() * 0.2;
    const m = new THREE.Mesh(peaks[i % 3], mtnMat);
    const h = 420 + R() * 560;
    const rx = 300 + R() * 280;
    const rz = 300 + R() * 280;
    let d = reach + Math.max(rx, rz) + 750 + R() * 450;
    for (let k = 0; k < 20 && !clear(cx + Math.sin(a) * d, cz + Math.cos(a) * d, Math.max(rx, rz)); k++) d += 150;
    m.scale.set(rx, h, rz);
    m.position.set(cx + Math.sin(a) * d, cy - 280 + h / 2, cz + Math.cos(a) * d);
    m.rotation.y = R() * 6;
    group.add(m);
  }
  if (theme.decor === 'lava') {
    // the volcano: a dark peak far off to one side of the course, its crater glowing
    const side = T.course.seed % 2 ? 1 : -1;
    let vd = reach + 1100;
    let vx = cx + Math.cos(T.yaw[mid]) * vd * side;
    let vz = cz - Math.sin(T.yaw[mid]) * vd * side;
    for (let k = 0; k < 20 && !clear(vx, vz, 430); k++) {
      vd += 200;
      vx = cx + Math.cos(T.yaw[mid]) * vd * side;
      vz = cz - Math.sin(T.yaw[mid]) * vd * side;
    }
    const vol = new THREE.Mesh(peakGeometry(4242, { ...theme, snow: 0x4a2a2a }), mtnMat);
    vol.scale.set(430, 760, 430);
    vol.position.set(vx, cy - 280 + 380, vz);
    group.add(vol);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexture(), color: 0xff5a10, transparent: true, opacity: 0.9, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.position.set(vx, cy - 280 + 760, vz);
    glow.scale.set(420, 190, 1);
    group.add(glow);
    animated.push((t) => (glow.material.opacity = 0.75 + Math.sin(t * 1.7) * 0.15));
  }

  // ---------------------------------------------------------------- rock outcrops: along the edges and on the ridges
  {
    const variants = [0, 1, 2].map((v) => rockGeometry(T.course.seed + v * 31, theme));
    const lists: { s: number; m: THREE.Matrix4 }[][] = [[], [], []];
    const o = new THREE.Object3D();
    const place = (s: number, x: number, sc: number, sink: number) => {
      T.world(s, x, T.baseY(s, x) - sc * sink, tmp);
      o.position.set(tmp.x, tmp.y, tmp.z);
      o.rotation.set((R() - 0.5) * 0.4, R() * 6.28, (R() - 0.5) * 0.4);
      o.scale.set(sc * (0.8 + R() * 0.6), sc * (0.5 + R() * 0.5), sc * (0.8 + R() * 0.6));
      o.updateMatrix();
      lists[Math.floor(R() * 3)].push({ s, m: o.matrix.clone() });
    };
    for (let s = 0; s < T.length + 60; s += 9) {
      const w = T.wAt(s);
      for (const side of [-1, 1]) if (R() < 0.45) place(s + R() * 8, side * (w + 3.5 + R() * 26), 1.2 + R() * 3.2, 0.35);
      const { c, I } = T.ridge(s);
      if (I > 3) {
        place(s + R() * 8, c + (R() - 0.5) * I * 1.1, 1.5 + R() * Math.min(4, I * 0.35), 0.3);
        if (R() < 0.5) place(s + R() * 8, c + (R() - 0.5) * I * 0.6, 2 + R() * 3, 0.25);
      }
    }
    // they take shadows but do not cast them
    const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    variants.forEach((g, v) => instanced(g, rockMat, lists[v], true));
  }

  // ---------------------------------------------------------------- banner flags on tall poles along the course
  {
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.08, 7, 6);
    const flagGeo = new THREE.PlaneGeometry(1.1, 3.6, 1, 6);
    flagGeo.translate(0.58, -1.8, 0);
    const flagMat = new THREE.MeshStandardMaterial({ color: theme.accent, emissive: theme.accent, emissiveIntensity: 0.15, side: THREE.DoubleSide, roughness: 0.7 });
    const poles: THREE.Matrix4[] = [];
    const flags: { p: THREE.Vector3; yaw: number }[] = [];
    for (let s = 60; s < T.length; s += 55 + R() * 40) {
      for (const side of [-1, 1]) {
        if (R() < 0.35) continue;
        const x = side * (T.wAt(s) + 1.2);
        T.world(s, x, T.baseY(s, x), tmp);
        poles.push(new THREE.Matrix4().makeTranslation(tmp.x, tmp.y + 3.5, tmp.z));
        flags.push({ p: new THREE.Vector3(tmp.x, tmp.y + 6.8, tmp.z), yaw: T.yawAt(s) + (side > 0 ? Math.PI / 2 : -Math.PI / 2) });
      }
    }
    const pm = new THREE.InstancedMesh(poleGeo, mat(0x3a3a3a), poles.length);
    poles.forEach((m, i) => pm.setMatrixAt(i, m));
    pm.computeBoundingSphere();
    group.add(pm);
    const fm = new THREE.InstancedMesh(flagGeo, flagMat, flags.length);
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    const e = new THREE.Euler();
    const M = new THREE.Matrix4();
    const sway = (t: number) => {
      flags.forEach((f, i) => fm.setMatrixAt(i, M.compose(f.p, q.setFromEuler(e.set(0, f.yaw + Math.sin(t * 2.2 + i) * 0.25, 0)), one)));
      fm.instanceMatrix.needsUpdate = true;
    };
    sway(0);
    fm.computeBoundingSphere();
    group.add(fm);
    let last = 0;
    animated.push((t) => {
      if (t - last > 1 / 30) {
        last = t;
        sway(t);
      }
    });
  }

  // ---------------------------------------------------------------- gates and banners
  const gate = (s: number, text: string, color: number) => {
    const w = T.wAt(s) + 1.5;
    const g = new THREE.Group();
    for (const side of [-1, 1]) {
      T.world(s, side * w, T.baseY(s, side * w), tmp);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9, 0.8), mat(color, 0.25));
      post.position.set(tmp.x, tmp.y + 4.5, tmp.z);
      g.add(post);
    }
    T.world(s, 0, T.baseY(s, 0) + 8.5, tmp);
    const tex = textTexture([text], '#' + new THREE.Color(color).getHexString(), '#ffffff', 1024, 128);
    const banner = new THREE.Mesh(new THREE.BoxGeometry(2 * w + 0.8, 2.2, 0.4), [mat(color), mat(color), mat(color), mat(color), new THREE.MeshBasicMaterial({ map: tex }), new THREE.MeshBasicMaterial({ map: tex })]);
    banner.position.set(tmp.x, tmp.y, tmp.z);
    banner.rotation.y = T.yawAt(s) + Math.PI;
    g.add(banner);
    group.add(g);
  };
  gate(18, 'SMASH SMASH XTREME', theme.accent);
  // the bottom: the finish in a race; in a showoff it takes you back to the top
  const show = T.event === 'showoff';
  gate(T.length, show ? 'BACK TO THE TOP' : 'FINISH', show ? theme.accent : 0x111111);
  // and a chequered line across the snow, so it can't be missed (even flying over the banner)
  {
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 16;
    const g = cv.getContext('2d')!;
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 2; j++) {
        g.fillStyle = (i + j) % 2 ? '#111111' : '#ffffff';
        g.fillRect(i * 8, j * 8, 8, 8);
      }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const w = T.wAt(T.length) + 1;
    tex.repeat.set(Math.round((2 * w) / 6), 1);
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const NX = 24;
    for (let j = 0; j <= NX; j++) {
      const x = -w + (j / NX) * 2 * w;
      for (const [k, s] of [T.length - 1.2, T.length + 1.2].entries()) {
        T.world(s, x, T.groundY(s, x) + 0.06, tmp);
        pos.push(tmp.x, tmp.y, tmp.z);
        uv.push(j / NX, k);
      }
    }
    for (let j = 0; j < NX; j++) idx.push(j * 2, j * 2 + 2, j * 2 + 1, j * 2 + 1, j * 2 + 2, j * 2 + 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    group.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })));
  }
  const sponsors = theme.sponsors ?? ['FROSTBYTE COLA', 'YETI ENERGY', 'POWDER HOUND', 'BIG AIR', 'NO BRAKES', 'SMASH IT', 'GNARCADE', 'XTREME!'];
  for (let s = 160, k = 0; s < T.length - 60; s += 170 + R() * 90, k++) {
    const side = k % 2 ? 1 : -1;
    const x = side * (T.wAt(s) + 5);
    T.world(s, x, T.baseY(s, x), tmp);
    const tex = textTexture([sponsors[k % sponsors.length]], k % 2 ? '#' + new THREE.Color(theme.accent).getHexString() : '#111', '#fff', 512, 128);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.5), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    b.position.set(tmp.x, tmp.y + 2.4, tmp.z);
    b.rotation.y = T.yawAt(s) + Math.PI - side * 0.5;
    group.add(b);
  }

  // ---------------------------------------------------------------- sky
  const skyGroup = new THREE.Group();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1800, 24, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { top: { value: new THREE.Color(theme.skyTop) }, bottom: { value: new THREE.Color(theme.skyBottom) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.25,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, pow(h,0.8)),1.0); }',
    }),
  );
  sky.renderOrder = -10;
  skyGroup.add(sky);
  // sun or moon
  const sunDir = new THREE.Vector3(...theme.sunDir).normalize();
  const sun = new THREE.Mesh(new THREE.CircleGeometry(70, 20), new THREE.MeshBasicMaterial({ color: theme.sun, fog: false, depthWrite: false }));
  sun.position.copy(sunDir).multiplyScalar(1500);
  sun.lookAt(0, 0, 0);
  skyGroup.add(sun);
  if (theme.decor === 'anime') {
    // an anime sunburst: soft rays fanning out behind the sun
    const cv = document.createElement('canvas');
    cv.width = cv.height = 512;
    const g = cv.getContext('2d')!;
    for (let i = 0; i < 24; i++) {
      const a0 = (i / 24) * Math.PI * 2;
      const gr = g.createRadialGradient(256, 256, 20, 256, 256, 256);
      gr.addColorStop(0, i % 2 ? 'rgba(255,255,255,0.55)' : 'rgba(255,214,236,0.45)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(256, 256);
      g.arc(256, 256, 256, a0, a0 + Math.PI / 24);
      g.fill();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const burst = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false, depthWrite: false }));
    burst.position.copy(sunDir).multiplyScalar(1550);
    burst.lookAt(0, 0, 0);
    burst.renderOrder = -9;
    skyGroup.add(burst);
    animated.push((t) => (burst.rotation.z = t * 0.05));
  }
  // clouds: soft drifting puffs around the horizon
  {
    const tex = cloudTexture();
    const tint = theme.cloud ?? (theme.decor === 'lava' ? 0xffb08a : theme.decor === 'ice' ? 0x56679e : 0xffffff);
    const clouds: THREE.Sprite[] = [];
    for (let i = 0; i < 34; i++) {
      const a = R() * Math.PI * 2;
      const el = 0.08 + R() * 0.32;
      const m = new THREE.SpriteMaterial({ map: tex, color: tint, transparent: true, opacity: (theme.decor === 'ice' ? 0.35 : 0.8) * (0.6 + R() * 0.4), depthWrite: false, fog: false });
      const sp = new THREE.Sprite(m);
      const d = 1350;
      sp.position.set(Math.sin(a) * d * Math.cos(el), Math.sin(el) * d, Math.cos(a) * d * Math.cos(el));
      const sc = 380 + R() * 620;
      sp.scale.set(sc * 1.8, sc * 0.7, 1);
      sp.renderOrder = -9;
      skyGroup.add(sp);
      clouds.push(sp);
    }
    animated.push((t) => clouds.forEach((c, i) => (c.material.rotation = Math.sin(t * 0.02 + i) * 0.02)));
  }
  if (theme.stars) {
    const sp: number[] = [];
    for (let i = 0; i < 900; i++) {
      const v = new THREE.Vector3(R() - 0.5, R() * 0.9 + 0.05, R() - 0.5).normalize().multiplyScalar(1700);
      sp.push(v.x, v.y, v.z);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    skyGroup.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false, depthWrite: false })));
  }
  if (theme.aurora) {
    const auroraMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      uniforms: { t: { value: 0 }, c1: { value: new THREE.Color(theme.accent) }, c2: { value: new THREE.Color(theme.accent2) } },
      vertexShader: 'uniform float t; varying vec2 vU; void main(){ vU = uv; vec3 p = position; p.z += sin(p.x*0.004 + t*0.4)*120.0 + sin(p.x*0.011 - t*0.7)*40.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }',
      fragmentShader: 'uniform float t; uniform vec3 c1; uniform vec3 c2; varying vec2 vU; void main(){ float band = pow(1.0-vU.y,2.0)*smoothstep(0.0,0.15,vU.y); float rip = 0.6+0.4*sin(vU.x*60.0+t*2.0); vec3 c = mix(c1,c2,vU.y+0.3*sin(vU.x*8.0+t*0.3)); gl_FragColor = vec4(c*band*rip*0.9, band*rip); }',
    });
    for (let i = 0; i < 3; i++) {
      const a = new THREE.Mesh(new THREE.PlaneGeometry(2600, 320, 80, 1), auroraMat);
      a.position.set((i - 1) * 300, 560 + i * 90, -700 + i * 400);
      a.rotation.y = i * 0.8;
      skyGroup.add(a);
    }
    animated.push((t) => (auroraMat.uniforms.t.value = t));
  }
  return { group, boxes, gems, gemPos, padTex, animated, sky, skyGroup, segments };
}

let pineGeo: THREE.BufferGeometry | null = null;
function pineGeometry(): THREE.BufferGeometry {
  if (pineGeo) return pineGeo;
  const parts: THREE.BufferGeometry[] = [];
  const trunk = new THREE.CylinderGeometry(0.25, 0.35, 1.6, 5).translate(0, 0.8, 0);
  paint(trunk, 0x5b3a24);
  parts.push(trunk);
  const greens = [0x1f5a3a, 0x24704a, 0x2d8556];
  for (let i = 0; i < 3; i++) {
    const c = new THREE.ConeGeometry(2.4 - i * 0.6, 2.6, 7).translate(0, 2.2 + i * 1.5, 0);
    paint(c, greens[i]);
    parts.push(c);
    const cap = new THREE.ConeGeometry(1.3 - i * 0.35, 0.8, 7).translate(0, 3.2 + i * 1.5, 0);
    paint(cap, 0xf4f8ff);
    parts.push(cap);
  }
  pineGeo = merge(parts);
  return pineGeo;
}
function spireGeometry(): THREE.BufferGeometry {
  const a = new THREE.ConeGeometry(1.6, 6, 5).translate(0, 3, 0);
  paint(a, 0x2a1a1c);
  const b = new THREE.ConeGeometry(0.9, 2.4, 5).translate(1.2, 1.2, 0.5);
  paint(b, 0x3a2224);
  const c = new THREE.ConeGeometry(0.5, 0.6, 5).translate(0, 6.1, 0);
  paint(c, 0xff5a1a);
  return merge([a, b, c]);
}
function paint(g: THREE.BufferGeometry, color: number): void {
  C.set(color);
  const n = g.attributes.position.count;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = 0.9 + ((i * 7) % 5) * 0.04;
    cols[i * 3] = C.r * k;
    cols[i * 3 + 1] = C.g * k;
    cols[i * 3 + 2] = C.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
}
function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  for (const p0 of parts) {
    const p = p0.index ? p0.toNonIndexed() : p0;
    pos.push(...(p.attributes.position.array as Float32Array));
    col.push(...(p.attributes.color.array as Float32Array));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** a soft cloud: a cluster of fuzzy blobs */
let cloudTex: THREE.Texture | null = null;
function cloudTexture(): THREE.Texture {
  if (cloudTex) return cloudTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d')!;
  const R = rng(5);
  for (let i = 0; i < 46; i++) {
    const x = 70 + R() * 372;
    const y = 90 + R() * 90 - Math.abs(x - 256) * 0.15;
    const r = 30 + R() * 70;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const shade = 235 + Math.floor(R() * 20);
    gr.addColorStop(0, 'rgba(' + shade + ',' + shade + ',' + (shade + 5) + ',0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 512, 256);
  }
  cloudTex = new THREE.CanvasTexture(c);
  cloudTex.colorSpace = THREE.SRGBColorSpace;
  return cloudTex;
}

/** a fine snow surface: soft speckle and wind ripples, tiling */
let snowTex: THREE.Texture | null = null;
function snowTexture(): THREE.Texture {
  if (snowTex) return snowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f4f7fb';
  g.fillRect(0, 0, 256, 256);
  const R = rng(99);
  for (let i = 0; i < 2600; i++) {
    const v = 225 + Math.floor(R() * 30);
    g.fillStyle = 'rgba(' + (v - 8) + ',' + (v - 3) + ',' + (v + 10) + ',0.5)';
    g.fillRect(R() * 256, R() * 256, 1 + R() * 2, 1 + R() * 2);
  }
  g.strokeStyle = 'rgba(190,205,230,0.25)';
  for (let i = 0; i < 40; i++) {
    g.lineWidth = 1 + R() * 2;
    g.beginPath();
    const y = R() * 256;
    g.moveTo(0, y);
    for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + i) * 4);
    g.stroke();
  }
  snowTex = new THREE.CanvasTexture(c);
  snowTex.wrapS = snowTex.wrapT = THREE.RepeatWrapping;
  snowTex.colorSpace = THREE.SRGBColorSpace;
  snowTex.anisotropy = 8;
  return snowTex;
}
/** bumps for the snow's lighting (wind ripples), as a normal map */
let snowNorm: THREE.Texture | null = null;
function snowNormal(): THREE.Texture {
  if (snowNorm) return snowNorm;
  const N = 128;
  const h = new Float32Array(N * N);
  const R = rng(7);
  const waves = Array.from({ length: 6 }, () => ({ a: R() * 6.28, f: 2 + R() * 6, p: R() * 6.28, k: 0.3 + R() * 0.7 }));
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let v = 0;
      for (const w of waves) v += Math.sin(((x * Math.cos(w.a) + y * Math.sin(w.a)) / N) * 6.283 * w.f + w.p) * w.k;
      h[y * N + x] = v + (R() - 0.5) * 0.8;
    }
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)];
      const dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
      const nx = -dx * 0.25;
      const ny = -dy * 0.25;
      const l = Math.hypot(nx, ny, 1);
      const i = (y * N + x) * 4;
      data[i] = Math.round((nx / l * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round((ny / l * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round((1 / l * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  snowNorm = new THREE.DataTexture(data, N, N);
  snowNorm.wrapS = snowNorm.wrapT = THREE.RepeatWrapping;
  snowNorm.needsUpdate = true;
  return snowNorm;
}

/** a craggy mountain: a cone pushed about by ridged noise, snow on the top and on the gentler faces */
function peakGeometry(seed: number, theme: Theme): THREE.BufferGeometry {
  const R = rng(seed);
  const g = new THREE.ConeGeometry(1, 1, 28, 16);
  const p = g.attributes.position;
  const ph = [R() * 6, R() * 6, R() * 6];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    if (y > 0.499) continue;
    const a = Math.atan2(z, x);
    const ridge = Math.abs(Math.sin(a * 3 + ph[0])) * 0.22 + Math.abs(Math.sin(a * 7 + ph[1] + y * 4)) * 0.1 + Math.sin(a * 13 + ph[2] + y * 9) * 0.04;
    const k = 0.78 + ridge;
    p.setXYZ(i, x * k, y + Math.sin(a * 5 + ph[1]) * 0.03 * (0.5 - y), z * k);
  }
  g.computeVertexNormals();
  const nrm = g.attributes.normal;
  const snowC = new THREE.Color(theme.snow);
  const rockC = new THREE.Color(theme.rock ?? (theme.decor === 'lava' ? 0x3a2228 : theme.decor === 'ice' ? 0x24315e : 0x4d5868));
  const air = new THREE.Color(theme.fog);
  const cols: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const flat = nrm.getY(i);
    const snowy = y > 0.15 || flat > 0.62 ? 1 : y > -0.15 && flat > 0.45 ? 0.6 : 0.08;
    C.copy(rockC).lerp(snowC, snowy).lerp(air, 0.45);
    cols.push(C.r, C.g, C.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return g;
}

/** a boulder: a lumpy ball, sunk into the snow, with snow lying on its top */
function rockGeometry(seed: number, theme: Theme): THREE.BufferGeometry {
  const R = rng(seed);
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  const f = [R() * 3 + 1, R() * 3 + 2, R() * 6];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = 1 + Math.sin(x * f[0] + f[2]) * 0.18 + Math.sin(z * f[1] + y * 2) * 0.14 + Math.sin((x + y + z) * 5) * 0.05;
    p.setXYZ(i, x * k, y * k * (y > 0 ? 0.85 : 1), z * k);
  }
  g.computeVertexNormals();
  const nrm = g.attributes.normal;
  const rockC = new THREE.Color(theme.rock ?? (theme.decor === 'lava' ? 0x2e2022 : theme.decor === 'ice' ? 0x37476e : 0x5e5853));
  const snowC = new THREE.Color(theme.snow);
  const cols: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const up = nrm.getY(i);
    C.copy(rockC).multiplyScalar(0.85 + Math.sin(i * 1.7) * 0.15);
    if (up > 0.55) C.lerp(snowC, Math.min(1, (up - 0.55) * 4));
    cols.push(C.r, C.g, C.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return g;
}
