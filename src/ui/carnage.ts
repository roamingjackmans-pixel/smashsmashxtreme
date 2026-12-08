// The Carnage results, played out: everyone in the order they crossed the line with their times; then, one by one,
// their points blast in next to the time and turn into seconds off; the times count down to what is left; the board
// re-sorts itself (riders sliding up and down past each other); and the medals land on the top three.
import { CARNAGE_PTS_PER_SEC, carnageTime } from '../game/sim';

export interface CarnageRow {
  idx: number;
  name: string;
  /** finishing time and trick points */
  time: number;
  score: number;
  me: boolean;
  bot: boolean;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** the final order (rider indexes, winner first): by time less points, ties by the time itself */
export function carnageOrder(rows: CarnageRow[]): CarnageRow[] {
  return [...rows].sort((a, b) => carnageTime(a.time, a.score) - carnageTime(b.time, b.score) || a.time - b.time);
}

export interface CarnageHooks {
  fmt: (t: number) => string;
  /** a rider's points landing; a time counting down; a medal landing (1 gold .. 3 bronze) */
  blast?: () => void;
  medal?: (place: number) => void;
  done: (order: CarnageRow[]) => void;
}

/** play the board into `host`; returns a skip (jump straight to the end) */
export function playCarnage(host: HTMLElement, rows: CarnageRow[], hooks: CarnageHooks): { skip: () => void } {
  let skipped = false;
  const wait = (ms: number) => (skipped ? Promise.resolve() : new Promise<void>((r) => setTimeout(r, ms)));
  /** count a number from a to b over ms, calling f each frame (at once when skipped) */
  const count = (ms: number, f: (k: number) => void) =>
    new Promise<void>((res) => {
      const t0 = performance.now();
      const tick = () => {
        const k = skipped ? 1 : Math.min(1, (performance.now() - t0) / ms);
        f(1 - (1 - k) * (1 - k));
        if (k >= 1) res();
        else requestAnimationFrame(tick);
      };
      tick();
    });

  const byTime = [...rows].sort((a, b) => a.time - b.time);
  host.innerHTML = `<div class="carnage"><div class="cbanner">Crossing the line</div><div class="cboard">${byTime
    .map(
      (r, i) => `<div class="crow ${r.me ? 'me' : ''}" data-i="${r.idx}"><span class="pl">${i + 1}</span><span class="nm">${esc(r.name)}${r.bot ? ' 🤖' : ''}</span><span class="pts"></span><span class="cut"></span><span class="tm">${hooks.fmt(r.time)}</span><span class="md"></span></div>`,
    )
    .join('')}</div></div>`;
  const board = host.querySelector('.cboard') as HTMLElement;
  const banner = host.querySelector('.cbanner') as HTMLElement;
  const rowEl = (r: CarnageRow) => board.querySelector(`[data-i="${r.idx}"]`) as HTMLElement;
  const say = (text: string) => {
    banner.textContent = text;
    banner.classList.remove('pop');
    void banner.offsetWidth;
    banner.classList.add('pop');
  };

  const run = async () => {
    // 1. in the order they finished
    for (const r of byTime) {
      rowEl(r).classList.add('in');
      await wait(140);
    }
    await wait(700);
    // 2. the points blast in and turn into seconds
    say(`Points become seconds · every ${CARNAGE_PTS_PER_SEC.toLocaleString()} = 1s`);
    await wait(600);
    for (const r of byTime) {
      const el = rowEl(r);
      const pts = el.querySelector('.pts') as HTMLElement;
      const cut = el.querySelector('.cut') as HTMLElement;
      pts.classList.add('blast');
      hooks.blast?.();
      await count(480, (k) => (pts.textContent = `+${Math.round(r.score * k).toLocaleString()}`));
      cut.textContent = `−${(r.score / CARNAGE_PTS_PER_SEC).toFixed(2)}s`;
      cut.classList.add('show');
      await wait(260);
    }
    await wait(500);
    // 3. the times count down to what is left
    say('Off the clock!');
    for (const r of byTime) rowEl(r).querySelector('.tm')!.classList.add('new');
    await count(1100, (k) => {
      for (const r of byTime) (rowEl(r).querySelector('.tm') as HTMLElement).textContent = hooks.fmt(r.time - (r.score / CARNAGE_PTS_PER_SEC) * k);
    });
    hooks.blast?.();
    await wait(700);
    // 4. re-sort: everyone slides to their new place
    say('The real result…');
    const order = carnageOrder(rows);
    const before = new Map(order.map((r) => [r.idx, rowEl(r).getBoundingClientRect().top]));
    for (const r of order) board.appendChild(rowEl(r));
    order.forEach((r, i) => {
      const el = rowEl(r);
      const dy = (before.get(r.idx) ?? 0) - el.getBoundingClientRect().top;
      const was = byTime.indexOf(r);
      el.classList.toggle('up', i < was);
      el.classList.toggle('down', i > was);
      el.style.transition = 'none';
      el.style.transform = `translateY(${dy}px)`;
    });
    void board.offsetWidth;
    for (const r of order) {
      const el = rowEl(r);
      el.style.transition = skipped ? 'none' : 'transform 1.1s cubic-bezier(0.25, 1.35, 0.45, 1)';
      el.style.transform = '';
    }
    await wait(1200);
    order.forEach((r, i) => {
      const pl = rowEl(r).querySelector('.pl') as HTMLElement;
      pl.textContent = String(i + 1);
      pl.classList.add('pop');
    });
    await wait(600);
    // 5. medals
    say('Medals!');
    for (let i = Math.min(3, order.length) - 1; i >= 0; i--) {
      const el = rowEl(order[i]);
      (el.querySelector('.md') as HTMLElement).textContent = ['🥇', '🥈', '🥉'][i];
      el.classList.add('won', `m${i + 1}`);
      hooks.medal?.(i + 1);
      await wait(550);
    }
    await wait(400);
    hooks.done(order);
  };
  void run();
  return {
    skip: () => {
      skipped = true;
    },
  };
}
