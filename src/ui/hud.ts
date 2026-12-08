// The race HUD: place, clock, score, boost meter with the XTREME letters, item slot, course progress, trick callouts.
import { ITEM_INFO, XTREME_HOLD, type Sim } from '../game/sim';
import { XTREME } from '../data/tricks';

const ord = (n: number) => `${n}<sup>${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}</sup>`;
export const fmtTime = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

export class Hud {
  el: HTMLDivElement;
  private place: HTMLDivElement;
  private clock: HTMLDivElement;
  private score: HTMLDivElement;
  private speed: HTMLDivElement;
  private letters: HTMLDivElement;
  private meter: HTMLDivElement;
  private meterFill: HTMLElement;
  private item: HTMLDivElement;
  private prog: HTMLDivElement;
  private dots: HTMLElement[] = [];
  private tricks: HTMLDivElement;
  private live: HTMLDivElement;
  /** the balance meter, while grinding */
  private bal: HTMLDivElement;
  private balMark: HTMLElement;
  private bigEl: HTMLDivElement | null = null;
  private white: HTMLDivElement;
  private lines: HTMLDivElement;
  private flashEl: HTMLDivElement;
  private last = { place: 0, letters: -1, item: '', x: false, clock: '', score: -1, speed: -1, anime: false };

  constructor(root: HTMLElement) {
    this.el = document.createElement('div');
    this.el.id = 'hud';
    this.el.innerHTML = `
      <div class="speedlines"></div><div class="white"></div><div class="flash"></div>
      <div class="place"></div><div class="clock"></div><div class="score"></div><div class="speed"></div>
      <div class="prog"></div><div class="live"></div><div class="bal"><i></i></div><div class="tricks"></div>
      <div class="boost"><div class="letters">${[...XTREME].map((c) => `<span>${c}</span>`).join('')}</div><div class="meter"><i></i></div></div>
      <div class="item"></div>
      <div class="keys">Steer/spin A D · Tuck/flip W S · Jump Space (hold) · Grabs J K L I · Boost Shift · Item E · Shove F · Uber: XTREME + Shift + grab · Esc pause</div>`;
    root.appendChild(this.el);
    const q = <T extends HTMLElement>(s: string) => this.el.querySelector(s) as T;
    this.place = q('.place');
    this.clock = q('.clock');
    this.score = q('.score');
    this.speed = q('.speed');
    this.letters = q('.letters');
    this.meter = q('.meter');
    this.meterFill = q('.meter i');
    this.item = q('.item');
    this.prog = q('.prog');
    this.tricks = q('.tricks');
    this.live = q('.live');
    this.bal = q('.bal');
    this.balMark = q('.bal i');
    this.white = q('.white');
    this.lines = q('.speedlines');
    this.flashEl = q('.flash');
  }

  setup(sim: Sim, me: number, touch: boolean): void {
    this.prog.innerHTML = '';
    this.dots = sim.riders.map((r) => {
      const d = document.createElement('i');
      const of = r.rider.outfits[r.outfit] ?? r.rider.outfits[0];
      d.style.background = '#' + of.jacket.toString(16).padStart(6, '0');
      if (r.idx === me) d.className = 'me';
      this.prog.appendChild(d);
      return d;
    });
    this.item.style.display = sim.items ? '' : 'none';
    this.tricks.innerHTML = '';
    this.last = { place: 0, letters: -1, item: '', x: false, clock: '', score: -1, speed: -1, anime: this.last.anime };
    (this.el.querySelector('.keys') as HTMLElement).style.display = touch ? 'none' : '';
  }

  update(sim: Sim, me: number): void {
    const r = sim.riders[me];
    if (!r) return;
    const show = sim.event === 'showoff';
    // your place: by distance down the course in a race, by points in a showoff
    if (r.place !== this.last.place) {
      this.place.innerHTML = `${ord(r.place)}<small>/${sim.riders.length}</small>`;
      this.last.place = r.place;
    }
    const clk = show ? fmtTime(Math.max(0, sim.timeLimit - sim.clock)) : fmtTime(r.finished ? r.finishT : sim.clock);
    if (clk !== this.last.clock) {
      this.clock.textContent = clk;
      this.last.clock = clk;
      this.clock.style.fontSize = show ? '30px' : '';
      this.clock.style.color = show && sim.timeLimit - sim.clock < 10 ? '#ff5a7a' : '';
    }
    if (r.score !== this.last.score) {
      this.score.innerHTML = `${r.score.toLocaleString()}<small>${show ? 'points' : 'trick points'}</small>`;
      this.last.score = r.score;
    }
    const kmh = Math.round(r.v * 3.6);
    if (kmh !== this.last.speed) {
      this.speed.textContent = `${kmh} km/h`;
      this.last.speed = kmh;
    }
    if (r.letters !== this.last.letters || r.xtreme !== this.last.x) {
      [...this.letters.children].forEach((s, i) => s.classList.toggle('on', i < r.letters || r.xtreme));
      this.letters.classList.toggle('x', r.xtreme);
      this.meter.classList.toggle('x', r.xtreme);
      this.last.letters = r.letters;
      this.last.x = r.xtreme;
    }
    // lit, the bar is XTREME's clock: it runs down unless you keep landing tricks, and blinks near the end
    this.meterFill.style.width = `${(r.xtreme ? Math.max(0, r.xtremeT) / XTREME_HOLD : r.boost) * 100}%`;
    this.meter.classList.toggle('low', r.xtreme && r.xtremeT < 4);
    const it = r.roll > 0 ? 'roll' : r.item ?? '';
    if (it !== this.last.item) {
      this.last.item = it;
      this.item.classList.toggle('rolling', r.roll > 0);
      this.item.innerHTML = it === '' ? '' : it === 'roll' ? '❔' : `${ITEM_INFO[r.item!].icon}<small>${ITEM_INFO[r.item!].name} · E</small>`;
    }
    if (r.roll > 0) this.item.textContent = ['❄️', '🧊', '⛄', '🦍', '🚀', '🫧', '🌨️', '🦶', '☄️', '🐧', '🌙', '🌀', '🎁', '🧲'][Math.floor(sim.t * 14) % 14];
    else if (r.item === 'snowball' && this.last.item === 'snowball') {
      const sm = this.item.querySelector('small');
      if (sm) sm.textContent = `Snowball x${r.ammo} · E`;
    }
    // the tracker down the side: where everyone is on the course in a race; in a showoff, everyone's points (the
    // bar runs to the gold score, or the leader's points once someone passes it)
    const L = sim.track.length;
    const top = show ? Math.max(sim.course.showoff[2] ?? 1, ...sim.riders.map((o) => o.score), 1) : 1;
    sim.riders.forEach((o, i) => {
      const d = this.dots[i];
      if (d) d.style.top = `${Math.min(100, show ? (o.score / top) * 100 : (o.s / L) * 100)}%`;
    });
    this.white.style.opacity = r.blizz > 0 ? String(Math.min(1, r.blizz) * 0.85) : '0';
    // on the anime course the speed lines are bold manga lines, and they come in sooner
    const anime = sim.course.theme.decor === 'anime';
    if (anime !== this.last.anime) {
      this.lines.classList.toggle('anime', anime);
      this.last.anime = anime;
    }
    this.lines.style.opacity = r.boosting || r.rocket > 0 ? '1' : r.v > (anime ? 22 : 33) ? (anime ? '0.75' : '0.45') : '0';
    // what you are doing in the air right now
    if (!r.grounded && r.grind < 0 && r.crash <= 0 && r.airT > 0.2) {
      const deg = Math.round(Math.abs(r.spin) / Math.PI) * 180;
      const flips = Math.abs(r.flip) / (2 * Math.PI);
      const bits: string[] = [];
      if (r.uber >= 0) {
        const pct = Math.round((r.uberT / r.rider.ubers[r.uber].time) * 100);
        // hold it to get it to 100% (and past, for more); let go before you land
        const tip = pct < 75 ? ' · hold!' : pct >= 100 ? ' · let go to land' : '';
        bits.push(`UBER: ${r.rider.ubers[r.uber].name} <span class="chain">${pct}%</span>${tip}`);
      }
      if (flips >= 0.5) bits.push(`${Math.round(flips)} flip${Math.round(flips) === 1 ? '' : 's'}`);
      if (deg >= 180) bits.push(String(deg));
      if (r.grab) bits.push(r.tweak ? '<span class="chain">TWEAKED!</span>' : 'grab!');
      this.setLive(bits.join(' · ') + (r.chain > 0 ? ` <span class="chain">x${(1 + Math.min(8, r.chain + 1) * 0.25).toFixed(2)}</span>` : ''));
    } else if (r.grind >= 0) this.setLive(`Grinding ${r.grindT.toFixed(1)}s`);
    else this.setLive('');
    // on a rail: where your balance is (keep the marker in the middle; past either end you fall off)
    const grinding = r.grind >= 0;
    this.bal.style.display = grinding ? '' : 'none';
    if (grinding) {
      const b = Math.max(-1, Math.min(1, r.bal));
      this.balMark.style.left = `${50 + b * 50}%`;
      this.bal.classList.toggle('danger', Math.abs(b) > 0.65);
    }
  }

  private liveText = '';
  private setLive(html: string): void {
    if (html === this.liveText) return;
    this.liveText = html;
    this.live.innerHTML = html;
  }

  trick(name: string, pts: number, uber: boolean, chain: number): void {
    const d = document.createElement('div');
    d.className = 'trick' + (uber ? ' uber' : '');
    d.innerHTML = `${name} <b>+${pts.toLocaleString()}</b>${chain > 0 ? ` <b>x${(1 + Math.min(8, chain) * 0.25).toFixed(2)}</b>` : ''}`;
    this.tricks.prepend(d);
    while (this.tricks.children.length > 4) this.tricks.lastChild!.remove();
    setTimeout(() => d.remove(), 1700);
  }
  bad(text: string): void {
    const d = document.createElement('div');
    d.className = 'trick bad';
    d.textContent = text;
    this.tricks.prepend(d);
    setTimeout(() => d.remove(), 1700);
  }

  big(text: string, go = false, ms = 900): void {
    this.bigEl?.remove();
    const d = document.createElement('div');
    d.className = 'big' + (go ? ' go' : '');
    d.textContent = text;
    this.el.appendChild(d);
    this.bigEl = d;
    setTimeout(() => {
      if (this.bigEl === d) {
        d.remove();
        this.bigEl = null;
      }
    }, ms);
  }
  flash(): void {
    this.flashEl.style.transition = 'none';
    this.flashEl.style.opacity = '0.7';
    requestAnimationFrame(() => {
      this.flashEl.style.transition = 'opacity 0.5s';
      this.flashEl.style.opacity = '0';
    });
  }
  /** the controls line at the bottom: keyboard or gamepad */
  hints(pad: boolean): void {
    const k = this.el.querySelector('.keys') as HTMLElement;
    k.textContent = pad
      ? 'Stick: carve / spin / flip (flick it for a quick quarter turn) · A: crouch + jump (wind up with the stick) · Grabs LB RB LT RT (+X tweak) · Boost X · Item B · Shove Y · Uber: XTREME, hold X + L1/R1/L2/R2/L1+L2/R1+R2 · Start pause'
      : 'A D / W S: carve, spin, flip · Space: crouch + jump (wind up with A D W S) · Grabs J K L I (+Shift tweak) · Boost Shift · Item E · Shove F · Uber: XTREME, hold Shift + grab · Esc pause';
  }
  show(on: boolean): void {
    this.el.style.display = on ? '' : 'none';
  }
}
