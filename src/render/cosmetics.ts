// Everything in the Store, built in 3D from rounded parts (the same style as the riders): rides, headwear, clothes,
// accessories, and the power looks (what your items and your Yeti Rampage turn into). All original designs.
import * as THREE from 'three';
import type { PowerSlot } from '../data/cosmetics';
import { canvasTex, capsule, cylinder, mesh, rbox, smat, sphere } from './riderModel';

/** the joints of a rider that cosmetics hang on */
export interface Rig {
  k: number;
  ski: boolean;
  torso: THREE.Group;
  hips: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  boardG: THREE.Group;
  skin: number;
  hair: number;
}

type V3 = [number, number, number];
/** add a rounded part to a parent: geometry, colour (or material), position, scale, rotation */
function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: number | THREE.Material, pos: V3 = [0, 0, 0], scale?: V3, rot?: V3): THREE.Mesh {
  const me = mesh(geo, typeof m === 'number' ? smat(m) : m, ...pos);
  if (scale) me.scale.set(...scale);
  if (rot) me.rotation.set(...rot);
  parent.add(me);
  return me;
}
const shiny = (c: number) => smat(c, { rough: 0.2, metal: 0.85 });
const glow = (c: number, g = 0.8) => smat(c, { glow: g, rough: 0.4 });
const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');

/** a striped / patterned texture made once and shared */
function pat(key: string, draw: (g: CanvasRenderingContext2D) => void, w = 128, h = 128): THREE.Texture {
  return canvasTex('cos:' + key, w, h, draw);
}
const texMat = (key: string, draw: (g: CanvasRenderingContext2D) => void, o: { rough?: number; metal?: number } = {}) => smat(0xffffff, { map: pat(key, draw), key: 'cos:' + key, ...o });

// ------------------------------------------------------------------ rides

/** a board: deck plus kicked nose and tail, in a material */
function deck(B: THREE.Group, m: THREE.Material, w = 0.3, len = 1.5): void {
  add(B, rbox(w, 0.045, len, 0.02), m, [0, -0.11, 0]);
  for (const end of [1, -1]) add(B, rbox(w, 0.045, 0.24, 0.02), m, [0, -0.075, end * (len / 2 + 0.09)], undefined, [-end * 0.32, 0, 0]);
}
/** one ski in a material */
function ski(G: THREE.Group, m: THREE.Material, w = 0.1, len = 1.7): void {
  add(G, rbox(w, 0.035, len, 0.016), m, [0, -0.1, 0.08]);
  add(G, rbox(w, 0.035, 0.2, 0.016), m, [0, -0.07, 0.08 + len / 2 + 0.06], undefined, [-0.45, 0, 0]);
}

export const BOARD_BUILD: Record<string, (B: THREE.Group) => void> = {
  'rb-stripe': (B) => deck(B, texMat('stripe', (g) => { g.fillStyle = '#fafafa'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#e8213a'; g.fillRect(40, 0, 18, 128); g.fillStyle = '#1e40ff'; g.fillRect(70, 0, 18, 128); }, { rough: 0.3 })),
  'rb-checker': (B) => deck(B, texMat('checker', (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f4f4f4'; g.fillRect(x * 16, y * 16, 16, 16); } }, { rough: 0.3 })),
  'rb-wood': (B) => deck(B, texMat('wood', (g) => { g.fillStyle = '#a0683a'; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(70,35,10,0.45)'; for (let i = 0; i < 26; i++) { g.lineWidth = 1 + (i % 3); g.beginPath(); g.moveTo(i * 5, 0); g.bezierCurveTo(i * 5 + 8, 40, i * 5 - 6, 90, i * 5 + 4, 128); g.stroke(); } }, { rough: 0.7 })),
  'rb-camo': (B) => deck(B, texMat('acamo', (g) => { g.fillStyle = '#e9eef5'; g.fillRect(0, 0, 128, 128); const c = ['#c4ccd8', '#9aa6b8', '#ffffff']; for (let i = 0; i < 40; i++) { g.fillStyle = c[i % 3]; g.beginPath(); g.ellipse((i * 37) % 128, (i * 53) % 128, 8 + (i % 5) * 4, 5 + (i % 4) * 3, i, 0, 6.3); g.fill(); } })),
  'rb-neon': (B) => {
    deck(B, smat(0x111122, { rough: 0.3 }));
    for (const x of [-0.145, 0.145]) add(B, rbox(0.025, 0.05, 1.6, 0.01), glow(0x2ef2ff, 1.2), [x, -0.1, 0]);
  },
  'rb-surf': (B) => {
    add(B, sphere(1), smat(0x2fc4e8, { rough: 0.25 }), [0, -0.11, 0], [0.24, 0.03, 1.05]);
    add(B, rbox(0.05, 0.05, 1.8, 0.02), smat(0xffffff), [0, -0.085, 0]);
    add(B, rbox(0.02, 0.16, 0.18, 0.01), smat(0xffffff), [0, -0.2, -0.75]);
  },
  'rb-pizza': (B) => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.25, -0.8);
    shape.lineTo(0.25, -0.8);
    shape.lineTo(0, 0.85);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.01, bevelSegments: 2 });
    add(B, geo, smat(0xf2c14e), [0, -0.09, 0], undefined, [Math.PI / 2, 0, 0]);
    add(B, rbox(0.56, 0.07, 0.1, 0.03), smat(0xc98a3c), [0, -0.08, -0.82]);
    for (const [x, z] of [[0, -0.5], [-0.08, -0.2], [0.07, 0.15], [0, 0.45], [0.1, -0.35]]) add(B, cylinder(0.05, 0.05, 0.02), smat(0xc0312b), [x, -0.06, z]);
  },
  'rb-tray': (B) => {
    add(B, rbox(0.46, 0.04, 1.25, 0.02), smat(0xd9dde3, { rough: 0.4 }), [0, -0.11, 0]);
    for (const [x, z, w, d] of [[0.22, 0, 0.03, 1.25], [-0.22, 0, 0.03, 1.25], [0, 0.61, 0.46, 0.03], [0, -0.61, 0.46, 0.03], [0, 0.2, 0.42, 0.02]] as [number, number, number, number][]) add(B, rbox(w, 0.06, d, 0.01), smat(0xc2c8cf), [x, -0.08, z]);
  },
  'rb-iron': (B) => {
    const m = texMat('ironcover', (g) => { g.fillStyle = '#f7f2e8'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#7bb3e0'; for (let y = 0; y < 128; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < 128; x += 16) g.fillRect(x, y, 8, 8); });
    add(B, rbox(0.36, 0.05, 1.5, 0.02), m, [0, -0.11, -0.05]);
    add(B, sphere(1), m, [0, -0.11, 0.7], [0.18, 0.025, 0.28]);
    for (const s of [1, -1]) add(B, cylinder(0.012, 0.012, 1.0), shiny(0xb8bec7), [0, -0.2, 0.05], undefined, [Math.PI / 2 + s * 0.25, 0, 0]);
  },
  'rb-door': (B) => {
    add(B, rbox(0.62, 0.06, 1.9, 0.02), smat(0x8a4b25, { rough: 0.6 }), [0, -0.11, 0]);
    for (const z of [-0.45, 0.45]) add(B, rbox(0.42, 0.02, 0.62, 0.01), smat(0x6f3a1c), [0, -0.075, z]);
    add(B, sphere(0.04), shiny(0xd9b13b), [0.24, -0.06, 0.1]);
  },
  'rb-bacon': (B) => {
    const m = texMat('bacon', (g) => { g.fillStyle = '#b5332a'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#f2c3a6'; g.fillRect(30, 0, 16, 128); g.fillRect(80, 0, 10, 128); g.fillStyle = '#7d1b17'; g.fillRect(56, 0, 8, 128); }, { rough: 0.5 });
    for (let i = 0; i < 6; i++) add(B, rbox(0.34, 0.04, 0.3, 0.015), m, [0, -0.1 + (i % 2 ? 0.04 : 0), -0.75 + i * 0.3], undefined, [(i % 2 ? 1 : -1) * 0.25, 0, 0]);
  },
  'rb-gold': (B) => {
    const geo = new THREE.CylinderGeometry(0.24, 0.32, 0.12, 4, 1);
    geo.rotateY(Math.PI / 4);
    add(B, geo, shiny(0xf2c230), [0, -0.12, 0], [1, 1, 4.6]);
  },
};

export const SKI_BUILD: Record<string, (G: THREE.Group) => void> = {
  'rs-stripe': (G) => ski(G, texMat('skistripe', (g) => { g.fillStyle = '#fafafa'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#e8213a'; g.fillRect(50, 0, 28, 128); }, { rough: 0.3 })),
  'rs-wood': (G) => ski(G, texMat('wood2', (g) => { g.fillStyle = '#b07a46'; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(70,35,10,0.4)'; for (let i = 0; i < 20; i++) { g.beginPath(); g.moveTo(i * 7, 0); g.lineTo(i * 7 + 6, 128); g.stroke(); } }, { rough: 0.7 })),
  'rs-neon': (G) => {
    ski(G, smat(0x111122, { rough: 0.3 }));
    add(G, rbox(0.03, 0.04, 1.7, 0.01), glow(0xff2bd0, 1.2), [0, -0.09, 0.08]);
  },
  'rs-water': (G) => {
    ski(G, smat(0xffd23f, { rough: 0.25 }), 0.2, 1.6);
    add(G, rbox(0.02, 0.14, 0.2, 0.01), smat(0x222222), [0, -0.19, -0.5]);
  },
  'rs-ruler': (G) => ski(G, texMat('ruler', (g) => { g.fillStyle = '#f5d33a'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#222'; for (let y = 0; y < 128; y += 4) g.fillRect(0, y, y % 16 === 0 ? 40 : 20, 1); }, { rough: 0.4 }), 0.12, 1.75),
  'rs-pencil': (G) => {
    const body = add(G, new THREE.CylinderGeometry(0.06, 0.06, 1.45, 6), smat(0xf2b705, { rough: 0.5 }), [0, -0.09, -0.05], undefined, [Math.PI / 2, 0, 0]);
    void body;
    add(G, new THREE.ConeGeometry(0.06, 0.22, 6), smat(0xe8c39e), [0, -0.09, 0.78], undefined, [Math.PI / 2, 0, 0]);
    add(G, new THREE.ConeGeometry(0.02, 0.07, 6), smat(0x333333), [0, -0.09, 0.9], undefined, [Math.PI / 2, 0, 0]);
    add(G, cylinder(0.062, 0.062, 0.12), smat(0xf28aa6), [0, -0.09, -0.82], undefined, [Math.PI / 2, 0, 0]);
  },
  'rs-hockey': (G) => {
    add(G, rbox(0.06, 0.05, 1.45, 0.015), smat(0x8a5a2b, { rough: 0.6 }), [0, -0.1, -0.1]);
    add(G, rbox(0.08, 0.05, 0.4, 0.015), smat(0x111111), [0, -0.03, 0.72], undefined, [-0.6, 0, 0]);
  },
  'rs-candy': (G) => {
    add(G, cylinder(0.045, 0.045, 1.5), texMat('candy', (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#e0152d'; for (let i = -128; i < 256; i += 24) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 12, 0); g.lineTo(i + 140, 128); g.lineTo(i + 128, 128); g.fill(); } }), [0, -0.09, 0], undefined, [Math.PI / 2, 0, 0]);
    add(G, new THREE.TorusGeometry(0.12, 0.045, 8, 16, Math.PI), smat(0xe0152d), [0, 0.03, 0.75], undefined, [0, Math.PI / 2, 0]);
  },
  'rs-carrot': (G) => {
    add(G, new THREE.ConeGeometry(0.08, 1.6, 10), smat(0xf07a1a, { rough: 0.6 }), [0, -0.09, 0.15], undefined, [Math.PI / 2, 0, 0]);
    for (const a of [-0.4, 0, 0.4]) add(G, capsule(0.025, 0.25), smat(0x3c9a3c), [Math.sin(a) * 0.1, -0.02, -0.75], undefined, [-1.2, a, 0]);
  },
  'rs-baguette': (G) => {
    add(G, capsule(0.075, 1.5), smat(0xd99a4e, { rough: 0.8 }), [0, -0.09, 0.05], [1, 1, 0.75], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 4; i++) add(G, rbox(0.1, 0.012, 0.05, 0.005), smat(0xf2d29b), [0, -0.035, -0.45 + i * 0.3], undefined, [0, 0.5, 0]);
  },
  'rs-fries': (G) => {
    for (const [x, y, z] of [[-0.035, 0, 0], [0.035, 0, 0.06], [0, 0.04, -0.05]]) add(G, rbox(0.06, 0.06, 1.65, 0.01), smat(0xf6c544, { rough: 0.7 }), [x, -0.09 + y, z]);
    add(G, rbox(0.12, 0.03, 0.15, 0.01), smat(0xd9201c), [0, -0.03, 0.85]);
  },
  'rs-gold': (G) => ski(G, shiny(0xf2c230)),
};

// ------------------------------------------------------------------ headwear (the head is a ~0.16 sphere, face +z)

export const HEAD_BUILD: Record<string, (H: THREE.Group, rig: Rig) => void> = {
  'h-bobble': (H) => {
    add(H, sphere(1), smat(0xe63946, { rough: 0.9 }), [0, 0.075, 0], [0.172, 0.15, 0.175]);
    add(H, new THREE.TorusGeometry(0.155, 0.032, 8, 20), smat(0xffffff, { rough: 0.9 }), [0, 0.065, 0], undefined, [Math.PI / 2, 0, 0]);
    add(H, sphere(0.085), smat(0xffffff, { rough: 1 }), [0, 0.27, 0]);
  },
  'h-trucker': (H) => {
    add(H, sphere(1), smat(0x1d3557), [0, 0.09, 0], [0.17, 0.11, 0.17]);
    add(H, sphere(1), smat(0xffffff), [0, 0.1, 0.07], [0.15, 0.1, 0.12]);
    add(H, rbox(0.22, 0.02, 0.16, 0.008), smat(0x1d3557), [0, 0.09, 0.19]);
  },
  'h-back': (H) => {
    add(H, sphere(1), smat(0x2a9d8f), [0, 0.085, 0], [0.168, 0.11, 0.17]);
    add(H, rbox(0.2, 0.02, 0.14, 0.008), smat(0x2a9d8f), [0, 0.08, -0.18]);
  },
  'h-earmuff': (H, r) => {
    add(H, sphere(1), smat(r.hair, { rough: 0.9 }), [0, 0.06, 0], [0.165, 0.12, 0.168]);
    add(H, new THREE.TorusGeometry(0.17, 0.015, 6, 20, Math.PI), smat(0x333333), [0, 0.02, 0], undefined, [0, Math.PI / 2, 0]);
    for (const x of [-0.17, 0.17]) add(H, sphere(0.07), smat(0xff8fc7, { rough: 1 }), [x, 0, 0], [0.6, 1, 1]);
  },
  'h-band': (H, r) => {
    add(H, sphere(1), smat(r.hair, { rough: 0.9 }), [0, 0.06, -0.01], [0.17, 0.13, 0.172]);
    add(H, new THREE.TorusGeometry(0.162, 0.022, 6, 22), smat(0xff4f9a), [0, 0.08, 0], undefined, [Math.PI / 2, 0, 0]);
  },
  'h-bucket': (H) => {
    add(H, cylinder(0.15, 0.17, 0.13), smat(0xc9b37a, { rough: 0.9 }), [0, 0.13, 0]);
    add(H, cylinder(0.25, 0.25, 0.015), smat(0xc9b37a, { rough: 0.9 }), [0, 0.07, 0], undefined, [-0.12, 0, 0]);
  },
  'h-cowboy': (H) => {
    add(H, cylinder(0.11, 0.15, 0.17), smat(0x8b5a2b), [0, 0.17, 0]);
    add(H, cylinder(0.3, 0.3, 0.02), smat(0x8b5a2b), [0, 0.08, 0], [1, 1, 0.85]);
    add(H, cylinder(0.152, 0.152, 0.03), smat(0x3a2414), [0, 0.11, 0]);
  },
  'h-top': (H) => {
    add(H, cylinder(0.13, 0.13, 0.32), smat(0x15151a, { rough: 0.4 }), [0, 0.26, 0]);
    add(H, cylinder(0.24, 0.24, 0.02), smat(0x15151a, { rough: 0.4 }), [0, 0.1, 0]);
    add(H, cylinder(0.133, 0.133, 0.05), smat(0xb3122e), [0, 0.14, 0]);
  },
  'h-viking': (H) => {
    add(H, sphere(1), shiny(0x9aa4ad), [0, 0.07, 0], [0.18, 0.16, 0.19]);
    for (const s of [-1, 1]) add(H, new THREE.ConeGeometry(0.045, 0.24, 10), smat(0xf3ead8), [s * 0.2, 0.15, 0], undefined, [0, 0, -s * 0.9]);
  },
  'h-cat': (H) => {
    add(H, sphere(1), smat(0xff9ec7, { rough: 0.35 }), [0, 0.07, -0.005], [0.185, 0.17, 0.2]);
    for (const s of [-1, 1]) {
      add(H, new THREE.ConeGeometry(0.065, 0.13, 4), smat(0xff9ec7, { rough: 0.35 }), [s * 0.1, 0.22, 0], undefined, [0, 0.78, -s * 0.3]);
      add(H, new THREE.ConeGeometry(0.035, 0.08, 4), smat(0xffffff), [s * 0.1, 0.215, 0.015], undefined, [0, 0.78, -s * 0.3]);
    }
  },
  'h-bunny': (H, r) => {
    add(H, sphere(1), smat(r.hair, { rough: 0.9 }), [0, 0.06, 0], [0.165, 0.12, 0.168]);
    for (const s of [-1, 1]) add(H, capsule(0.04, 0.25), smat(0xffffff, { rough: 1 }), [s * 0.07, 0.32, -0.02], [1, 1, 0.5], [0, 0, -s * 0.15]);
  },
  'h-chef': (H) => {
    add(H, cylinder(0.15, 0.15, 0.12), smat(0xffffff, { rough: 0.9 }), [0, 0.13, 0]);
    add(H, sphere(1), smat(0xffffff, { rough: 0.9 }), [0, 0.27, 0], [0.22, 0.13, 0.22]);
  },
  'h-pirate': (H) => {
    add(H, sphere(1), smat(0x1b1b1f), [0, 0.1, 0], [0.18, 0.1, 0.18]);
    add(H, cylinder(0.32, 0.26, 0.05, false), smat(0x1b1b1f), [0, 0.14, 0], [1, 1, 0.55]);
    add(H, sphere(0.04), smat(0xffffff), [0, 0.17, 0.15]);
  },
  'h-party': (H) => {
    add(H, new THREE.ConeGeometry(0.13, 0.36, 16), texMat('party', (g) => { g.fillStyle = '#7b2ff7'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#ffe14d'; for (let i = 0; i < 30; i++) { g.beginPath(); g.arc((i * 41) % 128, (i * 23) % 128, 5, 0, 6.3); g.fill(); } }), [0, 0.3, 0]);
    add(H, sphere(0.04), smat(0xff2d75), [0, 0.49, 0]);
  },
  'h-propeller': (H) => {
    add(H, sphere(1), texMat('prop', (g) => { const c = ['#e63946', '#ffd23f', '#2ec4b6', '#3a86ff']; for (let i = 0; i < 4; i++) { g.fillStyle = c[i]; g.fillRect(i * 32, 0, 32, 128); } }), [0, 0.085, 0], [0.17, 0.12, 0.17]);
    const p = new THREE.Group();
    p.position.y = 0.24;
    p.name = 'spinner';
    add(p, cylinder(0.01, 0.01, 0.06), smat(0x333333), [0, -0.03, 0]);
    add(p, rbox(0.34, 0.01, 0.05, 0.005), smat(0xe63946), [0, 0, 0]);
    H.add(p);
  },
  'h-mohawk': (H) => {
    add(H, sphere(1), smat(0x111111, { rough: 0.3 }), [0, 0.065, -0.01], [0.185, 0.17, 0.2]);
    for (let i = 0; i < 7; i++) add(H, new THREE.ConeGeometry(0.035, 0.16, 6), glow(0xff2bd0, 0.5), [0, 0.22 + Math.sin((i / 6) * Math.PI) * 0.03, -0.17 + i * 0.055], undefined, [0.15 - i * 0.05, 0, 0]);
  },
  'h-cone': (H) => {
    add(H, new THREE.ConeGeometry(0.16, 0.5, 18), smat(0xff6a13, { rough: 0.5 }), [0, 0.32, 0]);
    add(H, cylinder(0.11, 0.13, 0.06), smat(0xffffff), [0, 0.28, 0]);
    add(H, rbox(0.34, 0.03, 0.34, 0.01), smat(0xff6a13), [0, 0.08, 0]);
  },
  'h-wizard': (H) => {
    add(H, new THREE.ConeGeometry(0.17, 0.55, 18), texMat('wizard', (g) => { g.fillStyle = '#2b2d8f'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#ffe14d'; for (let i = 0; i < 18; i++) { g.font = '14px sans-serif'; g.fillText('★', (i * 37) % 120, (i * 29) % 128); } }), [0, 0.36, -0.03], undefined, [-0.15, 0, 0]);
    add(H, cylinder(0.3, 0.3, 0.02), smat(0x2b2d8f), [0, 0.1, 0]);
  },
  'h-crown': (H, r) => {
    add(H, sphere(1), smat(r.hair, { rough: 0.9 }), [0, 0.06, 0], [0.165, 0.12, 0.168]);
    add(H, cylinder(0.15, 0.15, 0.08, true), shiny(0xf2c230), [0, 0.18, 0]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(H, new THREE.ConeGeometry(0.03, 0.08, 6), shiny(0xf2c230), [Math.sin(a) * 0.15, 0.26, Math.cos(a) * 0.15]);
      add(H, sphere(0.018), glow(i % 2 ? 0xe0152d : 0x2e86ff, 0.5), [Math.sin(a) * 0.152, 0.18, Math.cos(a) * 0.152]);
    }
  },
  'h-shark': (H) => {
    add(H, sphere(1), smat(0x6f8aa3, { rough: 0.4 }), [0, 0.1, -0.03], [0.21, 0.2, 0.26]);
    add(H, new THREE.ConeGeometry(0.07, 0.2, 4), smat(0x6f8aa3), [0, 0.32, -0.08], [0.4, 1, 1], [-0.3, 0, 0]);
    for (let i = 0; i < 7; i++) add(H, new THREE.ConeGeometry(0.018, 0.05, 4), smat(0xffffff), [-0.12 + i * 0.04, 0.0, 0.2], undefined, [Math.PI, 0, 0]);
  },
  'h-fishbowl': (H) => {
    add(H, sphere(0.26), new THREE.MeshStandardMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.28, roughness: 0.05 }), [0, 0.03, 0]);
    add(H, sphere(1), smat(0x3fa7ff), [0, -0.14, 0], [0.24, 0.07, 0.24]);
    const fish = new THREE.Group();
    fish.position.set(0.12, 0.12, 0.05);
    add(fish, sphere(1), smat(0xff8c1a), [0, 0, 0], [0.04, 0.03, 0.02]);
    add(fish, new THREE.ConeGeometry(0.025, 0.04, 4), smat(0xff8c1a), [-0.05, 0, 0], undefined, [0, 0, Math.PI / 2]);
    H.add(fish);
  },
  'h-unicorn': (H) => {
    add(H, sphere(1), smat(0xffffff, { rough: 0.3 }), [0, 0.07, -0.005], [0.185, 0.17, 0.2]);
    add(H, new THREE.ConeGeometry(0.04, 0.26, 12), texMat('horn', (g) => { const c = ['#ffd6f5', '#ffe14d', '#b8f2ff']; for (let i = 0; i < 16; i++) { g.fillStyle = c[i % 3]; g.fillRect(0, i * 8, 128, 8); } }), [0, 0.3, 0.1], undefined, [0.5, 0, 0]);
    for (let i = 0; i < 5; i++) add(H, sphere(0.05), smat([0xff6ec7, 0x9b5cff, 0x4dc9ff, 0x52e08c, 0xffd23f][i]), [0, 0.18 - i * 0.04, -0.15 - i * 0.02]);
  },
  'h-disco': (H) => {
    add(H, new THREE.IcosahedronGeometry(0.22, 2), smat(0xdfe6f0, { rough: 0.05, metal: 1 }), [0, 0.04, 0]);
    add(H, rbox(0.2, 0.06, 0.05, 0.02), glow(0x7df9ff, 0.6), [0, 0.03, 0.2]);
  },
  'h-halo': (H, r) => {
    add(H, sphere(1), smat(r.hair, { rough: 0.9 }), [0, 0.06, 0], [0.165, 0.12, 0.168]);
    add(H, new THREE.TorusGeometry(0.14, 0.022, 8, 28), glow(0xffd84a, 1.4), [0, 0.32, 0], undefined, [Math.PI / 2, 0, 0]);
  },
};

// ------------------------------------------------------------------ clothes: colours, prints, and extra parts

export interface ClothesDef {
  jacket: number;
  pants: number;
  accent: number;
  print?: (g: CanvasRenderingContext2D) => void;
  pantsPrint?: (g: CanvasRenderingContext2D) => void;
  /** bare arms / forearms / thighs / shins (skin shows) */
  bare?: { upper?: boolean; fore?: boolean; thigh?: boolean; shin?: boolean };
  metal?: number;
  noHood?: boolean;
  noPack?: boolean;
  extra?: (rig: Rig) => void;
}
const stripesH = (cols: string[], h: number) => (g: CanvasRenderingContext2D) => cols.length && [...Array(Math.ceil(128 / h))].forEach((_, i) => { g.fillStyle = cols[i % cols.length]; g.fillRect(0, i * h, 128, h); });
const stripesV = (cols: string[], w: number) => (g: CanvasRenderingContext2D) => [...Array(Math.ceil(128 / w))].forEach((_, i) => { g.fillStyle = cols[i % cols.length]; g.fillRect(i * w, 0, w, 128); });
const plaid = (a: string, b: string) => (g: CanvasRenderingContext2D) => {
  g.fillStyle = a;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = b;
  g.globalAlpha = 0.75;
  for (let i = 0; i < 128; i += 32) {
    g.fillRect(i, 0, 14, 128);
    g.fillRect(0, i, 128, 14);
  }
  g.globalAlpha = 1;
};
const dots = (bg: string, fg: string[], n: number, r: number, glyph?: string) => (g: CanvasRenderingContext2D) => {
  g.fillStyle = bg;
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < n; i++) {
    g.fillStyle = fg[i % fg.length];
    const x = (i * 47) % 128;
    const y = (i * 71) % 128;
    if (glyph) {
      g.font = `${r * 2}px sans-serif`;
      g.fillText(glyph, x, y);
    } else {
      g.beginPath();
      g.arc(x, y, r, 0, 6.3);
      g.fill();
    }
  }
};
const flat = (c: string) => (g: CanvasRenderingContext2D) => {
  g.fillStyle = c;
  g.fillRect(0, 0, 128, 128);
};

export const CLOTHES_DEF: Record<string, ClothesDef> = {
  'c-navy': { jacket: 0x1d2b53, pants: 0x1d2b53, accent: 0xffffff },
  'c-track': { jacket: 0x5b2a86, pants: 0x5b2a86, accent: 0xffffff, print: (g) => { flat('#5b2a86')(g); g.fillStyle = '#fff'; for (const x of [6, 14, 22]) g.fillRect(x, 0, 4, 128); }, pantsPrint: (g) => { flat('#5b2a86')(g); g.fillStyle = '#fff'; for (const x of [56, 64, 72]) g.fillRect(x, 0, 4, 128); } },
  'c-flannel': { jacket: 0xb3202a, pants: 0x2f4f7f, accent: 0x111111, print: plaid('#b3202a', '#1a1a1a'), pantsPrint: stripesV(['#2f4f7f', '#36598c'], 4) },
  'c-80s': { jacket: 0xff2bd0, pants: 0x2ee6ff, accent: 0xffe14d, print: (g) => { flat('#ff2bd0')(g); g.fillStyle = '#2ee6ff'; g.beginPath(); g.moveTo(0, 60); g.lineTo(128, 20); g.lineTo(128, 60); g.lineTo(0, 100); g.fill(); g.fillStyle = '#ffe14d'; g.fillRect(0, 108, 128, 12); } },
  'c-tank': { jacket: 0xf4f4f4, pants: 0x3b5c94, accent: 0xdedede, bare: { upper: true, fore: true }, noHood: true, noPack: true, pantsPrint: stripesV(['#3b5c94', '#466aa5', '#33507f'], 6) },
  'c-hawaii': { jacket: 0x16a6a6, pants: 0xd8c08a, accent: 0xffffff, bare: { fore: true, shin: true }, noHood: true, print: dots('#16a6a6', ['#ff5d73', '#ffd23f', '#ffffff'], 26, 8, '✿') },
  'c-pajamas': { jacket: 0x9fc5ff, pants: 0x9fc5ff, accent: 0xffffff, noHood: true, noPack: true, print: dots('#9fc5ff', ['#ffffff', '#ffe14d'], 24, 7, '★'), pantsPrint: dots('#9fc5ff', ['#ffffff', '#ffe14d'], 24, 7, '★') },
  'c-tux': {
    jacket: 0x141418,
    pants: 0x141418,
    accent: 0xffffff,
    noHood: true,
    noPack: true,
    print: (g) => {
      flat('#141418')(g);
      g.fillStyle = '#fafafa';
      g.beginPath();
      g.moveTo(44, 0);
      g.lineTo(84, 0);
      g.lineTo(64, 80);
      g.fill();
    },
    extra: (r) => add(r.torso, sphere(1), smat(0xc0122b), [0, 0.6 * r.k, 0.16 * r.k], [0.07, 0.035, 0.03]),
  },
  'c-70s': { jacket: 0xe07a1f, pants: 0xe07a1f, accent: 0x6b3b1f, noHood: true, noPack: true, print: stripesH(['#e07a1f', '#f2c14e', '#6b3b1f', '#c2502a'], 12), pantsPrint: stripesH(['#e07a1f', '#f2c14e', '#6b3b1f', '#c2502a'], 12), extra: (r) => flares(r, 0xe07a1f) },
  'c-ref': { jacket: 0xffffff, pants: 0x111111, accent: 0x111111, noHood: true, print: stripesV(['#ffffff', '#111111'], 12) },
  'c-zebra': { jacket: 0xffffff, pants: 0xffffff, accent: 0x111111, print: zebra, pantsPrint: zebra },
  'c-swim': { jacket: 0x00b4d8, pants: 0x00b4d8, accent: 0xffd23f, bare: { upper: true, fore: true, thigh: true, shin: true }, noHood: true, noPack: true, print: (g) => { flat('#00b4d8')(g); g.fillStyle = '#ffd23f'; for (let i = 0; i < 6; i++) g.fillRect(0, i * 22, 128, 6); } },
  'c-chef': { jacket: 0xfafafa, pants: 0x222222, accent: 0x222222, noHood: true, noPack: true, print: dots('#fafafa', ['#222'], 8, 3), pantsPrint: (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#222' : '#eee'; g.fillRect(x * 16, y * 16, 16, 16); } } },
  'c-astro': {
    jacket: 0xf1f3f6,
    pants: 0xf1f3f6,
    accent: 0xff6a13,
    noHood: true,
    noPack: true,
    extra: (r) => {
      add(r.torso, rbox(0.38 * r.k, 0.5 * r.k, 0.18 * r.k, 0.06), smat(0xdfe3ea), [0, 0.36 * r.k, -0.22 * r.k]);
      add(r.torso, rbox(0.16 * r.k, 0.12 * r.k, 0.04, 0.02), smat(0x3a86ff, { glow: 0.3 }), [0, 0.42 * r.k, 0.17 * r.k]);
    },
  },
  'c-knight': {
    jacket: 0xaab2bc,
    pants: 0x8e969f,
    accent: 0xc9a227,
    metal: 0.85,
    noHood: true,
    noPack: true,
    extra: (r) => {
      for (const s of [-1, 1]) add(r.torso, sphere(1), shiny(0xaab2bc), [s * 0.27 * r.k, 0.56 * r.k, 0], [0.13 * r.k, 0.09 * r.k, 0.13 * r.k]);
      add(r.hips, cylinder(0.22 * r.k, 0.27 * r.k, 0.18, true), shiny(0x8e969f), [0, -0.06, 0]);
    },
  },
  'c-skeleton': { jacket: 0x111111, pants: 0x111111, accent: 0xffffff, noHood: true, noPack: true, print: (g) => { flat('#111')(g); g.fillStyle = '#f2f2f2'; g.fillRect(60, 0, 8, 128); for (let y = 12; y < 100; y += 16) { g.fillRect(28, y, 72, 6); } }, pantsPrint: (g) => { flat('#111')(g); g.fillStyle = '#f2f2f2'; g.fillRect(56, 0, 16, 128); } },
  'c-banana': {
    jacket: 0xffe135,
    pants: 0xffe135,
    accent: 0x6b4a1f,
    noHood: true,
    noPack: true,
    extra: (r) => {
      add(r.torso, capsule(0.27 * r.k, 0.75 * r.k), smat(0xffe135, { rough: 0.6 }), [0, 0.55 * r.k, -0.06 * r.k], [1, 1, 0.8]);
      add(r.torso, capsule(0.04, 0.1), smat(0x6b4a1f), [0, 1.18 * r.k, -0.06 * r.k]);
    },
  },
  'c-hotdog': {
    jacket: 0xb5452a,
    pants: 0xb5452a,
    accent: 0xffd23f,
    noHood: true,
    noPack: true,
    extra: (r) => {
      for (const z of [-1, 1]) add(r.torso, capsule(0.12 * r.k, 0.75 * r.k), smat(0xe0a75e, { rough: 0.8 }), [0, 0.42 * r.k, z * 0.2 * r.k], [1.3, 1, 0.8]);
      for (let i = 0; i < 6; i++) add(r.torso, rbox(0.05, 0.12 * r.k, 0.03, 0.01), smat(0xffd23f), [(i % 2 ? 0.06 : -0.06) * r.k, (0.1 + i * 0.1) * r.k, 0.17 * r.k], undefined, [0, 0, i % 2 ? 0.7 : -0.7]);
    },
  },
  'c-rocknroll': {
    jacket: 0xfbfbfb,
    pants: 0xfbfbfb,
    accent: 0xe8b923,
    noHood: true,
    noPack: true,
    print: (g) => { flat('#fbfbfb')(g); g.fillStyle = '#e8b923'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc((i * 29) % 128, (i * 53) % 128, 3, 0, 6.3); g.fill(); } g.fillStyle = '#c62f3a'; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc((i * 61) % 128, (i * 37) % 128, 2.5, 0, 6.3); g.fill(); } },
    pantsPrint: (g) => { flat('#fbfbfb')(g); g.fillStyle = '#e8b923'; g.fillRect(58, 0, 12, 128); },
    extra: (r) => {
      // the big upright collar, a gold belt, flared legs
      add(r.torso, rbox(0.4 * r.k, 0.2 * r.k, 0.06, 0.03), smat(0xfbfbfb), [0, 0.68 * r.k, -0.13 * r.k], undefined, [-0.3, 0, 0]);
      add(r.torso, rbox(0.48 * r.k, 0.07, 0.33 * r.k, 0.03), shiny(0xe8b923), [0, 0.07 * r.k, 0]);
      add(r.torso, sphere(0.05), shiny(0xe8b923), [0, 0.07 * r.k, 0.17 * r.k], [1.4, 1, 0.6]);
      flares(r, 0xfbfbfb);
    },
  },
  'c-dino': {
    jacket: 0x4caf50,
    pants: 0x4caf50,
    accent: 0xffd23f,
    noHood: true,
    noPack: true,
    print: (g) => { flat('#4caf50')(g); g.fillStyle = '#c8e6c9'; g.fillRect(40, 0, 48, 128); },
    extra: (r) => {
      for (let i = 0; i < 6; i++) add(r.torso, new THREE.ConeGeometry(0.04, 0.11, 6), smat(0xffd23f), [0, (0.1 + i * 0.1) * r.k, -0.17 * r.k], undefined, [-1.3, 0, 0]);
      add(r.hips, new THREE.ConeGeometry(0.1, 0.55, 10), smat(0x4caf50), [0, -0.05, -0.35], undefined, [-1.9, 0, 0]);
    },
  },
  'c-gold': { jacket: 0xf2c230, pants: 0xf2c230, accent: 0xffffff, metal: 0.9 },
  'c-chicken': {
    jacket: 0xfdfdfd,
    pants: 0xf28c28,
    accent: 0xe0152d,
    noHood: true,
    noPack: true,
    extra: (r) => {
      // an inflatable chicken all round the body, the rider's head poking out of the chest, chicken head on top
      add(r.torso, sphere(0.42 * r.k), smat(0xfdfdfd, { rough: 0.25 }), [0, 0.4 * r.k, -0.05 * r.k], [1, 1.1, 1.05]);
      add(r.torso, sphere(0.16 * r.k), smat(0xfdfdfd, { rough: 0.25 }), [0, 1.05 * r.k, -0.02 * r.k]);
      add(r.torso, new THREE.ConeGeometry(0.05 * r.k, 0.14 * r.k, 8), smat(0xf2a41f), [0, 1.03 * r.k, 0.18 * r.k], undefined, [Math.PI / 2, 0, 0]);
      add(r.torso, sphere(0.06 * r.k), smat(0xe0152d), [0, 1.2 * r.k, 0], [0.5, 1, 1.4]);
      for (const x of [-0.06, 0.06]) add(r.torso, sphere(0.022 * r.k), smat(0x111111), [x * r.k, 1.09 * r.k, 0.13 * r.k]);
      for (const s of [-1, 1]) add(r.torso, sphere(0.2 * r.k), smat(0xfdfdfd, { rough: 0.25 }), [s * 0.4 * r.k, 0.45 * r.k, -0.05 * r.k], [0.35, 0.8, 0.9], [0, 0, s * 0.5]);
    },
  },
};
function zebra(g: CanvasRenderingContext2D): void {
  flat('#fafafa')(g);
  g.fillStyle = '#111';
  for (let i = 0; i < 9; i++) {
    g.beginPath();
    const y = i * 15;
    g.moveTo(0, y);
    g.quadraticCurveTo(64, y + 14, 128, y - 4);
    g.lineTo(128, y + 4);
    g.quadraticCurveTo(64, y + 22, 0, y + 7);
    g.fill();
  }
}
/** flared trouser bottoms over the boots */
function flares(r: Rig, color: number): void {
  r.hips.traverse((o) => {
    if (o.name === 'shin') add(o, cylinder(0.08 * r.k, 0.14 * r.k, 0.16, true), smat(color), [0, -0.38 * r.k, 0]);
  });
}

// ------------------------------------------------------------------ accessories

export const ACC_BUILD: Record<string, (r: Rig) => void> = {
  'a-scarf': (r) => {
    const m = texMat('scarf', stripesH(['#e63946', '#ffffff', '#1d3557'], 16));
    add(r.torso, new THREE.TorusGeometry(0.11 * r.k, 0.05 * r.k, 8, 18), m, [0, 0.62 * r.k, 0], undefined, [Math.PI / 2, 0, 0]);
    add(r.torso, rbox(0.09, 0.42 * r.k, 0.03, 0.01), m, [0.08 * r.k, 0.42 * r.k, -0.19 * r.k], undefined, [0.35, 0, 0.1]);
  },
  'a-bowtie': (r) => {
    for (const s of [-1, 1]) add(r.torso, new THREE.ConeGeometry(0.045, 0.08, 4), smat(0xe0152d), [s * 0.04, 0.6 * r.k, 0.16 * r.k], undefined, [0, 0, s * Math.PI / 2]);
  },
  'a-fanny': (r) => {
    add(r.hips, rbox(0.26 * r.k, 0.11, 0.08, 0.04), smat(0x7b2ff7), [0, 0.02, 0.15 * r.k]);
    add(r.hips, new THREE.TorusGeometry(0.2 * r.k, 0.012, 6, 24), smat(0x222222), [0, 0.04, 0], [1, 1, 0.7], [Math.PI / 2, 0, 0]);
  },
  'a-chain': (r) => {
    add(r.torso, new THREE.TorusGeometry(0.13 * r.k, 0.018, 8, 24), shiny(0xf2c230), [0, 0.5 * r.k, 0.08 * r.k], [1, 1.3, 1], [1.1, 0, 0]);
  },
  'a-pack': (r) => {
    add(r.torso, rbox(0.36 * r.k, 0.5 * r.k, 0.2 * r.k, 0.08), smat(0xe07a1f), [0, 0.35 * r.k, -0.27 * r.k]);
    add(r.torso, capsule(0.05, 0.3 * r.k), smat(0x3c8d3c), [0, 0.64 * r.k, -0.27 * r.k], undefined, [0, 0, Math.PI / 2]);
  },
  'a-sunnies': (r) => {
    for (const s of [-1, 1]) add(r.head, cylinder(0.075, 0.075, 0.02), smat(0x111111, { rough: 0.1, metal: 0.4 }), [s * 0.08, 0.04, 0.17], undefined, [Math.PI / 2, 0, 0]);
    add(r.head, rbox(0.06, 0.015, 0.015, 0.005), smat(0xff2d75), [0, 0.05, 0.17]);
  },
  'a-clock': (r) => {
    add(r.torso, new THREE.TorusGeometry(0.13 * r.k, 0.015, 8, 24), shiny(0xf2c230), [0, 0.5 * r.k, 0.08 * r.k], [1, 1.4, 1], [1.1, 0, 0]);
    add(r.torso, cylinder(0.12, 0.12, 0.04), shiny(0xf2c230), [0, 0.27 * r.k, 0.2 * r.k], undefined, [Math.PI / 2, 0, 0]);
    add(r.torso, cylinder(0.1, 0.1, 0.045), texMat('clockface', (g) => { flat('#fffdf2')(g); g.fillStyle = '#222'; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.fillRect(64 + Math.sin(a) * 50 - 3, 64 - Math.cos(a) * 50 - 3, 6, 6); } g.fillRect(62, 24, 4, 42); g.fillRect(62, 62, 30, 4); }), [0, 0.27 * r.k, 0.21 * r.k], undefined, [Math.PI / 2, 0, 0]);
  },
  'a-cape': (r) => {
    const c = add(r.torso, new THREE.PlaneGeometry(0.55 * r.k, 0.95 * r.k, 1, 4), new THREE.MeshStandardMaterial({ color: 0xc0122b, side: THREE.DoubleSide, roughness: 0.6 }), [0, 0.2 * r.k, -0.2 * r.k], undefined, [0.25, 0, 0]);
    c.name = 'flap';
  },
  'a-tutu': (r) => {
    add(r.hips, cylinder(0.2 * r.k, 0.42 * r.k, 0.14, true), new THREE.MeshStandardMaterial({ color: 0xffa6d9, side: THREE.DoubleSide, roughness: 0.9, transparent: true, opacity: 0.92 }), [0, -0.02, 0]);
  },
  'a-gopro': (r) => {
    add(r.torso, rbox(0.3 * r.k, 0.4 * r.k, 0.14 * r.k, 0.06), smat(0x2a2d33), [0, 0.35 * r.k, -0.23 * r.k]);
    add(r.torso, cylinder(0.012, 0.012, 1.3), shiny(0x9aa4ad), [0.08, 1.0 * r.k, -0.45 * r.k], undefined, [-0.5, 0, 0]);
    add(r.torso, rbox(0.07, 0.05, 0.05, 0.01), smat(0x111111), [0.08, 1.55 * r.k, -0.8 * r.k]);
    add(r.torso, sphere(0.015), glow(0xff2020, 1), [0.08, 1.58 * r.k, -0.77 * r.k]);
  },
  'a-boombox': (r) => {
    add(r.armR, rbox(0.32, 0.18, 0.1, 0.03), smat(0x222222), [0.05, 0.08, 0]);
    for (const x of [-0.07, 0.17]) add(r.armR, cylinder(0.055, 0.055, 0.02), smat(0x777777), [x, 0.08, 0.05], undefined, [Math.PI / 2, 0, 0]);
  },
  'a-balloon': (r) => {
    add(r.torso, cylinder(0.003, 0.003, 1.2), smat(0xffffff), [0.1, 1.15 * r.k, -0.2 * r.k]);
    add(r.torso, sphere(0.2), smat(0xff2d75, { rough: 0.2 }), [0.1, 1.85 * r.k, -0.2 * r.k], [1, 1.2, 1]).name = 'bob';
  },
  'a-parrot': (r) => {
    const p = new THREE.Group();
    p.position.set(0.26 * r.k, 0.66 * r.k, 0);
    add(p, capsule(0.05, 0.12), smat(0x2ecc40), [0, 0.06, 0], undefined, [0.3, 0, 0]);
    add(p, sphere(0.05), smat(0xe0152d), [0, 0.17, 0.03]);
    add(p, new THREE.ConeGeometry(0.02, 0.05, 6), smat(0xffd23f), [0, 0.16, 0.08], undefined, [Math.PI / 2, 0, 0]);
    add(p, rbox(0.03, 0.15, 0.02, 0.01), smat(0x3a86ff), [0, -0.04, -0.06], undefined, [0.4, 0, 0]);
    r.torso.add(p);
  },
  'a-flag': (r) => {
    add(r.torso, cylinder(0.012, 0.012, 1.5), smat(0x8a5a2b), [-0.12, 0.9 * r.k, -0.22 * r.k]);
    add(r.torso, new THREE.PlaneGeometry(0.5, 0.32), new THREE.MeshStandardMaterial({ color: 0xff2d75, side: THREE.DoubleSide }), [-0.12 - 0.25, 1.5 * r.k, -0.22 * r.k]).name = 'flap';
  },
  'a-float': (r) => {
    add(r.hips, new THREE.TorusGeometry(0.3 * r.k, 0.09 * r.k, 10, 24), texMat('float', (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ff3b3b'; g.fillRect(i * 16, 0, 16, 128); } }, { rough: 0.25 }), [0, 0.05, 0], undefined, [Math.PI / 2, 0, 0]);
  },
  'a-tail': (r) => {
    add(r.hips, new THREE.ConeGeometry(0.12, 0.7, 12), smat(0x4caf50), [0, -0.05, -0.42], undefined, [-1.95, 0, 0]);
    for (let i = 0; i < 4; i++) add(r.hips, new THREE.ConeGeometry(0.035, 0.08, 6), smat(0xffd23f), [0, 0.04 - i * 0.03, -0.22 - i * 0.14], undefined, [-0.6, 0, 0]);
  },
  'a-angel': (r) => wings(r, 0xffffff, 'feather'),
  'a-bat': (r) => wings(r, 0x2b1d35, 'bat'),
  'a-butterfly': (r) => wings(r, 0xff8c1a, 'butterfly'),
  'a-snorkel': (r) => {
    add(r.head, rbox(0.3, 0.12, 0.05, 0.04), new THREE.MeshStandardMaterial({ color: 0x9be7ff, transparent: true, opacity: 0.5 }), [0, 0.04, 0.17]);
    add(r.head, capsule(0.02, 0.32), smat(0xffd23f), [0.17, 0.2, 0.05]);
    for (const leg of ['footL', 'footR']) r.hips.traverse((o) => o.name === leg && add(o, rbox(0.2, 0.02, 0.4, 0.01), smat(0x3a86ff), [0, -0.06, 0.18]));
  },
  'a-jetpack': (r) => {
    for (const x of [-0.09, 0.09]) {
      add(r.torso, capsule(0.075 * r.k, 0.3 * r.k), shiny(0xc2c8cf), [x * r.k, 0.38 * r.k, -0.24 * r.k]);
      add(r.torso, new THREE.ConeGeometry(0.06, 0.25, 10), glow(0xff7a1a, 1.5), [x * r.k, 0.05 * r.k, -0.24 * r.k], undefined, [Math.PI, 0, 0]).name = 'flame';
    }
  },
  'a-trophy': (r) => {
    const t = new THREE.Group();
    t.position.set(0, -0.36 * r.k, 0.08);
    add(t, cylinder(0.12, 0.06, 0.2), shiny(0xf2c230), [0, 0.22, 0]);
    add(t, cylinder(0.03, 0.03, 0.12), shiny(0xf2c230), [0, 0.06, 0]);
    add(t, rbox(0.14, 0.05, 0.14, 0.01), smat(0x2a2d33), [0, -0.02, 0]);
    for (const s of [-1, 1]) add(t, new THREE.TorusGeometry(0.06, 0.012, 6, 12, Math.PI), shiny(0xf2c230), [s * 0.12, 0.24, 0], undefined, [0, 0, -s * Math.PI / 2]);
    r.armL.children[0]?.add(t);
  },
};
function wings(r: Rig, color: number, style: 'feather' | 'bat' | 'butterfly'): void {
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(s * 0.08 * r.k, 0.45 * r.k, -0.18 * r.k);
    w.rotation.set(0, -s * 0.4, s * 0.25);
    w.name = 'wing' + s;
    if (style === 'butterfly') {
      add(w, sphere(1), texMat('bfly', (g) => { flat('#ff8c1a')(g); g.fillStyle = '#111'; g.fillRect(0, 0, 128, 10); g.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(20 + i * 18, 24, 6, 0, 6.3); g.fill(); } }), [s * 0.3, 0.1, 0], [0.3, 0.26, 0.02]);
      add(w, sphere(1), smat(0x9b5cff), [s * 0.22, -0.2, 0], [0.2, 0.16, 0.02]);
    } else {
      for (let i = 0; i < 4; i++) add(w, rbox(0.5 - i * 0.08, 0.1, 0.02, 0.02), smat(color, { rough: style === 'bat' ? 0.4 : 0.9 }), [s * (0.25 - i * 0.02), 0.18 - i * 0.11, 0], undefined, [0, 0, s * (0.2 + i * 0.12)]);
    }
    r.torso.add(w);
  }
}

// ------------------------------------------------------------------ power looks

const ball = (c: number, o: { rough?: number; metal?: number; glow?: number } = {}) => new THREE.Mesh(sphere(1), smat(c, o));
/** a snowball (radius ~0.45) in its chosen look */
export function snowballLook(id?: string): THREE.Object3D {
  const g = new THREE.Group();
  if (id === 'p-ducks') {
    add(g, sphere(0.42), smat(0xffd23f, { rough: 0.3 }), [0, 0, 0], [1, 0.85, 1.1]);
    add(g, sphere(0.25), smat(0xffd23f, { rough: 0.3 }), [0, 0.35, 0.2]);
    add(g, new THREE.ConeGeometry(0.09, 0.2, 8), smat(0xff8c1a), [0, 0.33, 0.48], undefined, [Math.PI / 2, 0, 0]);
  } else if (id === 'p-pies') {
    add(g, cylinder(0.45, 0.38, 0.16), smat(0xd99a4e), [0, -0.05, 0]);
    add(g, sphere(1), smat(0xfffaf0, { rough: 0.6 }), [0, 0.06, 0], [0.42, 0.18, 0.42]);
    add(g, sphere(0.08), smat(0xc0122b), [0, 0.22, 0]);
  } else if (id === 'p-melons') {
    add(g, sphere(1), texMat('melon', stripesV(['#2e7d32', '#81c784'], 10)), [0, 0, 0], [0.5, 0.42, 0.42]);
  } else if (id === 'p-bowling') {
    add(g, sphere(0.45), smat(0x1b1b3a, { rough: 0.1, metal: 0.3 }));
    for (const [x, y] of [[-0.1, 0.25], [0.1, 0.25], [0, 0.1]]) add(g, sphere(0.06), smat(0x000000), [x, y, 0.38]);
  } else if (id === 'p-fireballs') {
    add(g, sphere(0.45), glow(0xff6a00, 1.3));
    add(g, sphere(0.3), glow(0xffe14d, 1.6));
    g.name = 'fire';
  } else g.add(ball(0xffffff, { glow: 0.3 }).translateY(0)).children[0].scale.setScalar(0.45);
  return g;
}
export function mineLook(id?: string): THREE.Object3D {
  if (id === 'p-oil') return new THREE.Mesh(cylinder(1.6, 1.7, 0.06), smat(0x111118, { rough: 0.05, metal: 0.8 }));
  if (id === 'p-jelly') return new THREE.Mesh(cylinder(1.4, 1.6, 0.35), new THREE.MeshStandardMaterial({ color: 0x6aff5a, transparent: true, opacity: 0.75, roughness: 0.15 }));
  return new THREE.Mesh(cylinder(1.4, 1.6, 0.15), new THREE.MeshLambertMaterial({ color: 0x9fe8ff, emissive: 0x3fb8ff, emissiveIntensity: 0.6, transparent: true, opacity: 0.85 }));
}
/** an avalanche (unit radius, scaled by its size) */
export function avalancheLook(id?: string): THREE.Object3D {
  const g = new THREE.Group();
  if (id === 'p-donut') {
    add(g, new THREE.TorusGeometry(0.62, 0.38, 14, 28), smat(0xe0a75e), [0, 0, 0], undefined, [0, Math.PI / 2, 0]);
    add(g, new THREE.TorusGeometry(0.62, 0.4, 14, 28, Math.PI), smat(0xff8fc7, { rough: 0.4 }), [0.06, 0, 0], undefined, [0, Math.PI / 2, 0]);
  } else if (id === 'p-cheese') {
    add(g, cylinder(1, 1, 0.8), smat(0xf6c544, { rough: 0.6 }), [0, 0, 0], undefined, [0, 0, Math.PI / 2]);
    for (let i = 0; i < 6; i++) add(g, sphere(0.14), smat(0xd9a520), [(i % 2 ? 0.41 : -0.41), Math.sin(i) * 0.6, Math.cos(i) * 0.6]);
  } else if (id === 'p-discoball') add(g, new THREE.IcosahedronGeometry(1, 2), smat(0xdfe6f0, { rough: 0.05, metal: 1, glow: 0.15 }));
  else add(g, new THREE.IcosahedronGeometry(1, 2), smat(0xf2f7ff, { rough: 0.9 }));
  return g;
}
export function cometLook(id?: string): THREE.Object3D {
  const g = new THREE.Group();
  if (id === 'p-meteor') {
    add(g, new THREE.IcosahedronGeometry(1.5, 1), smat(0x4a2a1f, { rough: 0.9 }));
    add(g, sphere(1.75), new THREE.MeshBasicMaterial({ color: 0xff5a10, transparent: true, opacity: 0.45 }));
  } else if (id === 'p-pizza') {
    add(g, cylinder(2.2, 2.2, 0.3), smat(0xf2c14e), [0, 0, 0], undefined, [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 8; i++) add(g, cylinder(0.3, 0.3, 0.32), smat(0xc0312b), [Math.cos(i) * 1.3, Math.sin(i) * 1.3, 0.02], undefined, [Math.PI / 2, 0, 0]);
  } else if (id === 'p-discocomet') add(g, new THREE.IcosahedronGeometry(1.6, 2), smat(0xdfe6f0, { rough: 0.05, metal: 1, glow: 0.3 }));
  else g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 2), new THREE.MeshBasicMaterial({ color: 0xbff4ff })));
  return g;
}
/** one walker in the parade (about 1.5 m) */
export function paradeLook(id?: string): THREE.Object3D | null {
  const g = new THREE.Group();
  if (id === 'p-ducklings') {
    add(g, sphere(0.4), smat(0xffe14d, { rough: 0.8 }), [0, 0.42, 0], [1, 0.9, 1.2]);
    add(g, sphere(0.26), smat(0xffe14d, { rough: 0.8 }), [0, 0.88, 0.18]);
    add(g, new THREE.ConeGeometry(0.08, 0.18, 8), smat(0xff8c1a), [0, 0.86, 0.46], undefined, [Math.PI / 2, 0, 0]);
  } else if (id === 'p-snowmen') {
    add(g, sphere(0.42), smat(0xffffff, { rough: 0.9 }), [0, 0.4, 0]);
    add(g, sphere(0.3), smat(0xffffff, { rough: 0.9 }), [0, 0.95, 0]);
    add(g, sphere(0.22), smat(0xffffff, { rough: 0.9 }), [0, 1.38, 0]);
    add(g, new THREE.ConeGeometry(0.05, 0.22, 8), smat(0xff8c1a), [0, 1.38, 0.28], undefined, [Math.PI / 2, 0, 0]);
  } else if (id === 'p-chickens') {
    add(g, capsule(0.18, 0.7), smat(0xffe680, { rough: 0.3 }), [0, 0.6, 0], undefined, [0.3, 0, 0]);
    add(g, sphere(0.16), smat(0xffe680, { rough: 0.3 }), [0, 1.15, 0.15]);
    add(g, sphere(0.08), smat(0xe0152d), [0, 1.3, 0.12], [0.5, 1, 1.4]);
    add(g, new THREE.ConeGeometry(0.05, 0.14, 8), smat(0xff8c1a), [0, 1.12, 0.32], undefined, [Math.PI / 2, 0, 0]);
  } else return null;
  return g;
}

/** a giant beast for the rampage: rounded bodies like the riders, with the parts that animate */
export interface Beast {
  g: THREE.Group;
  body: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
}
function limbOf(parent: THREE.Object3D, m: THREE.Material, x: number, y: number, len: number, r: number, end?: THREE.Material): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, 0);
  add(pivot, capsule(r, len), m, [0, -len / 2 - r * 0.4, 0]);
  if (end) add(pivot, sphere(r * 1.15), end, [0, -len - r, 0]);
  parent.add(pivot);
  return pivot;
}
export function beastLook(id?: string): Beast {
  const g = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 3.2;
  g.add(body);
  let armL: THREE.Group;
  let armR: THREE.Group;
  let legL: THREE.Group;
  let legR: THREE.Group;
  if (id === 'p-trex') {
    const sk = smat(0x4f8a3a, { rough: 0.6 });
    const belly = smat(0xc9d98a, { rough: 0.7 });
    add(body, sphere(1.6), sk, [0, 0, 0], [0.95, 1.05, 1.35], [-0.35, 0, 0]);
    add(body, sphere(1.2), belly, [0, -0.2, 0.6], [0.8, 0.9, 0.7]);
    const head = new THREE.Group();
    head.position.set(0, 2.0, 1.3);
    add(head, capsule(0.75, 1.1), sk, [0, 0, 0.3], [1, 0.8, 1], [Math.PI / 2, 0, 0]);
    add(head, capsule(0.5, 0.9), sk, [0, -0.55, 0.45], [1, 0.6, 1], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 8; i++) add(head, new THREE.ConeGeometry(0.07, 0.22, 6), smat(0xffffff), [-0.5 + (i % 4) * 0.33, -0.28, 0.6 + Math.floor(i / 4) * 0.45], undefined, [Math.PI, 0, 0]);
    for (const x of [-0.45, 0.45]) add(head, sphere(0.12), smat(0xffe24a, { glow: 0.5 }), [x, 0.35, 0.65]);
    body.add(head);
    add(body, new THREE.ConeGeometry(0.8, 3.6, 14), sk, [0, -0.4, -2.4], undefined, [-1.85, 0, 0]);
    armL = limbOf(body, sk, -1.0, 0.6, 0.6, 0.2, sk);
    armR = limbOf(body, sk, 1.0, 0.6, 0.6, 0.2, sk);
    legL = limbOf(g, sk, -0.9, 2.4, 1.6, 0.6, smat(0x3a6a2a));
    legR = limbOf(g, sk, 0.9, 2.4, 1.6, 0.6, smat(0x3a6a2a));
  } else if (id === 'p-penguin') {
    const blk = smat(0x1b1d26, { rough: 0.5 });
    add(body, capsule(1.5, 1.8), blk, [0, 0.4, 0]);
    add(body, sphere(1.3), smat(0xf6f8ff, { rough: 0.6 }), [0, 0.2, 0.55], [1, 1.45, 0.65]);
    add(body, new THREE.ConeGeometry(0.3, 0.8, 10), smat(0xff9a1f), [0, 2.0, 1.45], undefined, [Math.PI / 2, 0, 0]);
    for (const x of [-0.5, 0.5]) add(body, sphere(0.18), smat(0xffffff), [x, 2.3, 1.2]);
    armL = limbOf(body, blk, -1.55, 1.2, 1.6, 0.25);
    armR = limbOf(body, blk, 1.55, 1.2, 1.6, 0.25);
    legL = limbOf(g, smat(0xff9a1f), -0.6, 1.4, 0.6, 0.35, smat(0xff9a1f));
    legR = limbOf(g, smat(0xff9a1f), 0.6, 1.4, 0.6, 0.35, smat(0xff9a1f));
  } else if (id === 'p-snowman') {
    const sn = smat(0xffffff, { rough: 0.9 });
    add(body, sphere(1.7), sn, [0, -0.3, 0]);
    add(body, sphere(1.25), sn, [0, 2.1, 0]);
    add(body, sphere(0.9), sn, [0, 3.8, 0]);
    add(body, new THREE.ConeGeometry(0.2, 1.0, 10), smat(0xff8c1a), [0, 3.8, 1.3], undefined, [Math.PI / 2, 0, 0]);
    add(body, cylinder(0.7, 0.7, 0.9), smat(0x15151a), [0, 4.85, 0]);
    add(body, cylinder(1.1, 1.1, 0.08), smat(0x15151a), [0, 4.4, 0]);
    for (const x of [-0.3, 0.3]) add(body, sphere(0.1), smat(0x111111), [x, 4.0, 0.8]);
    for (let i = 0; i < 3; i++) add(body, sphere(0.14), smat(0x111111), [0, 2.6 - i * 0.45, 1.2]);
    const stick = smat(0x6b4a1f);
    armL = limbOf(body, stick, -1.2, 2.3, 2.0, 0.08);
    armR = limbOf(body, stick, 1.2, 2.3, 2.0, 0.08);
    legL = limbOf(g, sn, -0.7, 1.4, 0.4, 0.5);
    legR = limbOf(g, sn, 0.7, 1.4, 0.4, 0.5);
  } else if (id === 'p-chicken') {
    const wh = smat(0xfdfdfd, { rough: 0.6 });
    add(body, sphere(1.8), wh, [0, 0, 0], [1, 1.05, 1.25]);
    add(body, sphere(0.95), wh, [0, 2.2, 0.9]);
    add(body, sphere(0.45), smat(0xe0152d), [0, 3.15, 0.8], [0.5, 1, 1.4]);
    add(body, new THREE.ConeGeometry(0.3, 0.7, 10), smat(0xf2a41f), [0, 2.15, 1.95], undefined, [Math.PI / 2, 0, 0]);
    add(body, sphere(0.3), smat(0xe0152d), [0, 1.7, 1.75], [0.7, 1, 0.5]);
    for (const x of [-0.45, 0.45]) add(body, sphere(0.14), smat(0x111111), [x, 2.45, 1.7]);
    armL = limbOf(body, wh, -1.75, 0.8, 1.4, 0.4);
    armR = limbOf(body, wh, 1.75, 0.8, 1.4, 0.4);
    legL = limbOf(g, smat(0xf2a41f), -0.7, 1.6, 1.4, 0.18, smat(0xf2a41f));
    legR = limbOf(g, smat(0xf2a41f), 0.7, 1.6, 1.4, 0.18, smat(0xf2a41f));
  } else if (id === 'p-robot') {
    const met = smat(0x9aa4b4, { rough: 0.25, metal: 0.8 });
    add(body, rbox(3.0, 2.6, 2.0, 0.4), met, [0, 0.3, 0]);
    add(body, rbox(1.4, 0.8, 0.1, 0.1), glow(0x2ef2ff, 0.8), [0, 0.6, 1.02]);
    add(body, rbox(1.6, 1.2, 1.4, 0.35), met, [0, 2.4, 0.1]);
    for (const x of [-0.4, 0.4]) add(body, sphere(0.2), glow(0xff3b3b, 1.4), [x, 2.5, 0.82]);
    add(body, cylinder(0.05, 0.05, 0.8), met, [0, 3.3, 0]);
    add(body, sphere(0.15), glow(0xffe14d, 1.2), [0, 3.75, 0]);
    armL = limbOf(body, met, -1.8, 1.2, 2.0, 0.38, met);
    armR = limbOf(body, met, 1.8, 1.2, 2.0, 0.38, met);
    legL = limbOf(g, met, -0.8, 1.9, 1.5, 0.48, met);
    legR = limbOf(g, met, 0.8, 1.9, 1.5, 0.48, met);
  } else {
    // the yeti: shaggy and rounded
    const fur = smat(0xeef3fb, { rough: 0.95 });
    const face = smat(0x5d7a99, { rough: 0.7 });
    add(body, sphere(1.7), fur, [0, 0, 0], [1.15, 1.25, 0.95]);
    add(body, sphere(0.95), fur, [0, 2.2, 0.35]);
    add(body, sphere(0.62), face, [0, 2.1, 1.0], [1, 0.85, 0.55]);
    add(body, sphere(0.3), new THREE.MeshBasicMaterial({ color: 0x2a0d14 }), [0, 1.85, 1.28], [1.1, 0.75, 0.4]);
    for (const x of [-0.24, 0.24]) add(body, sphere(0.11), new THREE.MeshBasicMaterial({ color: 0xffe24a }), [x, 2.35, 1.2]);
    for (let i = 0; i < 14; i++) add(body, sphere(0.45), fur, [Math.sin(i * 1.7) * 1.5, -0.8 + (i % 5) * 0.5, Math.cos(i * 1.7) * 1.2]);
    armL = limbOf(body, fur, -1.85, 1.1, 2.3, 0.45, face);
    armR = limbOf(body, fur, 1.85, 1.1, 2.3, 0.45, face);
    legL = limbOf(g, fur, -0.8, 1.6, 1.4, 0.55, face);
    legR = limbOf(g, fur, 0.8, 1.6, 1.4, 0.55, face);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return { g, body, armL, armR, legL, legR };
}

/** the boost trail colour for a frame (rainbow, fire, confetti), or null for the usual */
export function boostColor(id: string | undefined, t: number, out: THREE.Color): THREE.Color | null {
  if (id === 'p-rainbow') return out.setHSL((t * 0.8) % 1, 1, 0.6);
  if (id === 'p-firetrail') return out.setHSL(0.02 + Math.random() * 0.08, 1, 0.55);
  if (id === 'p-confetti') return out.setHSL(Math.random(), 1, 0.6);
  return null;
}
export function shieldColor(id: string | undefined): number {
  return id === 'p-goldbubble' ? 0xffd84a : id === 'p-hexfield' ? 0x39ff9a : 0x7fe9ff;
}
export const POWER_SLOT_OF = (slot: PowerSlot) => slot;
void hex;
