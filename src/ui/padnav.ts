// Menus by gamepad (and arrow keys / Enter while a pad is in use): the stick or d-pad moves a highlight to the nearest
// thing in that direction, A presses it, B goes back. Works on whatever screen is on top (a pop-up over a menu wins).
import { menuDir, padPressed, PAD, usingPad, wasPressed } from '../input';

const CLICKABLE = 'button:not(:disabled), [data-r], [data-acct], input[type=range]';
let focused: HTMLElement | null = null;
/** who the highlight was on, so it can find the same button again after a screen redraws itself */
let focusKey = '';
let focusRect: DOMRect | null = null;
let lastTop: HTMLElement | null = null;

/** a button's identity across redraws: its data-* attributes, else its tag and text */
function keyOf(el: HTMLElement): string {
  const data = el
    .getAttributeNames()
    .filter((n) => n.startsWith('data-') && n !== 'data-pad-start')
    .map((n) => `${n}=${el.getAttribute(n)}`)
    .join('&');
  return data || `${el.tagName}:${(el.textContent ?? '').trim().slice(0, 40)}`;
}

/** after a redraw: the same button if it is still there and usable, else whatever now sits nearest to where it was */
function relocate(list: HTMLElement[]): HTMLElement | null {
  if (!focusKey) return null;
  const same = list.find((e) => keyOf(e) === focusKey);
  if (same) return same;
  if (!focusRect) return null;
  const cx = focusRect.left + focusRect.width / 2;
  const cy = focusRect.top + focusRect.height / 2;
  let best: HTMLElement | null = null;
  let bd = 140;
  for (const e of list) {
    const r = e.getBoundingClientRect();
    const d = Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

function topScreen(ui: HTMLElement): HTMLElement | null {
  const screens = [...ui.querySelectorAll<HTMLElement>(':scope > .screen')].filter((s) => !s.classList.contains('hidden'));
  return screens[screens.length - 1] ?? null;
}

function visible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
}

function candidates(ui: HTMLElement): HTMLElement[] {
  const top = topScreen(ui);
  if (!top) return [];
  const list = [...top.querySelectorAll<HTMLElement>(CLICKABLE)];
  // the account chip lives outside the screens; it counts while it is showing
  const chip = ui.querySelector<HTMLElement>('.topright [data-acct]');
  if (chip && top.style.zIndex === '') list.push(chip);
  return list.filter((el) => visible(el) && !el.classList.contains('lock'));
}

function setFocus(el: HTMLElement | null): void {
  focused?.classList.remove('padfocus');
  focused = el;
  if (el) {
    focusKey = keyOf(el);
    focusRect = el.getBoundingClientRect();
    el.classList.add('padfocus');
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

/** the element a fresh screen should start on */
function defaultFocus(list: HTMLElement[]): HTMLElement | null {
  return list.find((e) => e.matches('[data-pad-start]')) ?? list.find((e) => e.matches('.rcard.sel')) ?? list.find((e) => e.matches('.btn:not(.back)')) ?? list[0] ?? null;
}

function move(list: HTMLElement[], dir: string): void {
  if (!focused || !list.includes(focused)) {
    setFocus(relocate(list) ?? defaultFocus(list));
    return;
  }
  const a = focused.getBoundingClientRect();
  const ax = a.left + a.width / 2;
  const ay = a.top + a.height / 2;
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const el of list) {
    if (el === focused) continue;
    const b = el.getBoundingClientRect();
    const bx = b.left + b.width / 2;
    const by = b.top + b.height / 2;
    const dx = bx - ax;
    const dy = by - ay;
    let along: number;
    let across: number;
    if (dir === 'up') [along, across] = [-dy, dx];
    else if (dir === 'down') [along, across] = [dy, dx];
    else if (dir === 'left') [along, across] = [-dx, dy];
    else [along, across] = [dx, dy];
    // only things roughly in the direction pressed
    if (along <= 4 || Math.abs(across) > along * 1.8) continue;
    // prefer things straight ahead: sideways distance costs more than forward distance
    const score = along + Math.abs(across) * 2.2;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  if (best) setFocus(best);
}

/** B / Back: the screen's own back or cancel button, if it has one */
function back(top: HTMLElement): void {
  const b = top.querySelector<HTMLElement>('[data-back], [data-x], [data-res], [data-next]');
  if (b && visible(b)) b.click();
}

/** run once a frame while menus could be showing; returns true if it used this frame's input. `escBack`: Esc goes back too
 * (not during a run, where Esc is pause) */
export function padNav(ui: HTMLElement, escBack: boolean): boolean {
  const top = topScreen(ui);
  if (!top) {
    setFocus(null);
    return false;
  }
  // a different screen starts on its own default; only a screen redrawing itself keeps the highlight where it was
  if (top !== lastTop) {
    lastTop = top;
    focused?.classList.remove('padfocus');
    focused = null;
    focusKey = '';
    focusRect = null;
  }
  const list = candidates(ui);
  if (!list.length) return false;
  // the screen redrew itself (the Locker after a +, say): keep the highlight on the same button
  if (focused && !list.includes(focused)) {
    const again = relocate(list);
    focused.classList.remove('padfocus');
    focused = null;
    if (again) setFocus(again);
  }
  if (!focused && usingPad) setFocus(defaultFocus(list));
  const dir = menuDir();
  if (dir) {
    // left/right on a slider changes it
    if (focused instanceof HTMLInputElement && focused.type === 'range' && (dir === 'left' || dir === 'right')) {
      const step = Number(focused.step) || 0.05;
      focused.value = String(Math.max(Number(focused.min), Math.min(Number(focused.max), Number(focused.value) + (dir === 'right' ? step : -step))));
      focused.dispatchEvent(new Event('input'));
    } else move(list, dir);
    return true;
  }
  if ((padPressed(PAD.A) || (wasPressed('Enter') && document.activeElement?.tagName !== 'INPUT')) && focused) {
    const el = focused;
    if (el instanceof HTMLInputElement && el.type !== 'range') el.focus();
    else el.click();
    return true;
  }
  if (padPressed(PAD.B) || (escBack && wasPressed('Escape'))) {
    back(top);
    return true;
  }
  return false;
}

export function clearPadFocus(): void {
  setFocus(null);
  focusKey = '';
  focusRect = null;
}
