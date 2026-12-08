// The tutorial: one run down Sunpeak Summit, a step at a time. Each step says what to do (with the keys or buttons of
// whatever you are playing with), puts you where you can do it (in front of a jump, onto a rail, beside a rider to
// shove), and moves on as soon as you have done it. Run it as often as you like from the title screen.
import type { Input, RState, Sim, SimEvent } from '../game/sim';

interface Step {
  title: string;
  keys: string;
  pad: string;
  /** put the rider (and the helper) where this step can be done */
  setup?: (t: Tutorial) => void;
  /** every frame: true once it has been done */
  done: (t: Tutorial, inp: Input, dt: number) => boolean;
}

/** what the tutorial needs to know about what happened this frame */
export class Tutorial {
  sim: Sim;
  me: number;
  helper: number;
  i = 0;
  /** seconds spent doing the thing (for the steps that want it held for a while) */
  held = 0;
  heldL = 0;
  heldR = 0;
  /** things that happened since the step began */
  jumped = false;
  chambered = false;
  tricks: { name: string; book: string[]; uber: boolean }[] = [];
  itemsAt = 0;
  doneAt = -1;
  /** seconds into this step (a step that puts you somewhere does it again if it has not been done in a while) */
  since = 0;
  el: HTMLDivElement;
  finished = false;
  onFinish: () => void = () => {};
  steps: Step[];

  constructor(sim: Sim, me: number, helper: number, root: HTMLElement) {
    this.sim = sim;
    this.me = me;
    this.helper = helper;
    this.el = document.createElement('div');
    this.el.className = 'tutorial';
    root.appendChild(this.el);
    const trickWith = (f: (x: { name: string; book: string[]; uber: boolean }) => boolean) => (t: Tutorial) => t.tricks.some(f);
    this.steps = [
      { title: 'Carve', keys: 'Steer left and right with <b>A</b> and <b>D</b> (or <b>← →</b>)', pad: 'Steer left and right with the <b>left stick</b>', done: (t) => t.heldL > 0.5 && t.heldR > 0.5 },
      { title: 'Tuck for speed', keys: 'Hold <b>W</b> (or <b>↑</b>) to tuck and go faster', pad: 'Push the <b>stick up</b> to tuck and go faster', done: (t) => t.held > 1.5 },
      { title: 'Jump', keys: 'Hold <b>Space</b> to crouch, let go to jump (let go right at a ramp\'s lip to fly highest)', pad: 'Hold <b>A</b> to crouch, let go to jump (let go at a ramp\'s lip to fly highest)', setup: (t) => t.toRamp(false), done: (t) => t.jumped },
      { title: 'Spin', keys: 'In the air, hold <b>A</b> or <b>D</b> to spin; let go and it finishes to a clean landing', pad: 'In the air, hold the <b>stick left or right</b> to spin; let go and it lands itself', setup: (t) => t.toRamp(true), done: trickWith((x) => /\d/.test(x.name)) },
      { title: 'Flip', keys: 'In the air, hold <b>W</b> or <b>S</b> to flip; let go in time to land it', pad: 'In the air, hold the <b>stick up or down</b> to flip; let go in time to land it', setup: (t) => t.toRamp(true), done: trickWith((x) => /Flip|Cork/.test(x.name)) },
      { title: 'Grab', keys: 'In the air, hold a grab: <b>J K L</b> or <b>I</b>. Let go before you land!', pad: 'In the air, hold a grab: <b>LB RB LT</b> or <b>RT</b>. Let go before you land!', setup: (t) => t.toRamp(true), done: trickWith((x) => x.book.some((b) => b.startsWith('g'))) },
      { title: 'Wind up', keys: 'Crouch with <b>Space</b> and hold a direction while you do: you leave the ramp already spinning or flipping, much faster', pad: 'Crouch with <b>A</b> and hold the stick a way while you do: you leave the ramp already turning, much faster', setup: (t) => t.toRamp(true), done: (t) => t.chambered },
      { title: 'Boost', keys: 'Hold <b>Shift</b> to boost. Tricks fill the bar', pad: 'Hold <b>X</b> to boost. Tricks fill the bar', setup: (t) => (t.rider.boost = 1), done: (t) => t.held > 1.2 },
      { title: 'Rails', keys: 'Ride onto the rail. Keep your balance: steer <b>A</b> / <b>D</b> against the way the meter tips', pad: 'Ride onto the rail. Keep your balance: steer the <b>stick</b> against the way the meter tips', setup: (t) => t.toRail(), done: (t) => t.rider.grind >= 0 && t.rider.grindT > 2 },
      { title: 'Items', keys: 'Smash the gems for items. Here\'s a rocket: press <b>E</b> to use it', pad: 'Smash the gems for items. Here\'s a rocket: press <b>B</b> to use it', setup: (t) => t.giveRocket(), done: (t) => t.rider.tally.items > t.itemsAt },
      { title: 'Shove', keys: 'A rider pulls up beside you. Press <b>F</b> with <b>A</b> or <b>D</b> (their side) to knock them down', pad: 'A rider pulls up beside you. Press <b>Y</b> with the <b>stick</b> toward them to knock them down', setup: (t) => t.helperBeside(), done: (t) => t.helperRider.crash > 0 },
      { title: 'Uber', keys: 'XTREME is lit! In the air hold <b>Shift</b> + a grab for an Uber trick, right as you leave the ramp: it has to reach 100% before you land', pad: 'XTREME is lit! In the air hold <b>X</b> + <b>LB</b> (or another grab) for an Uber, right as you leave the ramp: it has to reach 100% before you land', setup: (t) => t.toRamp(true, true), done: trickWith((x) => x.uber) },
    ];
    this.begin();
  }

  get rider(): RState {
    return this.sim.riders[this.me];
  }
  get helperRider(): RState {
    return this.sim.riders[this.helper];
  }

  private begin(): void {
    this.held = this.heldL = this.heldR = 0;
    this.jumped = this.chambered = false;
    this.tricks = [];
    this.doneAt = -1;
    this.since = 0;
    this.itemsAt = this.rider.tally.items;
    this.steps[this.i]?.setup?.(this);
  }

  /** a step was done: say so, then the next one a moment later */
  private complete(): void {
    this.doneAt = this.sim.t;
  }

  /** skip to the next step (from the pause menu) */
  skip(): void {
    this.next();
  }
  private next(): void {
    this.i++;
    if (this.i >= this.steps.length) {
      this.finished = true;
      this.el.remove();
      this.onFinish();
      return;
    }
    this.begin();
  }

  event(e: SimEvent): void {
    if (e.r !== this.me) return;
    if (e.t === 'jump') {
      this.jumped = true;
      if (this.rider.chamber > 0) this.chambered = true;
    }
    if (e.t === 'trick') this.tricks.push({ name: e.name, book: e.book, uber: e.uber });
  }

  tick(inp: Input, dt: number, pad: boolean): void {
    if (this.finished) return;
    const r = this.rider;
    const sim = this.sim;
    if (sim.countdown > 0) {
      this.draw(pad);
      return;
    }
    const step = this.steps[this.i];
    // what is being held this step
    if (r.grounded && r.crash <= 0) {
      if (inp.steer < -0.4) this.heldL += dt;
      if (inp.steer > 0.4) this.heldR += dt;
    }
    if (step.title === 'Tuck for speed' && r.grounded && inp.up > 0.3 && Math.abs(inp.steer) < 0.5) this.held += dt;
    if (step.title === 'Boost' && r.boosting) this.held += dt;
    if (step.title === 'Boost') r.boost = Math.max(r.boost, 0.3);
    if (step.title === 'Uber') {
      r.xtreme = true;
      r.xtremeT = 15;
    }
    // the helper keeps out of the way, except when it is the one to shove
    const h = this.helperRider;
    if (step.title === 'Shove') {
      if (h.crash <= 0 && (Math.abs(h.s - r.s) > 6 || Math.abs(h.x - r.x) > 4)) this.helperBeside();
    } else if (!h.finished) {
      h.s = Math.max(0, r.s - 160);
      h.x = 0;
      h.y = sim.track.groundY(h.s, 0);
      h.v = r.v;
      h.item = null;
    }
    // never reach the finish: back up the hill
    if (r.s > sim.track.length - 600) {
      r.s = 250;
      r.x = 0;
      r.y = sim.track.groundY(r.s, 0);
      r.grind = -1;
      r.grounded = true;
    }
    // missed it (rode past the jump, fell off the rail): back in front of another after a while, once on the snow
    this.since += dt;
    if (this.doneAt < 0 && step.setup && this.since > 12 && r.grounded && r.crash <= 0) {
      this.since = 0;
      step.setup(this);
    }
    if (this.doneAt < 0 && step.done(this, inp, dt)) this.complete();
    if (this.doneAt >= 0 && sim.t - this.doneAt > 1.3) this.next();
    this.draw(pad);
  }

  private last = '';
  private draw(pad: boolean): void {
    if (this.finished) return;
    const s = this.steps[this.i];
    const ok = this.doneAt >= 0;
    const html = `<div class="n">Tutorial · ${this.i + 1} of ${this.steps.length}</div><div class="h">${s.title}${ok ? ' <span class="ok">✓ Nice!</span>' : ''}</div><div class="d">${pad ? s.pad : s.keys}</div><div class="hint">${pad ? 'Start' : 'Esc'}: pause, skip a step or quit</div>`;
    if (html !== this.last) {
      this.el.innerHTML = html;
      this.el.classList.toggle('done', ok);
      this.last = html;
    }
  }

  dispose(): void {
    this.el.remove();
  }

  // ------------------------------------------------------------------ putting you where the step can be done

  /** a little way before the next ramp (a big one if asked), lined up with it and up to speed */
  toRamp(big: boolean, xtreme = false): void {
    const r = this.rider;
    const T = this.sim.track;
    const lanes = (s: number) => T.lanes(s).length;
    const rp = T.ramps.find((x) => x.s0 > r.s + 40 && x.s0 < T.length - 700 && (!big || x.h >= 3) && lanes(x.s0) === 1) ?? T.ramps.find((x) => x.s0 > 200 && lanes(x.s0) === 1);
    if (!rp) return;
    this.place(rp.s0 - 45, (rp.x0 + rp.x1) / 2, 24);
    if (xtreme) {
      r.xtreme = true;
      r.xtremeT = 15;
    }
  }
  /** lined up with the start of a long rail */
  toRail(): void {
    const r = this.rider;
    const T = this.sim.track;
    const rl = T.rails.find((x) => !x.sky && x.s1 - x.s0 > 60 && x.s0 > r.s + 30) ?? T.rails.find((x) => !x.sky && x.s1 - x.s0 > 60);
    if (!rl) return;
    this.place(rl.s0 - 20, rl.x0, 18);
    r.head = Math.atan2(rl.x1 - rl.x0, rl.s1 - rl.s0);
  }
  giveRocket(): void {
    const r = this.rider;
    r.item = 'rocket';
    r.ammo = 1;
    r.roll = 0;
  }
  /** the helper pulls up just beside you */
  helperBeside(): void {
    const r = this.rider;
    const h = this.helperRider;
    const T = this.sim.track;
    const side = r.x > 0 ? -1 : 1;
    h.s = r.s;
    h.x = r.x + side * 2;
    h.y = T.groundY(h.s, h.x);
    h.v = r.v;
    h.head = r.head;
    h.grounded = true;
    h.grind = -1;
    h.crash = 0;
  }
  private place(s: number, x: number, v: number): void {
    const r = this.rider;
    const T = this.sim.track;
    r.s = s;
    r.x = x;
    r.y = T.groundY(s, x);
    r.v = Math.max(r.v, v);
    r.head = 0;
    r.grounded = true;
    r.grind = -1;
    r.vy = 0;
    r.crash = 0;
    r.charge = 0;
  }
}
