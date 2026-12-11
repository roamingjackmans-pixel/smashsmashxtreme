// Keyboard, gamepad and touch, read into one Input each frame.
//   Keyboard: steer/spin A D or arrows · tuck/flips W S · jump (hold to crouch) Space · grabs J K L I · boost Shift
//             item E · shove F · pause Esc
//   Gamepad (standard layout): stick or d-pad steer/spin and tuck/flip · A jump · LB RB LT RT grabs · X boost
//             B item · Y shove · Start pause. In menus: stick/d-pad move, A select, B back.
import { noInput, type Input } from './game/sim';

const down = new Set<string>();
let pressed = new Set<string>();
/** true when the last thing touched was a gamepad (the HUD shows pad buttons then) */
export let usingPad = false;
const deviceListeners: (() => void)[] = [];
export function onDevice(f: () => void): void {
  deviceListeners.push(f);
}
function setDevice(pad: boolean): void {
  if (usingPad === pad) return;
  usingPad = pad;
  document.body.classList.toggle('pad', pad);
  deviceListeners.forEach((f) => f());
}

window.addEventListener('keydown', (e) => {
  setDevice(false);
  if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (!down.has(e.code)) pressed.add(e.code);
  down.add(e.code);
});
window.addEventListener('keyup', (e) => down.delete(e.code));
window.addEventListener('blur', () => down.clear());
window.addEventListener('pointerdown', () => setDevice(false));

export function wasPressed(code: string): boolean {
  return pressed.has(code);
}

// ------------------------------------------------------------------ gamepad

export const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
let gp: Gamepad | null = null;
let padNow: boolean[] = [];
let padPrev: boolean[] = [];
/** stick flicks: from the middle to the edge in under 0.16 s, once per tilt */
const flick = { x: { t0: -1, fired: false, ev: 0 }, y: { t0: -1, fired: false, ev: 0 } };
function flickAxis(f: { t0: number; fired: boolean; ev: number }, a: number, now: number): void {
  f.ev = 0;
  if (Math.abs(a) < 0.3) {
    f.t0 = -1;
    f.fired = false;
    return;
  }
  if (f.t0 < 0) f.t0 = now;
  if (!f.fired && Math.abs(a) > 0.85) {
    f.fired = true;
    if (now - f.t0 < 0.16) f.ev = Math.sign(a);
  }
}
/** menu directions from the stick, as if they were buttons: held and repeating */
let stickDir = '';
let stickHeld = 0;
let stickFire = '';

/** read the first connected pad; call once at the start of every frame */
export function pollPad(dt: number): void {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  gp = null;
  for (const p of pads ?? []) if (p && p.connected !== false) {
    gp = p;
    break;
  }
  padNow = gp ? gp.buttons.map((b) => b.pressed || b.value > 0.5) : [];
  if (padNow.some(Boolean)) setDevice(true);
  // stick as menu directions: one move on tilt, then repeats while held
  stickFire = '';
  const ax = gp?.axes[0] ?? 0;
  const ay = gp?.axes[1] ?? 0;
  const now = performance.now() / 1000;
  flickAxis(flick.x, ax, now);
  flickAxis(flick.y, ay, now);
  const dir = Math.abs(ax) > 0.6 && Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 'right' : 'left') : Math.abs(ay) > 0.6 ? (ay > 0 ? 'down' : 'up') : '';
  if (dir) setDevice(true);
  if (dir !== stickDir) {
    stickDir = dir;
    stickHeld = 0;
    stickFire = dir;
  } else if (dir) {
    stickHeld += dt;
    if (stickHeld > 0.42) {
      stickHeld -= 0.13;
      stickFire = dir;
    }
  }
}

export function endFrame(): void {
  pressed = new Set();
  padPrev = padNow;
}

export function padPressed(i: number): boolean {
  return !!padNow[i] && !padPrev[i];
}
/** the right stick (x right, y down), with a small dead zone: menus scroll with it */
export function rightStick(): { x: number; y: number } {
  const dz = (v: number) => (Math.abs(v) < 0.2 ? 0 : (v - Math.sign(v) * 0.2) / 0.8);
  return { x: dz(gp?.axes[2] ?? 0), y: dz(gp?.axes[3] ?? 0) };
}
export function padConnected(): boolean {
  return !!gp;
}
/** a menu direction this frame from the d-pad, the stick or the arrow keys: 'up' | 'down' | 'left' | 'right' | '' */
export function menuDir(): string {
  if (padPressed(PAD.UP)) return 'up';
  if (padPressed(PAD.DOWN)) return 'down';
  if (padPressed(PAD.LEFT)) return 'left';
  if (padPressed(PAD.RIGHT)) return 'right';
  if (stickFire) return stickFire;
  // arrow keys drive the menus too
  if (pressed.has('ArrowUp')) return 'up';
  if (pressed.has('ArrowDown')) return 'down';
  if (pressed.has('ArrowLeft')) return 'left';
  if (pressed.has('ArrowRight')) return 'right';
  return '';
}

/** a short buzz on pads that can */
export function rumble(strength: number, ms: number): void {
  if (!gp || !usingPad) return;
  const act = (gp as Gamepad & { vibrationActuator?: { playEffect?: (t: string, p: object) => Promise<unknown> } }).vibrationActuator;
  act?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strength), weakMagnitude: Math.min(1, strength * 0.7) })?.catch(() => {});
}

/** touch controls write here */
export const touch = { steer: 0, up: 0, jump: false, grabs: 0, boost: false, item: false };

export function readInput(): Input {
  const k = (c: string) => down.has(c);
  const inp = noInput();
  inp.steer = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0);
  // (a tap back quicker than a frame still counts for one: riding switch, a tap back turns you round)
  const back = (c: string) => down.has(c) || pressed.has(c);
  inp.up = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (back('KeyS') || back('ArrowDown') ? 1 : 0);
  inp.jump = k('Space');
  inp.grabs = (k('KeyJ') ? 1 : 0) | (k('KeyK') ? 2 : 0) | (k('KeyL') ? 4 : 0) | (k('KeyI') ? 8 : 0);
  inp.boost = k('ShiftLeft') || k('ShiftRight');
  inp.item = k('KeyE');
  inp.shove = k('KeyF');
  if (gp) {
    const ax = gp.axes[0] ?? 0;
    const ay = gp.axes[1] ?? 0;
    // a small dead zone, then the full range (so a light tilt still carves)
    if (Math.abs(ax) > 0.18) inp.steer = Math.sign(ax) * Math.min(1, (Math.abs(ax) - 0.18) / 0.7);
    if (Math.abs(ay) > 0.3) inp.up = -Math.sign(ay) * Math.min(1, (Math.abs(ay) - 0.3) / 0.55);
    const b = (i: number) => !!padNow[i];
    if (b(PAD.LEFT)) inp.steer = -1;
    if (b(PAD.RIGHT)) inp.steer = 1;
    if (b(PAD.UP)) inp.up = 1;
    if (b(PAD.DOWN)) inp.up = -1;
    inp.jump ||= b(PAD.A);
    inp.grabs |= (b(PAD.LB) ? 1 : 0) | (b(PAD.RB) ? 2 : 0) | (b(PAD.LT) ? 4 : 0) | (b(PAD.RT) ? 8 : 0);
    inp.boost ||= b(PAD.X);
    inp.item ||= b(PAD.B);
    inp.shove ||= b(PAD.Y);
    inp.flickX = flick.x.ev;
    inp.flickY = -flick.y.ev;
  }
  if (touch.steer) inp.steer = touch.steer;
  if (touch.up) inp.up = touch.up;
  inp.jump ||= touch.jump;
  inp.grabs |= touch.grabs;
  inp.boost ||= touch.boost;
  inp.item ||= touch.item;
  return inp;
}
