// A low-poly rider built from boxes and spheres, posed every frame in code: carving lean, crouch, grabs, flips, spins,
// eight kinds of Uber trick and a wipeout tumble.
import * as THREE from 'three';
import { gearById } from '../data/gear';
import type { Rider, Uber } from '../data/riders';

const box = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.IcosahedronGeometry(1, 1);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 8);
const mats = new Map<string, THREE.Material>();
export function mat(color: number, emissive = 0): THREE.MeshLambertMaterial {
  const k = `${color}:${emissive}`;
  let m = mats.get(k) as THREE.MeshLambertMaterial | undefined;
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color, flatShading: true, emissive: emissive ? color : 0, emissiveIntensity: emissive });
    mats.set(k, m);
  }
  return m;
}
function part(geo: THREE.BufferGeometry, color: number, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0, emissive = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat(color, emissive));
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  return m;
}
/** a pivot group with a mesh hanging below it */
function limb(color: number, len: number, thick: number): { g: THREE.Group; m: THREE.Mesh } {
  const g = new THREE.Group();
  const m = part(box, color, thick, len, thick, 0, -len / 2, 0);
  g.add(m);
  return { g, m };
}

export interface PoseIn {
  grounded: boolean;
  crouch: number;
  lean: number;
  tuck: boolean;
  spin: number;
  flip: number;
  grab: number;
  uber: Uber | null;
  uberT: number;
  tumble: number;
  crashing: boolean;
  grinding: boolean;
  boosting: boolean;
  t: number;
}

export class RiderModel {
  root = new THREE.Group();
  spinner = new THREE.Group();
  body = new THREE.Group();
  boardG = new THREE.Group();
  hips = new THREE.Group();
  torso = new THREE.Group();
  head = new THREE.Group();
  armL: THREE.Group;
  armR: THREE.Group;
  foreL: THREE.Group;
  foreR: THREE.Group;
  thighL: THREE.Group;
  thighR: THREE.Group;
  shinL: THREE.Group;
  shinR: THREE.Group;
  poles: THREE.Group[] = [];
  ski: boolean;
  private cur = { crouch: 0, lean: 0, grab: 0, armUp: 0 };

  constructor(rider: Rider, outfitIdx: number, gearId: string) {
    const of = rider.outfits[outfitIdx] ?? rider.outfits[0];
    const gear = gearById(gearId);
    this.ski = rider.discipline === 'ski';
    const k = rider.build;
    this.root.add(this.spinner);
    this.spinner.position.y = 0.9;
    this.spinner.add(this.body, this.boardG);
    this.body.position.y = -0.9;
    this.boardG.position.y = -0.9;

    // the board or the skis
    const gc = gear?.color ?? 0x666666;
    const gs = gear?.stripe ?? 0xffffff;
    if (this.ski) {
      for (const sx of [-0.15, 0.15]) {
        const s = part(box, gc, 0.11, 0.04, 1.75, sx, 0.04, 0.1);
        const st = part(box, gs, 0.05, 0.045, 1.2, sx, 0.045, 0.1);
        const tip = part(box, gc, 0.11, 0.04, 0.18, sx, 0.09, 0.98);
        tip.rotation.x = -0.6;
        this.boardG.add(s, st, tip);
      }
    } else {
      const b = part(box, gc, 0.32, 0.05, 1.6, 0, 0.05, 0);
      const st = part(box, gs, 0.12, 0.055, 1.5, 0, 0.055, 0);
      const n1 = part(box, gc, 0.32, 0.05, 0.2, 0, 0.1, 0.86);
      n1.rotation.x = -0.45;
      const n2 = part(box, gc, 0.32, 0.05, 0.2, 0, 0.1, -0.86);
      n2.rotation.x = 0.45;
      const bind1 = part(box, 0x222222, 0.3, 0.08, 0.14, 0, 0.11, 0.26);
      const bind2 = part(box, 0x222222, 0.3, 0.08, 0.14, 0, 0.11, -0.26);
      this.boardG.add(b, st, n1, n2, bind1, bind2);
    }

    // the body faces +z for skiers; snowboarders stand sideways on the board
    if (!this.ski) this.body.rotation.y = Math.PI / 2;
    this.body.add(this.hips);
    this.hips.position.y = 0.95 * k;
    const hipW = 0.13 * k;
    const legX = this.ski ? 0.15 : 0.26;
    const mk = (side: number) => {
      const th = limb(of.pants, 0.46 * k, 0.15 * k);
      th.g.position.set(side * hipW, 0, 0);
      const sh = limb(of.pants, 0.46 * k, 0.13 * k);
      sh.g.position.y = -0.46 * k;
      const boot = part(box, 0x2a2a2a, 0.16 * k, 0.12, 0.28, 0, -0.46 * k, 0.04);
      sh.g.add(boot);
      th.g.add(sh.g);
      th.g.rotation.z = -side * Math.atan2(legX - hipW, 0.9 * k) * (this.ski ? 1 : 1);
      this.hips.add(th.g);
      return [th.g, sh.g];
    };
    [this.thighL, this.shinL] = mk(-1);
    [this.thighR, this.shinR] = mk(1);
    this.hips.add(part(box, of.pants, 0.36 * k, 0.18, 0.22 * k, 0, 0, 0));

    // torso, arms, head
    this.hips.add(this.torso);
    this.torso.add(part(box, of.jacket, 0.44 * k, 0.56 * k, 0.26 * k, 0, 0.3 * k, 0));
    this.torso.add(part(box, of.accent, 0.46 * k, 0.08, 0.28 * k, 0, 0.12 * k, 0));
    this.torso.add(part(box, of.accent, 0.08, 0.4 * k, 0.27 * k, 0.1 * k, 0.32 * k, 0.005));
    const mkArm = (side: number) => {
      const up = limb(of.jacket, 0.32 * k, 0.12 * k);
      up.g.position.set(side * 0.28 * k, 0.54 * k, 0);
      const fo = limb(of.jacket, 0.3 * k, 0.1 * k);
      fo.g.position.y = -0.32 * k;
      fo.g.add(part(box, of.accent, 0.11 * k, 0.1, 0.11 * k, 0, -0.32 * k, 0));
      up.g.add(fo.g);
      this.torso.add(up.g);
      if (this.ski) {
        const pole = new THREE.Group();
        pole.add(part(cyl, 0x333333, 0.015, 1.15, 0.015, 0, -0.45, 0.05));
        pole.add(part(cyl, of.accent, 0.06, 0.02, 0.06, 0, -0.95, 0.05));
        pole.position.y = -0.34 * k;
        fo.g.add(pole);
        this.poles.push(pole);
      }
      return [up.g, fo.g];
    };
    [this.armL, this.foreL] = mkArm(-1);
    [this.armR, this.foreR] = mkArm(1);
    this.torso.add(this.head);
    this.head.position.y = 0.72 * k;
    this.head.add(part(ball, rider.skin, 0.16, 0.18, 0.16, 0, 0, 0));
    this.head.add(part(box, rider.skin, 0.07, 0.08, 0.07, 0, -0.17, 0));
    // goggles
    this.head.add(part(box, of.accent, 0.3, 0.07, 0.06, 0, 0.03, 0.14, 0.6));
    this.head.add(part(box, 0x111111, 0.33, 0.03, 0.3, 0, 0.03, 0));
    this.addHat(of.hat, of.hatColor, rider.hair);
  }

  private addHat(h: string, c: number, hair: number): void {
    const H = this.head;
    if (h === 'beanie') {
      H.add(part(ball, c, 0.175, 0.15, 0.175, 0, 0.07, 0));
      H.add(part(ball, 0xffffff, 0.06, 0.06, 0.06, 0, 0.23, 0));
    } else if (h === 'helmet') {
      H.add(part(ball, c, 0.19, 0.17, 0.2, 0, 0.06, -0.01));
    } else if (h === 'mohawk') {
      H.add(part(ball, hair, 0.165, 0.12, 0.165, 0, 0.05, 0));
      H.add(part(box, c, 0.05, 0.16, 0.3, 0, 0.18, -0.02, 0.4));
    } else if (h === 'afro') {
      H.add(part(ball, hair, 0.25, 0.22, 0.24, 0, 0.1, -0.03));
    } else if (h === 'pony') {
      H.add(part(ball, hair, 0.17, 0.12, 0.17, 0, 0.06, -0.01));
      const tail = part(box, hair, 0.07, 0.28, 0.07, 0, -0.02, -0.2);
      tail.rotation.x = 0.5;
      H.add(tail);
    } else if (h === 'bun') {
      H.add(part(ball, hair, 0.168, 0.12, 0.168, 0, 0.06, 0));
      H.add(part(ball, c, 0.08, 0.08, 0.08, 0, 0.2, -0.06));
    } else if (h === 'cap') {
      H.add(part(cyl, c, 0.17, 0.1, 0.17, 0, 0.1, 0));
      H.add(part(box, c, 0.22, 0.02, 0.16, 0, 0.06, 0.18));
    } else {
      H.add(part(ball, hair, 0.165, 0.1, 0.165, 0, 0.06, 0));
    }
  }

  pose(p: PoseIn, dt: number): void {
    const c = this.cur;
    const ease = Math.min(1, dt * 12);
    const crouch = p.crouch + (p.tuck ? 0.6 : 0) + (p.grab ? 0.7 : 0) + (!p.grounded && !p.grinding ? 0.25 : 0.12);
    c.crouch += (Math.min(1.2, crouch) - c.crouch) * ease;
    c.lean += (p.lean - c.lean) * ease;
    c.grab += ((p.grab ? 1 : 0) - c.grab) * Math.min(1, dt * 16);
    const sp = this.spinner;
    sp.rotation.set(0, 0, 0);
    sp.position.set(0, 0.9, 0);
    this.boardG.position.set(0, -0.9, 0);
    this.boardG.rotation.set(0, 0, 0);
    this.body.position.set(0, -0.9, 0);
    this.body.rotation.set(0, this.ski ? 0 : Math.PI / 2, 0);

    // legs bend with crouch; hips drop
    const cr = c.crouch;
    const kneeA = cr * 1.4;
    this.thighL.rotation.x = -kneeA * 0.55;
    this.thighR.rotation.x = -kneeA * 0.55;
    this.shinL.rotation.x = kneeA;
    this.shinR.rotation.x = kneeA;
    this.hips.position.y = 0.95 - cr * 0.28;
    this.torso.rotation.set(cr * 0.45, 0, 0);
    // arms: out for balance, down for grabs
    const armOut = 0.5 + Math.abs(c.lean) * 0.3;
    this.armL.rotation.set(-0.2, 0, -armOut);
    this.armR.rotation.set(-0.2, 0, armOut);
    this.foreL.rotation.set(-0.5, 0, 0);
    this.foreR.rotation.set(-0.5, 0, 0);
    for (const pl of this.poles) pl.rotation.set(0.9 + cr * 0.4, 0, 0);

    // lean into the turn: the whole rider tilts toward the inside
    if (p.grounded || p.grinding) {
      sp.rotation.z = -c.lean * (this.ski ? 0.35 : 0.45);
      if (!this.ski) this.torso.rotation.y = c.lean * 0.3;
    }

    if (c.grab > 0.05) this.grabPose(p.grab, c.grab);
    if (p.boosting && p.grounded) {
      this.torso.rotation.x += 0.25;
      this.armL.rotation.x = 0.6;
      this.armR.rotation.x = 0.6;
    }

    // spins and flips turn the whole rider about the middle
    sp.rotation.y += p.spin;
    sp.rotation.x += p.flip;

    if (p.uber) this.uberPose(p.uber, Math.min(1, p.uberT / p.uber.time), p.t);
    if (p.crashing) {
      const t = p.tumble;
      const k = Math.max(0, 1 - t * 0.9);
      sp.rotation.x = t * 9 * k + (1 - k) * 1.4;
      sp.rotation.z = Math.sin(t * 7) * 0.8 * k;
      sp.position.y = 0.9 - (1 - k) * 0.6;
      this.armL.rotation.set(-2.6, 0, -1);
      this.armR.rotation.set(-2.6, 0, 1);
      this.thighL.rotation.x = 0.4;
      this.thighR.rotation.x = -0.6;
      this.boardG.position.y = -0.9 + Math.sin(t * 5) * 0.3 * k;
    }
  }

  private grabPose(bits: number, k: number): void {
    // reach a hand toward the board: nose, tail, toe side or heel side
    const reach = 2.4 * k;
    if (bits & 1 || bits & 4) this.armR.rotation.x = reach * 0.4 - 0.2;
    if (bits & 2 || bits & 8) this.armL.rotation.x = reach * 0.4 - 0.2;
    if (bits & 1) this.armR.rotation.set(0.9 * k, 0, 0.2);
    if (bits & 2) this.armL.rotation.set(0.9 * k, 0, -0.2);
    if (bits & 4) {
      this.armR.rotation.set(0.5 * k, 0, 1.2 * k);
      this.thighR.rotation.x -= 0.6 * k;
    }
    if (bits & 8) {
      this.armL.rotation.set(0.5 * k, 0, -1.2 * k);
      this.thighL.rotation.x -= 0.6 * k;
    }
    this.foreL.rotation.x = -0.2;
    this.foreR.rotation.x = -0.2;
    // tweak: the board twists with the grab
    this.boardG.rotation.z = (bits & 3 ? 0.35 : -0.3) * k;
    this.boardG.rotation.x = (bits & 12 ? 0.3 : 0) * k;
    if (this.ski && bits & 6) {
      // iron cross / daffy style: the skis cross or split
      this.boardG.rotation.y = 0.5 * k;
    }
  }

  private uberPose(u: Uber, t: number, now: number): void {
    const s = Math.sin(t * Math.PI);
    const sp = this.spinner;
    const B = this.boardG;
    switch (u.anim) {
      case 'boardSpin':
        B.position.set(Math.cos(t * 12) * 0.9 * s, -0.9 + s * 0.4, Math.sin(t * 12) * 0.9 * s);
        B.rotation.set(t * 10, t * 6, 0);
        this.armL.rotation.set(-1.5, 0, -1.2);
        this.armR.rotation.set(-1.5, 0, 1.2);
        break;
      case 'handplant':
        sp.rotation.x = Math.PI * s;
        this.armL.rotation.set(-2.9 * s, 0, -0.2);
        this.armR.rotation.set(-2.9 * s, 0, 0.2);
        this.thighL.rotation.x = -0.2;
        this.thighR.rotation.x = 0.2;
        break;
      case 'superman':
        this.body.rotation.x = -1.3 * s;
        this.body.position.z = -0.6 * s;
        B.position.set(0, -0.9 + 1.1 * s, 0.9 * s);
        this.armL.rotation.set(-2.8 * s, 0, -0.1);
        this.armR.rotation.set(-2.8 * s, 0, 0.1);
        this.thighL.rotation.x = 0.1;
        this.thighR.rotation.x = 0.1;
        this.shinL.rotation.x = 0;
        this.shinR.rotation.x = 0;
        break;
      case 'helicopter':
        B.position.set(0, -0.9 + s * 2.6, 0);
        B.rotation.set(0, now * 20, 0);
        this.armL.rotation.set(-3.0 * s, 0, -0.2);
        this.armR.rotation.set(-3.0 * s, 0, 0.2);
        this.thighL.rotation.x = -0.3 + Math.sin(now * 14) * 0.6 * s;
        this.thighR.rotation.x = -0.3 - Math.sin(now * 14) * 0.6 * s;
        break;
      case 'splits':
        this.thighL.rotation.z = -1.4 * s;
        this.thighR.rotation.z = 1.4 * s;
        this.thighL.rotation.x = 0;
        this.thighR.rotation.x = 0;
        this.shinL.rotation.x = 0;
        this.shinR.rotation.x = 0;
        this.armL.rotation.set(0, 0, -1.6 * s);
        this.armR.rotation.set(0, 0, 1.6 * s);
        B.position.set(0, -0.9 - 0.6 * s, 0);
        B.rotation.set(0, t * 6, 0);
        break;
      case 'moonwalk':
        this.thighL.rotation.x = Math.sin(now * 16) * 0.9 * s;
        this.thighR.rotation.x = -Math.sin(now * 16) * 0.9 * s;
        this.armL.rotation.set(Math.sin(now * 16) * 1.2 * s, 0, -0.3);
        this.armR.rotation.set(-Math.sin(now * 16) * 1.2 * s, 0, 0.3);
        B.position.set(0, -0.9 - 0.4 * s, 0);
        B.rotation.set(0, 0, t * 12);
        break;
      case 'cannonball':
        sp.rotation.x = t * Math.PI * 4;
        this.thighL.rotation.x = -2.2 * s;
        this.thighR.rotation.x = -2.2 * s;
        this.shinL.rotation.x = 2.4 * s;
        this.shinR.rotation.x = 2.4 * s;
        this.armL.rotation.set(1.2 * s, 0, 0.4);
        this.armR.rotation.set(1.2 * s, 0, -0.4);
        break;
      case 'tornado':
        sp.rotation.y = t * Math.PI * 6;
        sp.rotation.z = s * 0.9;
        this.armL.rotation.set(0, 0, -1.6 * s);
        this.armR.rotation.set(0, 0, 1.6 * s);
        break;
    }
  }

  dispose(): void {
    this.root.removeFromParent();
  }
}
