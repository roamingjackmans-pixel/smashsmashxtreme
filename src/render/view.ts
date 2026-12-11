// The one WebGL renderer: draws a Sim (riders, items, effects) with a chase camera, or the Locker showroom.
import * as THREE from 'three';
import { riderById } from '../data/riders';
import { AVALANCHE_SPRAY, GRAB_START, SHOVE_TIME, uberRate, type RState, type Sim } from '../game/sim';
import { LOCK, uberShow, type UberShow } from './uberPace';
import { sfx } from '../audio';
import { buildWorld, type WorldBits } from './world';
import { mat, RiderModel, setEnvMap } from './riderModel';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { avalancheLook, beastLook, boostColor, cometLook, mineLook, paradeLook, shieldColor, snowballLook, type Beast } from './cosmetics';
import { uberLookSlot } from '../data/cosmetics';

const tmp = { x: 0, y: 0, z: 0 };
const VA = new THREE.Vector3();
const VU = new THREE.Vector3();
/** where an Uber look is drawn: the rider's feet (world), which way is forward and to their right, how fast they go,
 * a wind that blows sparks back when standing still (the turntable), their halo and the ring on the snow below */
interface LookAt {
  pos: THREE.Vector3;
  fwd: THREE.Vector3;
  right: THREE.Vector3;
  v: number;
  wind: number;
  aura: THREE.Sprite;
  ring: THREE.Mesh;
  ringPos: THREE.Vector3;
  ringFade: number;
  camP: THREE.Vector3;
  seed: number;
}
const V = new THREE.Vector3();
const V2 = new THREE.Vector3();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const S = new THREE.Vector3();
const M = new THREE.Matrix4();
const COL = { snow: new THREE.Color(), boost: new THREE.Color(), rocket: new THREE.Color(0xff7a1a), rail: new THREE.Color(0xffd24a), x: new THREE.Color(), white: new THREE.Color(0xffffff), glow: new THREE.Color() };

class Particles {
  pts: THREE.Points;
  pos: Float32Array;
  vel: Float32Array;
  life: Float32Array;
  col: Float32Array;
  n: number;
  next = 0;
  constructor(n: number, size: number, additive: boolean, opacity = 0.9) {
    this.n = n;
    this.pos = new Float32Array(n * 3).fill(-99999);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.col = new Float32Array(n * 3).fill(1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ size, vertexColors: true, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, map: dotTex() }));
    this.pts.frustumCulled = false;
  }
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, c: THREE.Color): void {
    const i = this.next;
    this.next = (this.next + 1) % this.n;
    const k = i * 3;
    this.pos[k] = x;
    this.pos[k + 1] = y;
    this.pos[k + 2] = z;
    this.vel[k] = vx;
    this.vel[k + 1] = vy;
    this.vel[k + 2] = vz;
    this.col[k] = c.r;
    this.col[k + 1] = c.g;
    this.col[k + 2] = c.b;
    this.life[i] = life;
  }
  update(dt: number, grav: number): void {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const k = i * 3;
      if (this.life[i] <= 0) {
        this.pos[k + 1] = -99999;
        continue;
      }
      this.vel[k + 1] -= grav * dt;
      this.pos[k] += this.vel[k] * dt;
      this.pos[k + 1] += this.vel[k + 1] * dt;
      this.pos[k + 2] += this.vel[k + 2] * dt;
    }
    this.pts.geometry.attributes.position.needsUpdate = true;
    this.pts.geometry.attributes.color.needsUpdate = true;
  }
}
let dot: THREE.Texture | null = null;
function dotTex(): THREE.Texture {
  if (dot) return dot;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.6)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  dot = new THREE.CanvasTexture(c);
  return dot;
}

let glowT: THREE.Texture | null = null;
/** a soft round glow, bright in the middle */
function glowTex(): THREE.Texture {
  if (glowT) return glowT;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  gr.addColorStop(0.7, 'rgba(255,255,255,0.12)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  glowT = new THREE.CanvasTexture(c);
  return glowT;
}
let ringT: THREE.Texture | null = null;
/** a glowing ring, for the snow under a powered-up rider */
function ringTex(): THREE.Texture {
  if (ringT) return ringT;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 20, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0)');
  gr.addColorStop(0.55, 'rgba(255,255,255,0.25)');
  gr.addColorStop(0.8, 'rgba(255,255,255,1)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  ringT = new THREE.CanvasTexture(c);
  return ringT;
}
/** the colour each running power glows (several at once take turns) */
const POWER_GLOW: [keyof RState, number][] = [
  ['moon', 0x8f5cff],
  ['magnet', 0xff3355],
  ['rocket', 0xff8a1a],
];

interface RiderView {
  model: RiderModel;
  shadow: THREE.Mesh;
  bubble: THREE.Mesh;
  /** a powered-up rider's aura, and the ring on the snow under them */
  aura: THREE.Sprite;
  ring: THREE.Mesh;
  /** how far through an Uber's animation the rider is drawn */
  uberShown: UberShow | null;
  tag: THREE.Sprite | null;
  key: string;
}

export class View {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(70, 1, 0.3, 9000);
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  world: WorldBits | null = null;
  sim: Sim | null = null;
  riders: RiderView[] = [];
  projMeshes = new Map<number, THREE.Object3D>();
  bigYetis = new Map<number, Beast>();
  spray = new Particles(700, 0.32, false);
  sparks = new Particles(400, 0.45, true);
  /** the boost trail: faint, so the rider's legs still show through it */
  boostFx = new Particles(300, 0.36, true, 0.28);
  /** Uber looks: trails, orbits and bursts while an Uber is done */
  uberFx = new Particles(1200, 0.42, false, 0.9);
  fall: THREE.Points | null = null;
  camS = 0;
  camX = 0;
  camY = 0;
  shake = 0;
  follow = 0;
  /** 0 = chase, 1 = wide attract-mode orbit */
  attract = false;
  showroom: THREE.Group | null = null;
  showModel: RiderModel | null = null;
  private showRiderDef: import('../data/riders').Rider | null = null;
  /** the Store: the rider on the turntable doing Ubers on repeat (these slots in turn), wearing this Uber look */
  showUber: { slots: number[]; look: string } | null = null;
  private su: { i: number; p: number; rest: number; lift: number; show: UberShow | null } = { i: 0, p: 0, rest: 0.4, lift: 0, show: null };
  private showGlow: { aura: THREE.Sprite; ring: THREE.Mesh } | null = null;
  private lookAt: LookAt = { pos: new THREE.Vector3(), fwd: new THREE.Vector3(), right: new THREE.Vector3(), v: 0, wind: 0, aura: null!, ring: null!, ringPos: new THREE.Vector3(), ringFade: 1, camP: new THREE.Vector3(), seed: 0 };
  /** dev: hold a grab / tweak / Uber on the Locker turntable (window.__sx.view.showPose = { grab: 3, tweak: true }) */
  showPose: { angle?: number; grab?: number; tweak?: boolean; uber?: import('../data/riders').Uber; uberT?: number; sw?: boolean; ground?: boolean; lean?: number; grind?: boolean; shove?: number; shoveDir?: number; env?: number; out?: number; grabIn?: number } | null = null;
  scale = 1;
  private frameTimes: number[] = [];
  private t = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // filmic light: soft highlights on the snow, rich colours in the shade
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // a soft studio to reflect, for metal only
    const pm = new THREE.PMREMGenerator(this.renderer);
    setEnvMap(pm.fromScene(new RoomEnvironment(), 0.04).texture);
    pm.dispose();
    this.sun = new THREE.DirectionalLight(0xffffff, 2.6);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x445566, 1.1);
    // real shadows, in a box that follows the camera's rider
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -28;
    sc.right = 28;
    sc.top = 28;
    sc.bottom = -28;
    sc.near = 1;
    sc.far = 160;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.hemi, this.sun.target);
    this.scene.add(this.spray.pts, this.sparks.pts, this.boostFx.pts, this.uberFx.pts);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1) * this.scale);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** drop the pixel ratio when frames run long; raise it again when there is room */
  adapt(frameMs: number): void {
    this.frameTimes.push(frameMs);
    if (this.frameTimes.length < 90) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.frameTimes.length = 0;
    const old = this.scale;
    if (avg > 21 && this.scale > 0.55) this.scale = Math.max(0.55, this.scale - 0.15);
    else if (avg < 14 && this.scale < 1) this.scale = Math.min(1, this.scale + 0.1);
    if (old !== this.scale) this.resize();
  }

  /** leave the Locker turntable (it must come out of the scene before a course goes in) */
  exitShowroom(): void {
    if (this.showroom) this.scene.remove(this.showroom);
    this.showroom = null;
    this.showModel?.dispose();
    this.showModel = null;
  }

  clear(): void {
    this.exitShowroom();
    if (this.world) {
      this.scene.remove(this.world.group, this.world.skyGroup);
      this.world.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry && !(m.geometry as unknown as { shared?: boolean }).shared) m.geometry.dispose?.();
      });
    }
    for (const r of this.riders) {
      r.model.dispose();
      r.shadow.removeFromParent();
      r.bubble.removeFromParent();
      r.aura.removeFromParent();
      r.ring.removeFromParent();
      r.tag?.removeFromParent();
    }
    this.riders = [];
    for (const m of this.projMeshes.values()) m.removeFromParent();
    this.projMeshes.clear();
    for (const y of this.bigYetis.values()) y.g.removeFromParent();
    this.bigYetis.clear();
    if (this.fall) this.scene.remove(this.fall);
    this.fall = null;
    this.world = null;
    this.sim = null;
  }

  load(sim: Sim, followIdx: number, names: boolean): void {
    this.clear();
    this.sim = sim;
    this.follow = followIdx;
    const th = sim.course.theme;
    this.world = buildWorld(sim.track, th);
    this.scene.add(this.world.group, this.world.skyGroup);
    this.scene.fog = new THREE.Fog(th.fog, th.fogNear, th.fogFar);
    this.scene.background = new THREE.Color(th.fog);
    this.sun.color.set(th.sun);
    this.sun.position.set(...th.sunDir).multiplyScalar(100);
    this.hemi.color.set(th.ambient);
    // light bounced up off the snow: bright, a little blue (shaded snow stays luminous, not grey)
    this.hemi.groundColor.set(th.snowShade).lerp(COL.white, th.surface === 'sand' ? 0.2 : 0.45);
    this.sun.intensity = 3.0;
    this.hemi.intensity = 1.0;
    for (const r of sim.riders) {
      const model = new RiderModel(r.rider, r.outfit, r.gear, r.looks);
      this.scene.add(model.root);
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.9, 12), new THREE.MeshBasicMaterial({ color: 0x000022, transparent: true, opacity: 0.25, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2;
      this.scene.add(shadow);
      const bubble = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 8), new THREE.MeshBasicMaterial({ color: 0x7fe9ff, transparent: true, opacity: 0.28, depthWrite: false }));
      bubble.visible = false;
      this.scene.add(bubble);
      // plain (not additive) blending: an additive glow washes out to nothing against white snow
      const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false }));
      aura.visible = false;
      this.scene.add(aura);
      const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ringTex(), transparent: true, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      this.scene.add(ring);
      let tag: THREE.Sprite | null = null;
      if (names && r.idx !== followIdx) {
        tag = nameTag(r.name, r.human ? '#ffe14d' : '#ffffff');
        this.scene.add(tag);
      }
      this.riders.push({ model, shadow, bubble, aura, ring, uberShown: null, tag, key: `${r.riderId}:${r.outfit}:${r.gear}` });
    }
    // falling snow (or embers) around the camera
    const n = th.embers ? 500 : Math.round(1400 * th.snowfall);
    if (n > 0) {
      const p = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) p.set([(Math.random() - 0.5) * 80, Math.random() * 40, (Math.random() - 0.5) * 80], i * 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      // snow, embers, blossom petals, blowing sand, or sprinkles
      const sprinkles = th.fall === 'sprinkles';
      if (sprinkles) {
        const pal = [0xff4f9a, 0x3ad1ff, 0xffe14d, 0x7a5cff, 0x5bd96b, 0xffffff].map((c) => new THREE.Color(c));
        const cols = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) pal[i % pal.length].toArray(cols, i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      }
      const fallC = th.embers ? 0xff7a1a : typeof th.fall === 'number' ? th.fall : 0xffffff;
      this.fall = new THREE.Points(g, new THREE.PointsMaterial({ color: sprinkles ? 0xffffff : fallC, vertexColors: sprinkles, size: th.embers ? 0.35 : th.fall !== undefined ? 0.32 : 0.25, transparent: true, opacity: 0.85, map: dotTex(), depthWrite: false, blending: th.embers ? THREE.AdditiveBlending : THREE.NormalBlending }));
      this.fall.frustumCulled = false;
      this.scene.add(this.fall);
    }
    const f = sim.riders[followIdx];
    if (f) {
      this.camS = f.s - 8;
      this.camX = f.x;
      this.camY = sim.track.groundY(this.camS, this.camX) + 3;
    }
  }

  kick(amount: number): void {
    this.shake = Math.max(this.shake, amount);
  }

  /** the Frost Comet landing */
  boom(sim: Sim, s: number, x: number, y: number): void {
    sim.track.world(s, x, y, tmp);
    const c = new THREE.Color();
    for (let i = 0; i < 90; i++) this.sparks.spawn(tmp.x, tmp.y, tmp.z, (Math.random() - 0.5) * 30, Math.random() * 18, (Math.random() - 0.5) * 30, 0.9 + Math.random() * 0.6, c.setHSL(0.5 + Math.random() * 0.12, 1, 0.75));
    for (let i = 0; i < 60; i++) this.spray.spawn(tmp.x, tmp.y, tmp.z, (Math.random() - 0.5) * 20, 4 + Math.random() * 10, (Math.random() - 0.5) * 20, 1.2, COL.snow.set(sim.course.theme.snow));
    const me = sim.riders[this.follow];
    if (me && Math.abs(me.s - s) < 40) this.kick(1.2);
  }

  burst(r: RState, color: number, n: number): void {
    if (!this.sim) return;
    this.sim.track.world(r.s, r.x, r.y + 1, tmp);
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) this.sparks.spawn(tmp.x, tmp.y, tmp.z, (Math.random() - 0.5) * 7, 2 + Math.random() * 5, (Math.random() - 0.5) * 7, 0.35 + Math.random() * 0.3, c);
  }

  render(dt: number): void {
    this.t += dt;
    const sim = this.sim;
    if (this.showroom) {
      this.renderShowroom(dt);
      return;
    }
    if (!sim || !this.world) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    const T = sim.track;
    const th = sim.course.theme;
    for (const f of this.world.animated) f(this.t);
    const snowC = COL.snow.set(th.snow);
    const boostC = COL.boost.set(th.accent2);
    const camP = this.camera.position;
    // riders
    sim.riders.forEach((r, i) => {
      const rv = this.riders[i];
      if (!rv) return;
      const m = rv.model;
      // online, a proxy is drawn where it was on this screen, easing over to where its owner says it is
      const S = r.s + (r.vis?.s ?? 0);
      const X = r.x + (r.vis?.x ?? 0);
      const Y = r.y + (r.vis?.y ?? 0);
      T.world(S, X, Y, tmp);
      m.root.position.set(tmp.x, tmp.y, tmp.z);
      // riders far away are lost in the fog anyway; one right in front of the lens hides the player
      const d2 = camP.distanceToSquared(m.root.position);
      const show = i === this.follow || this.attract || (d2 > 16 && d2 < 260 * 260);
      m.root.visible = show;
      rv.shadow.visible = show && d2 > 26 * 26;
      m.castShadows(d2 < 30 * 30);
      rv.aura.visible = rv.ring.visible = false;
      if (!show) return;
      // a rider on a Yeti Rampage is drawn as a giant running yeti
      if (r.rampage > 0) {
        m.root.visible = false;
        rv.shadow.visible = false;
        let y = this.bigYetis.get(i);
        if (!y) {
          y = beastLook(r.looks?.powers?.rampage);
          this.scene.add(y.g);
          this.bigYetis.set(i, y);
        }
        y.g.visible = true;
        y.g.position.copy(m.root.position);
        y.g.rotation.set(0, T.yawAt(S) + Math.sin(this.t * 10) * 0.08, 0);
        const run = this.t * 11;
        y.armL.rotation.x = Math.sin(run) * 1.1 - 0.4;
        y.armR.rotation.x = -Math.sin(run) * 1.1 - 0.4;
        y.legL.rotation.x = -Math.sin(run) * 0.8;
        y.legR.rotation.x = Math.sin(run) * 0.8;
        y.body.position.y = 3.2 + Math.abs(Math.sin(run)) * 0.35;
        for (let j = 0; j < 4; j++) {
          T.world(S - 1.5, X + (Math.random() - 0.5) * 4, Y + 0.2, tmp);
          this.spray.spawn(tmp.x, tmp.y, tmp.z, (Math.random() - 0.5) * 9, 3 + Math.random() * 5, (Math.random() - 0.5) * 9, 0.7, snowC);
        }
        return;
      }
      const by = this.bigYetis.get(i);
      if (by) by.g.visible = false;
      const yaw = T.yawAt(S) - r.head;
      const pitch = r.grounded || r.grind >= 0 ? Math.atan(T.gradeAt(S)) : Math.atan(T.gradeAt(S)) * 0.5 - Math.max(-0.4, Math.min(0.4, r.vy * 0.02));
      m.root.rotation.set(pitch, yaw, 0, 'YXZ');
      // the Uber as it is done: held for as long as it is held, winding down a moment after it is let go
      const cur = r.uber >= 0 ? r.rider.ubers[r.uber] : null;
      const last = rv.uberShown ? r.rider.ubers[rv.uberShown.slot] : null;
      const ut = cur ?? last;
      const was = rv.uberShown;
      rv.uberShown = uberShow(was, r.uber, cur ? r.uberT / cur.time : 0, ut ? uberRate(r.stats) / ut.time : 0, !r.grounded && r.grind < 0, dt, r.crash > 0);
      const shown = rv.uberShown;
      // the board or skis click back onto the feet: a flash of sparkle there (and a clack for your own rider)
      if (was && shown && r.uber < 0 && was.out >= LOCK && shown.out < LOCK) {
        T.world(S, X, Y + 0.1, tmp);
        for (let j = 0; j < 22; j++) {
          const a = (j / 22) * Math.PI * 2;
          this.sparks.spawn(tmp.x, tmp.y, tmp.z, Math.cos(a) * 4, 1 + Math.random() * 2, Math.sin(a) * 4, 0.35, COL.white);
        }
        if (i === this.follow) sfx.clipIn();
      }
      const uber = shown ? r.rider.ubers[shown.slot] : null;
      m.pose(
        {
          grounded: r.grounded,
          crouch: r.charge,
          chSpin: r.chSpin,
          chFlip: r.chFlip,
          lean: r.lean,
          speed: r.v,
          tuck: r.grounded && r.v > 20 && Math.abs(r.lean) < 0.2 && !r.boosting && r.charge < 0.05,
          spin: r.spin,
          flip: r.flip,
          twist: r.twist,
          spinning: r.spinV !== 0,
          flipping: r.flipV !== 0,
          grab: r.grab,
          grabIn: r.grabHold / GRAB_START,
          tweak: r.tweak,
          uber,
          uberT: uber && shown ? shown.t * uber.time : 0,
          uberEnv: shown?.env,
          uberOut: shown?.out,
          tumble: r.tumble,
          crashing: r.crash > 0,
          grinding: r.grind >= 0,
          shove: r.shoveT > 0 ? 1 - r.shoveT / SHOVE_TIME : 0,
          shoveDir: r.shoveDir,
          boosting: r.boosting || r.rocket > 0,
          t: this.t,
          swYaw: (r.sw ? Math.PI : 0) + r.pivot,
        },
        dt,
      );
      // spinout: the whole rider whirls
      if (r.spinout > 0) m.root.rotation.y += r.spinout * 9;
      const gy = T.groundY(S, X);
      T.world(S, X, gy + 0.05, tmp);
      rv.shadow.position.set(tmp.x, tmp.y, tmp.z);
      const hgt = Math.max(0, Y - gy);
      rv.shadow.scale.setScalar(Math.max(0.3, 1 - hgt * 0.06));
      (rv.shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.05, 0.3 - hgt * 0.02);
      rv.bubble.visible = r.shield > 0;
      if (rv.bubble.visible) (rv.bubble.material as THREE.MeshBasicMaterial).color.setHex(shieldColor(r.looks?.powers?.shield));
      if (rv.bubble.visible) rv.bubble.position.set(m.root.position.x, m.root.position.y + 0.9, m.root.position.z);
      // a power running (Moon Boots, a magnet, a rocket): the rider glows its colour, with a ring on the snow below,
      // fading out over its last second
      let glowLeft = 0;
      let glowC = -1;
      const on = POWER_GLOW.filter(([k]) => (r[k] as number) > 0);
      if (on.length && r.crash <= 0) {
        const [k, c] = on[Math.floor(this.t * 1.5) % on.length];
        glowLeft = Math.min(1, r[k] as number);
        glowC = c;
      }
      if (glowC >= 0) {
        const pulse = 0.8 + Math.sin(this.t * 7 + i) * 0.2;
        // in the air it stays soft, so the trick still shows through it
        const a = glowLeft * (r.grounded || r.grind >= 0 ? 0.85 : 0.55) * pulse;
        const am = rv.aura.material as THREE.SpriteMaterial;
        am.color.setHex(glowC);
        am.opacity = a;
        // just behind the rider as the camera sees them: a halo around them, never a tint over them
        rv.aura.position.set(m.root.position.x, m.root.position.y + 0.95, m.root.position.z);
        VA.subVectors(rv.aura.position, camP).setY(0).normalize();
        rv.aura.position.addScaledVector(VA, 0.7);
        rv.aura.scale.setScalar(3.4 + pulse * 0.6);
        rv.aura.visible = true;
        const rm = rv.ring.material as THREE.MeshBasicMaterial;
        rm.color.setHex(glowC);
        rm.opacity = glowLeft * Math.max(0.25, 1 - hgt * 0.12);
        rv.ring.position.set(rv.shadow.position.x, rv.shadow.position.y + 0.03, rv.shadow.position.z);
        rv.ring.rotation.set(-Math.PI / 2, 0, this.t * 1.5);
        rv.ring.scale.setScalar(2.6 + Math.sin(this.t * 5 + i) * 0.25);
        rv.ring.visible = true;
        // and a few sparkles of it
        if (Math.random() < 0.35) {
          T.world(S, X + (Math.random() - 0.5) * 1.2, Y + 0.3 + Math.random() * 1.4, tmp);
          this.sparks.spawn(tmp.x, tmp.y, tmp.z, (Math.random() - 0.5) * 1.5, 0.5 + Math.random() * 1.5, (Math.random() - 0.5) * 1.5, 0.5, COL.glow.setHex(glowC));
        }
      }
      // an Uber look: what this rider's Uber tricks look like (a power look, so everyone sees it)
      if (shown && r.crash <= 0) {
        const look = r.looks?.powers?.[uberLookSlot(shown.slot)];
        if (look) {
          const T = this.sim!.track;
          const L = this.lookAt;
          T.world(S, X, Y, L.pos);
          T.world(S + 1, X, Y, L.fwd);
          L.fwd.sub(L.pos).normalize();
          T.world(S, X + 1, Y, L.right);
          L.right.sub(L.pos).normalize();
          L.v = r.v;
          L.wind = 0;
          L.aura = rv.aura;
          L.ring = rv.ring;
          L.ringPos.set(rv.shadow.position.x, rv.shadow.position.y + 0.03, rv.shadow.position.z);
          L.ringFade = Math.max(0.2, 1 - hgt * 0.1);
          L.camP = camP;
          L.seed = i;
          this.uberLook(look, L, shown.env, !was || was.slot !== shown.slot);
        }
      }
      if (rv.tag) {
        rv.tag.position.set(m.root.position.x, m.root.position.y + 2.4, m.root.position.z);
        rv.tag.visible = this.camera.position.distanceToSquared(m.root.position) > 64;
      }
      // snow spray off the edges when carving fast; sparks off rails; boost flames
      if ((r.grounded && r.v > 8 && r.crash <= 0) || r.crash > 0) {
        const k = Math.random() < 0.5 ? 0 : Math.min(2, Math.floor(r.v / 14 + Math.abs(r.lean) * 1.5 + (r.crash > 0 ? 2 : 0)));
        for (let j = 0; j < k; j++) {
          T.world(S - 0.6, X + (Math.random() - 0.5) * 0.8, gy + 0.1, tmp);
          const side = -Math.sign(r.lean || 1);
          this.spray.spawn(tmp.x, tmp.y, tmp.z, (Math.random() - 0.5) * 3 + side * Math.abs(r.lean) * 4 * Math.cos(yaw), 1.5 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.3 + Math.random() * 0.3, snowC);
        }
      }
      // (nothing trails behind a rider in the air: it would hide the trick from the camera)
      if (r.grind >= 0 && Math.random() < 0.8) {
        T.world(S, X, Y, tmp);
        this.sparks.spawn(tmp.x, tmp.y, tmp.z, (Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6, 0.35, COL.rail);
      }
      if ((r.boosting || r.rocket > 0 || r.xtreme) && (r.grounded || r.grind >= 0)) {
        const c = boostColor(r.looks?.powers?.boost, this.t + i, COL.x) ?? (r.rocket > 0 ? COL.rocket : r.xtreme ? COL.x.setHSL((this.t * 0.6 + i * 0.1) % 1, 1, 0.6) : boostC);
        for (let j = 0; j < (r.boosting || r.rocket > 0 ? 2 : 1); j++) {
          // (low and a little behind: it trails off the board or skis rather than covering the rider)
          T.world(S - 1.1, X + (Math.random() - 0.5) * 0.5, Y + 0.15 + Math.random() * 0.45, tmp);
          this.boostFx.spawn(tmp.x, tmp.y, tmp.z, (Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2, 0.45, c);
        }
      }
    });
    // only draw the scenery near the rider (the fog hides the rest anyway)
    const fs0 = sim.riders[this.follow]?.s ?? this.camS;
    for (const sg of this.world.segments) {
      const on = sg.s1 > fs0 - 350 && sg.s0 < fs0 + 1150;
      for (const o of sg.objs) o.visible = on;
    }
    // item boxes spin and vanish while taken
    const gems = this.world.gems;
    if (gems) {
      for (const b of this.world.boxes) {
        const p = this.world.gemPos[b.i];
        const up = sim.boxTaken[b.bi][b.k] <= sim.t;
        // a taken gem shrinks away and grows back
        const left = sim.boxTaken[b.bi][b.k] - sim.t;
        const sc = up ? 1 : Math.max(0, 1 - left / 0.3) * 0;
        Q.setFromEuler(E.set(0, this.t * 1.6 + b.k, 0.3));
        S.setScalar(sc + Math.sin(this.t * 4 + b.i) * 0.06 * (up ? 1 : 0));
        V.set(p.x, p.y + Math.sin(this.t * 2.5 + b.i) * 0.25, p.z);
        M.compose(V, Q, S);
        gems.setMatrixAt(b.i, M);
      }
      gems.instanceMatrix.needsUpdate = true;
    }
    this.drawProjectiles(sim);
    this.spray.update(dt, 9);
    this.boostFx.update(dt, 4);
    this.uberFx.update(dt, 1.5);
    this.sparks.update(dt, 4);
    this.updateCamera(dt);
    if (this.fall) {
      const p = this.fall.geometry.attributes.position as THREE.BufferAttribute;
      const a = p.array as Float32Array;
      const cp = this.camera.position;
      const emb = th.embers ? -1 : 1;
      for (let i = 0; i < p.count; i++) {
        const k = i * 3;
        a[k + 1] -= dt * (emb > 0 ? 3 : -2.5);
        a[k] += Math.sin(this.t + i) * dt * 0.8;
        if (a[k + 1] < cp.y - 15 || a[k + 1] > cp.y + 30) {
          a[k] = cp.x + (Math.random() - 0.5) * 80;
          a[k + 1] = emb > 0 ? cp.y + 25 : cp.y - 12;
          a[k + 2] = cp.z + (Math.random() - 0.5) * 80;
        }
        if (Math.abs(a[k] - cp.x) > 45) a[k] = cp.x + (Math.random() - 0.5) * 80;
        if (Math.abs(a[k + 2] - cp.z) > 45) a[k + 2] = cp.z + (Math.random() - 0.5) * 80;
      }
      p.needsUpdate = true;
    }
    this.world.skyGroup.position.copy(this.camera.position);
    // the sun (and its shadow box) follows the rider the camera is on
    const fr = sim.riders[this.follow];
    if (fr) T.world(fr.s + 6, fr.x, fr.y, tmp);
    else T.world(this.camS, this.camX, this.camY, tmp);
    this.sun.target.position.set(tmp.x, tmp.y, tmp.z);
    this.sun.position.set(tmp.x, tmp.y, tmp.z).add(V.set(...th.sunDir).normalize().multiplyScalar(80));
    this.renderer.render(this.scene, this.camera);
  }

  private drawProjectiles(sim: Sim): void {
    const T = sim.track;
    const live = new Set<number>();
    for (const p of sim.projs) {
      live.add(p.id);
      let m = this.projMeshes.get(p.id);
      if (!m) {
        // the shooter's power looks decide what it looks like
        const pw = sim.riders[p.owner]?.looks?.powers ?? {};
        if (p.kind === 'snowball') m = snowballLook(pw.snowball);
        else if (p.kind === 'mine') m = mineLook(pw.mine);
        else if (p.kind === 'avalanche') m = avalancheLook(pw.avalanche);
        else if (p.kind === 'comet') m = cometLook(pw.comet);
        else if (p.kind === 'penguin') m = paradeLook(pw.penguins) ?? penguinModel();
        else if (p.kind === 'decoy') {
          const g = new THREE.OctahedronGeometry(0.95, 0);
          g.scale(1, 1.25, 1);
          m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xff3fa0, flatShading: true, transparent: true, opacity: 0.92 }));
        } else {
          // the yeti that jumps the leader: the same rounded yeti as the rampage, life-size
          const b = beastLook();
          b.g.scale.setScalar(0.55);
          m = b.g;
        }
        this.scene.add(m);
        this.projMeshes.set(p.id, m);
      }
      T.world(p.s, p.x, p.y, tmp);
      m.position.set(tmp.x, tmp.y, tmp.z);
      if (p.kind === 'avalanche') {
        m.scale.setScalar(p.r);
        m.rotation.x += 0.15;
        if (Math.random() < 0.7) this.spray.spawn(tmp.x, tmp.y - p.r, tmp.z, (Math.random() - 0.5) * 8, 4 + Math.random() * 4, (Math.random() - 0.5) * 8, 0.8, COL.white);
        // a wave of snow thrown out to both sides, as wide as it knocks riders down
        for (let j = 0; j < 4; j++) {
          const side = j % 2 ? 1 : -1;
          const out = p.r * 0.7 + Math.random() * (p.r * 0.3 + AVALANCHE_SPRAY);
          const sx = p.x + side * out;
          T.world(p.s + (Math.random() - 0.4) * p.r, sx, T.groundY(p.s, sx) + 0.2 + Math.random() * 1.2, tmp);
          // fly outward across the hill (the course's sideways direction at this point)
          const yaw = T.yawAt(p.s);
          const k = side * (3 + Math.random() * 5);
          this.spray.spawn(tmp.x, tmp.y, tmp.z, -Math.cos(yaw) * k + (Math.random() - 0.5) * 2, 3 + Math.random() * 6, Math.sin(yaw) * k + (Math.random() - 0.5) * 2, 0.6 + Math.random() * 0.4, COL.white);
        }
      } else if (p.kind === 'yeti') {
        // leaps in from the side
        const k = Math.max(0, Math.min(1, 1 - p.ttl / 1.6));
        const side = T.wAt(p.s) + 6;
        T.world(p.s + 3, p.x + (1 - k) * side * (p.x > 0 ? -1 : 1), p.y + Math.sin(k * Math.PI) * 6, tmp);
        m.position.set(tmp.x, tmp.y, tmp.z);
        m.rotation.y = T.yawAt(p.s) + Math.PI;
      } else if (p.kind === 'comet') {
        for (let j = 0; j < 4; j++) this.sparks.spawn(tmp.x + (Math.random() - 0.5) * 2, tmp.y + (Math.random() - 0.5) * 2, tmp.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, 0.7, COL.x.setHSL(0.52 + Math.random() * 0.1, 1, 0.7));
      } else if (p.kind === 'penguin') {
        m.rotation.y = T.yawAt(p.s) + (p.vx > 0 ? -Math.PI / 2 : Math.PI / 2);
        m.rotation.z = Math.sin(this.t * 9 + p.id) * 0.18;
      } else if (p.kind === 'decoy') {
        m.rotation.y = this.t * 1.6;
        (m as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>).material.color.setHSL((this.t * 0.4) % 1, 1, 0.55);
      } else if (p.kind === 'snowball') m.rotation.x += 0.3;
      else m.rotation.y = T.yawAt(p.s);
    }
    for (const [id, m] of this.projMeshes) {
      if (!live.has(id)) {
        m.removeFromParent();
        this.projMeshes.delete(id);
      }
    }
  }

  private updateCamera(dt: number): void {
    const sim = this.sim!;
    const T = sim.track;
    const r = sim.riders[this.follow];
    if (!r) return;
    const cam = this.camera;
    if (this.attract) {
      // orbit slowly around the lead rider
      const a = this.t * 0.25;
      T.world(r.s, r.x, r.y, tmp);
      V.set(tmp.x, tmp.y + 1, tmp.z);
      cam.position.set(V.x + Math.sin(a) * 11, V.y + 4 + Math.sin(this.t * 0.4) * 2, V.z + Math.cos(a) * 11);
      cam.lookAt(V);
      cam.fov = 60;
      cam.updateProjectionMatrix();
      return;
    }
    const k = Math.min(1, dt * 6);
    const back = 5.6 + Math.min(3, r.v * 0.06);
    const targetS = r.s - back;
    // a jump of the rider far along the course (back to the top in a showoff): cut, don't sweep
    if (Math.abs(targetS - this.camS) > 60) {
      this.camS = targetS;
      this.camX = r.x;
      this.camY = T.groundY(targetS, r.x) + 2.5;
    }
    this.camS += (targetS - this.camS) * Math.min(1, dt * 10);
    // straight behind the rider (so the camera never ends up inside a ridge between two trails)
    this.camX += (r.x - this.camX) * Math.min(1, dt * 8);
    const gy = T.groundY(this.camS, this.camX);
    const wantY = Math.max(gy + 2.3, r.y + 2.1 - (r.grounded ? 0 : Math.min(2, (r.y - T.groundY(r.s, r.x)) * 0.3)));
    this.camY += (wantY - this.camY) * Math.min(1, dt * (r.grounded ? 8 : 4));
    T.world(this.camS, this.camX, this.camY, tmp);
    cam.position.set(tmp.x, tmp.y, tmp.z);
    if (this.shake > 0) {
      cam.position.x += (Math.random() - 0.5) * this.shake;
      cam.position.y += (Math.random() - 0.5) * this.shake;
      this.shake = Math.max(0, this.shake - dt * 2.5);
    }
    T.world(r.s + 7, r.x, r.y + 0.6, tmp);
    V2.set(tmp.x, tmp.y, tmp.z);
    cam.lookAt(V2);
    const fov = 66 + Math.min(18, Math.max(0, r.v - 18) * 0.7) + (r.boosting || r.rocket > 0 ? 6 : 0);
    cam.fov += (fov - cam.fov) * Math.min(1, dt * 3);
    cam.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------ the Locker / rider select turntable

  /** one frame of an Uber look on a rider: k how far into the Uber's pose (fades in and out with it), start true on
   * its first frame. Sparks carry most of the rider's speed, so whatever is let off draws a trail a few metres long
   * behind them (never streaming back into the camera); on the turntable a wind blows them back instead. */
  private uberLook(id: string, L: LookAt, k: number, start: boolean): void {
    const tmp = VU;
    const c = COL.glow;
    const at = (ds: number, dx: number, dy: number) => tmp.copy(L.pos).addScaledVector(L.fwd, ds).addScaledVector(L.right, dx).setY(L.pos.y + dy);
    const spawn = (x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, col: THREE.Color, carry: number) => {
      const f = L.v * carry - L.wind * (1 - carry);
      this.uberFx.spawn(x, y, z, vx + L.fwd.x * f, vy + L.fwd.y * f, vz + L.fwd.z * f, life, col);
    };
    let aura = -1;
    let auraScale = 3.4;
    if (id === 'p-ub-comet') {
      // Comet Tail: the rider blazes, flames licking up off them and streaming away behind
      for (let j = 0; j < Math.round(9 * k); j++) {
        at(0, (Math.random() - 0.5) * 1.0, Math.random() * 1.7);
        spawn(tmp.x, tmp.y, tmp.z, (Math.random() - 0.5) * 1.5, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 1.5, 0.3 + Math.random() * 0.35, c.setHSL(0.01 + Math.random() * 0.11, 1, 0.45 + Math.random() * 0.12), 0.8);
      }
      aura = c.setHSL(0.06 + Math.sin(this.t * 23) * 0.02, 1, 0.55).getHex();
    } else if (id === 'p-ub-orbit') {
      // Neon Orbit: two neon streaks, cyan and magenta, circling the rider and leaving a spiral behind
      for (let side = 0; side < 2; side++) {
        for (let j = 0; j < 3; j++) {
          const a = (this.t - j * 0.006) * 11 + side * Math.PI + L.seed;
          at(Math.sin(a) * 1.25, Math.cos(a) * 1.25, 0.95 + Math.sin(a * 0.5) * 0.45);
          spawn(tmp.x, tmp.y, tmp.z, 0, 0.2, 0, 0.5, c.setHex(side ? 0xff3df0 : 0x39f3ff).multiplyScalar(k), 0.85);
        }
      }
      aura = 0x9a3dff;
    } else if (id === 'p-ub-nova') {
      // Supernova: goes off in a huge rainbow burst, then keeps throwing out sparks of every colour, in a pulsing halo
      const n = start ? 110 : Math.round(5 * k);
      const sp = start ? 13 : 6;
      at(0, 0, 0.95);
      for (let j = 0; j < n; j++) {
        const u = Math.random() * 2 - 1;
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(1 - u * u) * sp * (0.6 + Math.random() * 0.4);
        spawn(tmp.x, tmp.y, tmp.z, Math.cos(a) * r, u * sp, Math.sin(a) * r, start ? 0.9 : 0.6, c.setHSL(Math.random(), 1, 0.55), 0.9);
      }
      aura = c.setHSL((this.t * 1.6) % 1, 1, 0.6).getHex();
      auraScale = 5 + Math.sin(this.t * 12) * 0.8;
    }
    else if (id === 'p-ub-bubbles') {
      // Bubble Stream: soft bubbles in pastel colours float up off the rider and drift away slowly
      if (Math.random() < 0.7 * k)
        for (let j = 0; j < 2; j++) {
          at((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 1.2, 0.3 + Math.random() * 1.4);
          spawn(tmp.x, tmp.y, tmp.z, (Math.random() - 0.5) * 0.8, 1.6 + Math.random() * 1.2, (Math.random() - 0.5) * 0.8, 0.9 + Math.random() * 0.5, c.setHSL(0.5 + Math.random() * 0.4, 0.8, 0.75), 0.88);
        }
      aura = 0x9fe8ff;
    } else if (id === 'p-ub-frost') {
      // Frostbite: ice crystals stream off behind, with white snowflakes glittering round the rider
      for (let j = 0; j < Math.round(6 * k); j++) {
        at((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 1.1, 0.2 + Math.random() * 1.5);
        const white = Math.random() < 0.4;
        spawn(tmp.x, tmp.y, tmp.z, (Math.random() - 0.5) * 2, (Math.random() - 0.3) * 1.5, (Math.random() - 0.5) * 2, 0.4 + Math.random() * 0.4, white ? c.setHex(0xffffff) : c.setHSL(0.53 + Math.random() * 0.05, 0.9, 0.7), 0.82);
      }
      aura = 0x7fd8ff;
    } else if (id === 'p-ub-zap') {
      // Thunderbolt: jagged bolts of blue-white sparks crack off the rider, and the glow strobes
      for (let b = 0; b < 2; b++) {
        if (Math.random() > 0.8 * k) continue;
        let ds = 0;
        let dx = 0;
        let dy = 0.4 + Math.random() * 1.0;
        const dir = Math.random() * Math.PI * 2;
        const lift = (Math.random() - 0.5) * 0.25;
        for (let j = 0; j < 16; j++) {
          ds += Math.cos(dir) * 0.15 + (Math.random() - 0.5) * 0.16;
          dx += Math.sin(dir) * 0.15 + (Math.random() - 0.5) * 0.16;
          dy += lift + (Math.random() - 0.5) * 0.2;
          at(ds, dx, dy);
          spawn(tmp.x, tmp.y, tmp.z, 0, 0, 0, 0.16 + Math.random() * 0.08, c.setHSL(0.58 + Math.random() * 0.06, 1, 0.7 + Math.random() * 0.25), 1);
        }
      }
      aura = Math.random() < 0.3 ? 0xffffff : 0x4aa8ff;
    } else if (id === 'p-ub-ghost') {
      // Ghost Mist: pale green wisps that hang in the air where the rider has been
      for (let j = 0; j < Math.round(3 * k); j++) {
        at((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 1.0, 0.2 + Math.random() * 1.6);
        spawn(tmp.x, tmp.y, tmp.z, (Math.random() - 0.5) * 0.6, 0.3 + Math.random() * 0.5, (Math.random() - 0.5) * 0.6, 0.9 + Math.random() * 0.6, c.setHSL(0.33 + Math.random() * 0.05, 0.7, 0.75 + Math.random() * 0.15), 0.6);
      }
      aura = 0x7dffb0;
    } else if (id === 'p-ub-hearts') {
      // Heartbreaker: two strands, pink and red, spiral up round the rider like a double helix
      for (let side = 0; side < 2; side++) {
        const a = this.t * 8 + side * Math.PI + L.seed;
        const h = (this.t * 1.6 + side * 0.5) % 1;
        at(Math.sin(a) * 0.95, Math.cos(a) * 0.95, 0.1 + h * 2.0);
        spawn(tmp.x, tmp.y, tmp.z, 0, 0.8, 0, 0.7, c.setHex(side ? 0xff2d55 : 0xff8ad8).multiplyScalar(0.6 + 0.4 * k), 0.85);
      }
      aura = 0xff5fa8;
    } else if (id === 'p-ub-galaxy') {
      // Galaxy Swirl: a flat disc of stars (violet, blue, white) wheeling round the rider's waist
      for (let j = 0; j < Math.round(5 * k); j++) {
        const rr = 0.6 + Math.random() * 1.6;
        const a = this.t * (4 / rr) + Math.random() * Math.PI * 2;
        at(Math.sin(a) * rr, Math.cos(a) * rr, 0.9 + (Math.random() - 0.5) * 0.2);
        const pick = Math.random();
        spawn(tmp.x, tmp.y, tmp.z, 0, 0, 0, 0.45, pick < 0.4 ? c.setHex(0xffffff) : c.setHSL(0.68 + pick * 0.15, 1, 0.65), 0.95);
      }
      aura = 0x6a4dff;
    } else if (id === 'p-ub-tornado') {
      // Rainbow Tornado: a twister of every colour, wider at the top, whirling up round the rider
      for (let j = 0; j < Math.round(8 * k); j++) {
        const h = Math.random();
        const a = this.t * 14 + h * 9 + Math.random() * 0.4;
        const rr = 0.5 + h * 1.6;
        at(Math.sin(a) * rr, Math.cos(a) * rr, -0.3 + h * 3.2);
        spawn(tmp.x, tmp.y, tmp.z, 0, 1.2, 0, 0.35, c.setHSL((h + this.t * 0.5) % 1, 1, 0.6), 0.95);
      }
      aura = c.setHSL((this.t * 0.8) % 1, 1, 0.65).getHex();
      auraScale = 4.6;
    } else if (id === 'p-ub-fireworks') {
      // Fireworks: shells go off all round the rider, each a ball of sparks in one colour that falls away
      if (start || Math.random() < 0.09 * k + (start ? 1 : 0)) {
        at((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3.5, 0.8 + Math.random() * 2.2);
        const hue = Math.random();
        for (let j = 0; j < 40; j++) {
          const u = Math.random() * 2 - 1;
          const a = Math.random() * Math.PI * 2;
          const r = Math.sqrt(1 - u * u) * 5;
          spawn(tmp.x, tmp.y, tmp.z, Math.cos(a) * r, u * 5, Math.sin(a) * r, 0.7 + Math.random() * 0.3, c.setHSL(hue + (Math.random() - 0.5) * 0.04, 1, 0.6), 0.9);
        }
      }
      aura = 0xffd27a;
    } else if (id === 'p-ub-blackhole') {
      // Black Hole: sparks are pulled in from all round into the rider, in a dark violet swirl
      for (let j = 0; j < Math.round(7 * k); j++) {
        const u = Math.random() * 2 - 1;
        const a = Math.random() * Math.PI * 2;
        const rr = 2.6 + Math.random() * 0.8;
        const ex = Math.cos(a) * Math.sqrt(1 - u * u);
        const ez = Math.sin(a) * Math.sqrt(1 - u * u);
        at(ex * rr, ez * rr, 0.95 + u * rr * 0.7);
        const life = 0.55;
        // straight in (plus a little swirl round)
        const sw = 2.5;
        const vin = rr / life;
        const vx = -(L.fwd.x * ex + L.right.x * ez) * vin + (L.right.x * ex - L.fwd.x * ez) * sw;
        const vz = -(L.fwd.z * ex + L.right.z * ez) * vin + (L.right.z * ex - L.fwd.z * ez) * sw;
        spawn(tmp.x, tmp.y, tmp.z, vx, -u * rr * 0.7 / life, vz, life, c.setHSL(0.75 + Math.random() * 0.08, 1, 0.35 + Math.random() * 0.3), 1);
      }
      aura = 0x3a0a6a;
      auraScale = 4.2 + Math.sin(this.t * 6) * 0.5;
    }
    if (aura < 0) return;
    const am = L.aura.material as THREE.SpriteMaterial;
    am.color.setHex(aura);
    am.opacity = 0.75 * k;
    // just behind the rider as the camera sees them: a halo around them, never a tint over them
    L.aura.position.set(L.pos.x, L.pos.y + 0.95, L.pos.z);
    VA.subVectors(L.aura.position, L.camP).setY(0).normalize();
    L.aura.position.addScaledVector(VA, 0.7);
    L.aura.scale.setScalar(auraScale);
    L.aura.visible = true;
    if (id === 'p-ub-nova' || id === 'p-ub-tornado' || id === 'p-ub-blackhole') {
      const rm = L.ring.material as THREE.MeshBasicMaterial;
      rm.color.setHex(aura);
      rm.opacity = k * L.ringFade;
      L.ring.position.copy(L.ringPos);
      L.ring.rotation.set(-Math.PI / 2, 0, this.t * 3);
      L.ring.scale.setScalar(3.5 + Math.sin(this.t * 12) * 0.6);
      L.ring.visible = true;
    }
  }

  showObject(obj: THREE.Object3D | null, scale = 1): void {
    if (this.showExtra) this.showExtra.removeFromParent();
    this.showExtra = obj;
    if (!obj || !this.showroom) return;
    obj.scale.multiplyScalar(scale);
    this.showroom.add(obj);
    if (this.showModel) this.showModel.root.visible = false;
  }
  showExtra: THREE.Object3D | null = null;

  showRider(riderId: string, outfit: number, gear: string, looks?: import('../data/cosmetics').Looks, accent = 0xff3b6b): void {
    if (!this.showroom) {
      this.clear();
      this.attract = false;
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.3, 24), mat(0xf2f6ff));
      floor.position.y = -0.15;
      g.add(floor);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.06, 6, 40), mat(accent, 0.8));
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
      for (let i = 0; i < 16; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8 + Math.random() * 14, 0.6), mat(i % 2 ? 0x1a2a5a : 0x2a1a5a));
        const a = (i / 16) * Math.PI * 2;
        b.position.set(Math.sin(a) * 14, 0, Math.cos(a) * 14);
        g.add(b);
      }
      this.scene.add(g);
      this.scene.fog = new THREE.Fog(0x0b1030, 10, 40);
      this.scene.background = new THREE.Color(0x0b1030);
      this.hemi.color.set(0xbfd4ff);
      this.hemi.groundColor.set(0x334);
      this.sun.color.set(0xffffff);
      this.sun.position.set(3, 6, 5);
      this.sun.target.position.set(0, 0, 0);
      this.showroom = g;
    }
    if (this.showModel) this.showModel.dispose();
    if (this.showExtra) this.showExtra.removeFromParent();
    this.showExtra = null;
    const r = riderById(riderId);
    this.showModel = new RiderModel(r, outfit, gear, looks);
    this.showroom.add(this.showModel.root);
    this.showRiderDef = r;
    this.showUber = null;
    this.su = { i: 0, p: 0, rest: 0.4, lift: 0, show: null };
  }

  /** the Store's Uber look preview: hop up off the stand, do the Uber (each of the slots in turn), wind down, land, rest, again */
  private showUberStep(m: RiderModel, dt: number): void {
    const U = this.showUber!;
    const rider = this.showRiderDef!;
    const st = this.su;
    const slots = U.slots.filter((s) => rider.ubers[s]);
    if (!slots.length) return;
    let air = true;
    let start = false;
    const slot = slots[st.i % slots.length];
    const u = rider.ubers[slot];
    const rate = uberRate(rider.stats) / u.time;
    if (st.rest > 0) {
      // standing on the stand between goes (the hop up takes the last moment of it)
      st.rest -= dt;
      air = st.rest < 0.25;
      if (st.rest <= 0) st.p = 0;
    } else {
      const doing = st.p < 1;
      if (doing) st.p += rate * dt;
      const was = st.show;
      st.show = uberShow(was, doing ? slot : -1, st.p, rate, true, dt);
      start = !was && !!st.show;
      if (was && !st.show) {
        st.rest = 0.9;
        st.i++;
        air = false;
      }
    }
    st.lift += ((air ? 1.1 : 0) - st.lift) * Math.min(1, dt * 7);
    const sh = st.show;
    const shownU = sh ? rider.ubers[sh.slot] : null;
    m.pose({ grounded: !air, crouch: 0, lean: 0, speed: 12, tuck: false, spin: 0, flip: 0, grab: 0, uber: shownU, uberT: sh && shownU ? sh.t * shownU.time : 0, uberEnv: sh?.env, uberOut: sh?.out, tumble: 0, crashing: false, grinding: false, boosting: false, t: this.t }, dt);
    m.root.position.y = 0.14 + st.lift;
    if (!sh || !this.showroom) return;
    if (!this.showGlow) {
      const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false }));
      const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ringTex(), transparent: true, depthWrite: false }));
      this.showGlow = { aura, ring };
    }
    const G = this.showGlow;
    if (G.aura.parent !== this.showroom) this.showroom.add(G.aura, G.ring);
    const L = this.lookAt;
    const a = m.root.rotation.y;
    L.pos.copy(m.root.position);
    L.fwd.set(Math.sin(a), 0, Math.cos(a));
    L.right.set(Math.cos(a), 0, -Math.sin(a));
    L.v = 0;
    L.wind = 8;
    L.aura = G.aura;
    L.ring = G.ring;
    L.ringPos.set(0, 0.03, 0);
    L.ringFade = 1;
    L.camP = this.camera.position;
    L.seed = 0;
    this.uberLook(U.look, L, sh.env, start);
  }

  private renderShowroom(dt: number): void {
    const m = this.showModel;
    const cam = this.camera;
    const wide = innerWidth / innerHeight > 1.2;
    cam.position.set(wide ? -1.5 : 0, 1.3, 5.6);
    cam.lookAt(wide ? -1.5 : 0, wide ? 0.35 : 0.1, 0);
    cam.fov = 50;
    cam.updateProjectionMatrix();
    if (this.showExtra) this.showExtra.rotation.y = this.t * 0.6;
    if (this.showGlow) this.showGlow.aura.visible = this.showGlow.ring.visible = false;
    if (m && this.showUber) {
      // (the camera stands back and looks up a little, to fit the rider in the air and the gear flying round them)
      cam.position.set(wide ? -1.8 : 0, 1.9, 7.2);
      cam.lookAt(wide ? -1.8 : 0, 1.2, 0);
      m.root.rotation.y = this.t * 0.6;
      this.showUberStep(m, dt);
      this.uberFx.update(dt, 1.5);
    } else if (m) {
      m.root.rotation.y = this.showPose?.angle ?? this.t * 0.6;
      const tr = Math.sin(this.t * 0.8);
      const P = this.showPose;
      m.pose({ grounded: !P || !!P.ground || !!P.grind, crouch: 0, lean: P?.lean ?? (P ? 0 : Math.sin(this.t * 1.3) * 0.4), swYaw: P?.sw ? Math.PI : 0, shove: P?.shove, shoveDir: P?.shoveDir, speed: 12, tuck: false, spin: 0, flip: 0, grab: P?.grab ?? 0, tweak: P?.tweak ?? false, uber: P?.uber ?? null, uberT: P?.uberT ?? 0, uberEnv: P?.env, uberOut: P?.out, grabIn: P?.grabIn, tumble: 0, crashing: false, grinding: !!P?.grind, boosting: false, t: this.t }, dt);
      void tr;
      // boots on the stand, so the board or skis sit on top of it rather than inside it
      m.root.position.y = 0.14;
    }
    this.renderer.render(this.scene, cam);
  }
}

function nameTag(text: string, color: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.font = 'italic 900 34px "Arial Black", Impact, sans-serif';
  g.textAlign = 'center';
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(0,0,0,0.75)';
  g.strokeText(text.slice(0, 14), 128, 44);
  g.fillStyle = color;
  g.fillText(text.slice(0, 14), 128, 44);
  const t = new THREE.CanvasTexture(c);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(1.5, 0.375, 1);
  return s;
}

function yetiModel(): THREE.Group {
  const g = new THREE.Group();
  const fur = 0xeef4ff;
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 0), mat(fur));
  body.scale.set(1, 1.3, 0.9);
  body.position.y = 1.8;
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 0), mat(fur));
  head.position.y = 3.5;
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.2), mat(0x6a8fb5));
  face.position.set(0, 3.4, 0.6);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.05), mat(0xff2020, 1));
  eyeL.position.set(-0.2, 3.5, 0.72);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.2;
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.8, 0.5), mat(fur));
  armL.position.set(-1.5, 2.6, 0.3);
  armL.rotation.z = -2.4;
  const armR = armL.clone();
  armR.position.x = 1.5;
  armR.rotation.z = 2.4;
  g.add(body, head, face, eyeL, eyeR, armL, armR);
  return g;
}

/** a penguin: black back, white front, orange beak and feet */
function penguinModel(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.45, 4, 10), new THREE.MeshStandardMaterial({ color: 0x1b1d26, roughness: 0.6 }));
  body.position.y = 0.6;
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 10), new THREE.MeshStandardMaterial({ color: 0xf6f8ff, roughness: 0.7 }));
  belly.scale.set(1, 1.45, 0.6);
  belly.position.set(0, 0.55, 0.15);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), new THREE.MeshStandardMaterial({ color: 0x1b1d26, roughness: 0.6 }));
  head.position.y = 1.12;
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0xff9a1f }));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 1.1, 0.27);
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  eyeL.position.set(-0.09, 1.18, 0.2);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.09;
  const feet = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.22), new THREE.MeshStandardMaterial({ color: 0xff9a1f }));
  feet.position.set(0, 0.03, 0.08);
  for (const x of [-0.33, 0.33]) {
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.18), new THREE.MeshStandardMaterial({ color: 0x1b1d26 }));
    fl.position.set(x, 0.65, 0);
    fl.rotation.z = x > 0 ? -0.4 : 0.4;
    g.add(fl);
  }
  g.add(body, belly, head, beak, eyeL, eyeR, feet);
  g.scale.setScalar(1.3);
  return g;
}

/** the Yeti Rampage: a giant shaggy yeti, about 7 m tall, built to run */
function bigYeti(): { g: THREE.Group; body: THREE.Group; armL: THREE.Group; armR: THREE.Group; legL: THREE.Group; legR: THREE.Group } {
  const fur = new THREE.MeshStandardMaterial({ color: 0xeef3fb, roughness: 0.95, flatShading: true });
  const skin = new THREE.MeshStandardMaterial({ color: 0x5d7a99, roughness: 0.7 });
  const g = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 3.2;
  g.add(body);
  const torso = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 1), fur);
  torso.scale.set(1.15, 1.25, 0.95);
  body.add(torso);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 1), fur);
  head.position.set(0, 2.2, 0.35);
  body.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), skin);
  face.scale.set(1, 0.85, 0.55);
  face.position.set(0, 2.1, 1.0);
  body.add(face);
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), new THREE.MeshBasicMaterial({ color: 0x2a0d14 }));
  mouth.scale.set(1.1, 0.75, 0.4);
  mouth.position.set(0, 1.85, 1.28);
  body.add(mouth);
  for (const x of [-0.24, 0.24]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe24a }));
    eye.position.set(x, 2.35, 1.2);
    body.add(eye);
  }
  const limb = (x: number, y: number, len: number, r: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), fur);
    m.position.y = -len / 2 - r * 0.4;
    pivot.add(m);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(r * 1.15, 10, 8), skin);
    hand.position.y = -len - r;
    pivot.add(hand);
    return pivot;
  };
  const armL = limb(-1.85, 1.1, 2.3, 0.45);
  const armR = limb(1.85, 1.1, 2.3, 0.45);
  body.add(armL, armR);
  const legL = limb(-0.8, 1.6, 1.4, 0.55);
  const legR = limb(0.8, 1.6, 1.4, 0.55);
  g.add(legL, legR);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return { g, body, armL, armR, legL, legR };
}
