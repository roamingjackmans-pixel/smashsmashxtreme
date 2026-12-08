// Keyboard and gamepad, read into one Input each frame.
//   Steer / spin: A D or arrows     Tuck / flips: W S or arrows    Jump (hold to crouch): Space
//   Grabs: J K L I (alone or two at once)    Boost: Shift    Item: E    Shove: F    Pause: Esc
import { noInput, type Input } from './game/sim';

const down = new Set<string>();
let pressed = new Set<string>();
window.addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (!down.has(e.code)) pressed.add(e.code);
  down.add(e.code);
});
window.addEventListener('keyup', (e) => down.delete(e.code));
window.addEventListener('blur', () => down.clear());

export function wasPressed(code: string): boolean {
  return pressed.has(code);
}
export function endFrame(): void {
  pressed = new Set();
  padPrev = padNow;
}

let padNow: boolean[] = [];
let padPrev: boolean[] = [];
export function padPressed(i: number): boolean {
  return !!padNow[i] && !padPrev[i];
}

/** touch controls write here */
export const touch = { steer: 0, up: 0, jump: false, grabs: 0, boost: false, item: false };

export function readInput(): Input {
  const k = (c: string) => down.has(c);
  const inp = noInput();
  inp.steer = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0);
  inp.up = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0);
  inp.jump = k('Space');
  inp.grabs = (k('KeyJ') ? 1 : 0) | (k('KeyK') ? 2 : 0) | (k('KeyL') ? 4 : 0) | (k('KeyI') ? 8 : 0);
  inp.boost = k('ShiftLeft') || k('ShiftRight');
  inp.item = k('KeyE');
  inp.shove = k('KeyF');
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = pads && [...pads].find((p) => p);
  padNow = gp ? gp.buttons.map((b) => b.pressed) : [];
  if (gp) {
    const ax = gp.axes[0] ?? 0;
    const ay = gp.axes[1] ?? 0;
    if (Math.abs(ax) > 0.2) inp.steer = ax;
    if (Math.abs(ay) > 0.3) inp.up = -ay;
    const b = (i: number) => !!gp.buttons[i]?.pressed;
    if (b(14)) inp.steer = -1;
    if (b(15)) inp.steer = 1;
    if (b(12)) inp.up = 1;
    if (b(13)) inp.up = -1;
    inp.jump ||= b(0);
    inp.grabs |= (b(4) ? 1 : 0) | (b(5) ? 2 : 0) | (b(6) ? 4 : 0) | (b(7) ? 8 : 0);
    inp.boost ||= b(2);
    inp.item ||= b(1);
    inp.shove ||= b(3);
  }
  if (touch.steer) inp.steer = touch.steer;
  if (touch.up) inp.up = touch.up;
  inp.jump ||= touch.jump;
  inp.grabs |= touch.grabs;
  inp.boost ||= touch.boost;
  inp.item ||= touch.item;
  return inp;
}
