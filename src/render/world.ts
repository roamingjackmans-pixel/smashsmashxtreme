// Builds the 3D world for a Track: the snow (in chunks, so the camera only draws what it sees), ramps, rails, boost
// pads, item boxes, rocks, the forest / ice / lava beside the course, mountains, sky, gates and banners.
import * as THREE from 'three';
import type { Theme } from '../data/courses';
import { DS, rng, type Track } from '../game/track';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat } from './riderModel';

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
}

export function buildWorld(T: Track, theme: Theme): WorldBits {
  const group = new THREE.Group();
  const animated: ((t: number) => void)[] = [];
  const R = rng(T.course.seed + 7);

  // ---------------------------------------------------------------- the snow, in 100 m chunks
  const cols = [-60, -36, -22, -13, -7.5, -4, -2.2, -0.8];
  const inner = 12;
  const snow = new THREE.Color(theme.snow);
  const shade = new THREE.Color(theme.snowShade);
  const ground = new THREE.Color(theme.ground);
  const snowMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const CH = 40;
  for (let i0 = 0; i0 < T.n - 1; i0 += CH) {
    const i1 = Math.min(T.n - 1, i0 + CH);
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    let nc = 0;
    for (let i = i0; i <= i1; i++) {
      const s = i * DS;
      const w = T.w[i];
      const xs: number[] = [];
      for (const c of cols) xs.push(-w + c);
      for (let k = 0; k <= inner; k++) xs.push(-w + (2 * w * k) / inner);
      for (let k = cols.length - 1; k >= 0; k--) xs.push(w - cols[k]);
      nc = xs.length;
      xs.forEach((x, k) => {
        T.world(s, x, T.baseY(s, x), tmp);
        // roughen the outer slopes so they read as terrain
        const outer = Math.abs(x) > w + 3;
        const jitter = outer ? (Math.sin(i * 1.7 + k * 3.1) + Math.cos(i * 0.9 + k * 1.3)) * (Math.abs(x) - w) * 0.05 : 0;
        pos.push(tmp.x, tmp.y + jitter, tmp.z);
        if (outer) C.copy(ground).lerp(shade, 0.15 + 0.2 * Math.sin(i * 0.5 + k));
        else {
          // groomed corduroy: alternating lanes, with darker tracks worn in the middle
          const lane = k % 2 === 0 ? 0.1 : 0.02;
          const worn = Math.abs(x) < w * 0.5 ? 0.06 * (0.5 + 0.5 * Math.sin(i * 0.21 + k * 0.7)) : 0;
          C.copy(snow).lerp(shade, Math.abs(x) > w - 3 ? 0.45 : lane + worn);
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
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, snowMat);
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
    group.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })));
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
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.08, 6);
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
  const padCv = document.createElement('canvas');
  padCv.width = 64;
  padCv.height = 128;
  {
    const g = padCv.getContext('2d')!;
    g.fillStyle = '#111';
    g.fillRect(0, 0, 64, 128);
    g.fillStyle = '#' + new THREE.Color(theme.accent2).getHexString();
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      g.moveTo(4, 60 + k * 64);
      g.lineTo(32, 20 + k * 64);
      g.lineTo(60, 60 + k * 64);
      g.lineTo(60, 40 + k * 64);
      g.lineTo(32, 0 + k * 64);
      g.lineTo(4, 40 + k * 64);
      g.fill();
    }
  }
  const padTex = new THREE.CanvasTexture(padCv);
  padTex.wrapT = THREE.RepeatWrapping;
  padTex.repeat.set(1, 2);
  padTex.colorSpace = THREE.SRGBColorSpace;
  {
    const pads: THREE.BufferGeometry[] = [];
    const o = new THREE.Object3D();
    o.rotation.order = 'YXZ';
    for (const p of T.pads) {
      T.world(p.s, p.x, T.groundY(p.s, p.x) + 0.06, tmp);
      o.position.set(tmp.x, tmp.y, tmp.z);
      o.rotation.y = T.yawAt(p.s) + Math.PI;
      o.rotation.x = -Math.PI / 2 + Math.atan(T.gradeAt(p.s));
      o.updateMatrix();
      pads.push(new THREE.PlaneGeometry(3.6, 5).applyMatrix4(o.matrix));
    }
    if (pads.length) group.add(new THREE.Mesh(mergeGeometries(pads), new THREE.MeshBasicMaterial({ map: padTex, transparent: true, opacity: 0.95 })));
  }
  animated.push((t) => (padTex.offset.y = -t * 2));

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
  const decorGeo = theme.decor === 'pines' ? pineGeometry() : theme.decor === 'ice' ? new THREE.OctahedronGeometry(1, 0) : spireGeometry();
  const decorMat = theme.decor === 'ice' ? new THREE.MeshLambertMaterial({ color: theme.accent2, emissive: theme.accent2, emissiveIntensity: 0.35, flatShading: true }) : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const mats4: THREE.Matrix4[] = [];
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
      mats4.push(m);
    }
  }
  const inst = new THREE.InstancedMesh(decorGeo, decorMat, mats4.length);
  mats4.forEach((m, i) => inst.setMatrixAt(i, m));
  inst.computeBoundingSphere();
  group.add(inst);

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

  // ---------------------------------------------------------------- mountains far away
  const mtnGeo = new THREE.ConeGeometry(1, 1, 7, 3);
  {
    const p = mtnGeo.attributes.position;
    const cols2: number[] = [];
    const top = new THREE.Color(theme.snow);
    const rock = new THREE.Color(theme.decor === 'lava' ? 0x3a2228 : theme.decor === 'ice' ? 0x2a3866 : 0x56657a);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < 0.45 && y > -0.45) p.setXYZ(i, p.getX(i) * (0.9 + Math.sin(i * 7.1) * 0.12), y, p.getZ(i) * (0.9 + Math.cos(i * 3.3) * 0.12));
      C.copy(rock).lerp(top, y > 0.1 ? 1 : 0.15);
      cols2.push(C.r, C.g, C.b);
    }
    mtnGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols2, 3));
    mtnGeo.computeVertexNormals();
  }
  const mtnMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false });
  const mid = Math.floor(T.n / 2);
  const cx = T.px[mid];
  const cz = T.pz[mid];
  const cy = T.py[mid];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + R() * 0.2;
    const d = 1100 + R() * 500;
    const m = new THREE.Mesh(mtnGeo, mtnMat);
    const h = 380 + R() * 520;
    m.scale.set(260 + R() * 260, h, 260 + R() * 260);
    m.position.set(cx + Math.sin(a) * d, cy - 260 + h / 2, cz + Math.cos(a) * d);
    m.rotation.y = R() * 6;
    group.add(m);
  }
  if (theme.decor === 'lava') {
    // the volcano, smoking
    const v = new THREE.Mesh(new THREE.CylinderGeometry(60, 420, 700, 9, 1, true), mat(0x2a1414));
    const top = T.n - 1;
    v.position.set(T.px[0] - Math.sin(T.yaw[0]) * 900, T.py[0] + 120, T.pz[0] - Math.cos(T.yaw[0]) * 900);
    group.add(v);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(60, 9), new THREE.MeshBasicMaterial({ color: 0xff6a00, fog: false }));
    glow.rotation.x = -Math.PI / 2;
    glow.position.copy(v.position).add(new THREE.Vector3(0, 351, 0));
    group.add(glow);
    void top;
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
  gate(T.length, 'FINISH', 0x111111);
  const sponsors = ['FROSTBYTE COLA', 'YETI ENERGY', 'POWDER HOUND', 'BIG AIR', 'NO BRAKES', 'SMASH IT', 'GNARCADE', 'XTREME!'];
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
  return { group, boxes, gems, gemPos, padTex, animated, sky, skyGroup };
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
