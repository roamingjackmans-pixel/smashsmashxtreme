// Online races and showoffs through Shoallhell's room relay (game id `sx`, up to 4 people, bots fill the rest).
// The host runs the bots and passes everyone's state around; each player simulates their own rider and decides
// whether items hit them. Guests -> host: `guest:msg`; host -> everyone: `host:msg`.
import type { Socket } from 'socket.io-client';
import type { EventKind } from '../data/courses';
import type { Looks } from '../data/cosmetics';
import type { Entrant, RState, Sim, SimEvent } from '../game/sim';
import { getToken, serverBase } from './api';

export interface Seat {
  userId: string;
  name: string;
  riderId: string;
  outfit: number;
  gear: string;
  online: boolean;
}
interface RoomView {
  code: string;
  host: string;
  players: { userId: string; name: string; chars: { charId: string; name: string; cls: string; level: number }[]; online: boolean }[];
}
export interface RoomCfg {
  course: string;
  event: EventKind;
  items: boolean;
  bots: number;
}
export interface StartMsg {
  k: 'start';
  seed: number;
  cfg: RoomCfg;
  entrants: Entrant[];
}
export interface Result {
  idx: number;
  place: number;
  time: number;
  score: number;
}

type Msg =
  | StartMsg
  | { k: 'cfg'; cfg: RoomCfg }
  | { k: 'snap'; rs: number[][] }
  | { k: 'st'; d: number[] }
  | { k: 'fire'; e: SimEvent & { t: 'fire' } }
  | { k: 'hit'; projId: number; r: number; by: string; blocked: boolean }
  | { k: 'smack'; r: number; by: string; from: number; to?: { s: number; x: number; y: number } }
  | { k: 'end'; results: Result[] }
  | { k: 'lobby' }
  | { k: 'looks'; looks?: Looks };

export class Online {
  socket: Socket | null = null;
  code = '';
  host = false;
  me = '';
  seats: Seat[] = [];
  cfg: RoomCfg = { course: 'sunpeak', event: 'race', items: true, bots: 3 };
  sim: Sim | null = null;
  status = '';
  /** latest state of each guest's rider, as the host last heard it */
  private guestState = new Map<number, number[]>();
  /** what each player wears (guests send theirs to the host, who puts them in the start message) */
  myLooks: Looks | undefined;
  private looksBy = new Map<string, Looks>();
  private sendT = 0;
  private endSent = false;
  private firstFinish = 0;
  onUpdate: () => void = () => {};
  onStart: (m: StartMsg) => void = () => {};
  onEnd: (r: Result[]) => void = () => {};
  onLobby: () => void = () => {};
  onClosed: (why: string) => void = () => {};
  onEvent: (e: SimEvent) => void = () => {};
  /** a friend's status changed (online, offline, in a lobby) */
  onFriends: () => void = () => {};
  /** a friend invited you to their lobby */
  onInvite: (m: { fromId: string; fromName: string; code: string; game: string; gameName?: string }) => void = () => {};

  async connect(): Promise<void> {
    if (this.socket?.connected) return;
    const base = await serverBase();
    const { io } = await import('socket.io-client');
    const socket = io(base || location.origin, { path: '/games/shoallhell/socket.io', auth: { token: getToken(), game: 'sx' }, transports: ['websocket', 'polling'], reconnection: true });
    this.socket = socket;
    await new Promise<void>((res, rej) => {
      socket.once('connect', () => res());
      socket.once('connect_error', (e) => rej(new Error(e.message || 'Could not reach the server.')));
    });
    socket.on('room:update', (v: RoomView) => {
      this.view(v);
      this.onUpdate();
    });
    socket.on('room:closed', (m: { reason: string }) => {
      this.code = '';
      this.sim = null;
      this.onClosed(m.reason);
    });
    socket.on('host:msg', (m: Msg) => this.fromHost(m));
    socket.on('friends:update', () => this.onFriends());
    socket.on('friend:invite', (m: { fromId: string; fromName: string; code: string; game: string; gameName?: string }) => this.onInvite(m));
    socket.on('guest:msg', (m: { from: string; msg: Msg }) => this.fromGuest(m.from, m.msg));
  }

  private view(v: RoomView): void {
    this.code = v.code;
    this.seats = v.players.map((p) => ({ userId: p.userId, name: p.name, riderId: p.chars[0]?.charId || 'roxy', gear: p.chars[0]?.cls || '', outfit: p.chars[0]?.level ?? 0, online: p.online }));
  }

  private chars(riderId: string, outfit: number, gear: string, name: string) {
    return [{ charId: riderId, name, cls: gear, level: outfit }];
  }

  async hostRoom(riderId: string, outfit: number, gear: string, name: string): Promise<void> {
    await this.connect();
    const r = await this.ack<{ room: RoomView }>('host:create', { chars: this.chars(riderId, outfit, gear, name) });
    this.view(r.room);
    this.host = true;
    this.me = r.room.host;
  }
  async join(code: string, riderId: string, outfit: number, gear: string, name: string): Promise<void> {
    await this.connect();
    const r = await this.ack<{ room: RoomView }>('room:join', { code, chars: this.chars(riderId, outfit, gear, name) });
    this.view(r.room);
    this.host = false;
    this.socket?.emit('guest:msg', { k: 'looks', looks: this.myLooks });
  }
  setRider(riderId: string, outfit: number, gear: string, name: string): void {
    this.socket?.emit('room:chars', { chars: this.chars(riderId, outfit, gear, name) });
    if (!this.host) this.socket?.emit('guest:msg', { k: 'looks', looks: this.myLooks });
  }
  leave(): void {
    this.socket?.emit('room:leave');
    this.code = '';
    this.host = false;
    this.sim = null;
  }
  private ack<T>(ev: string, msg: unknown): Promise<T> {
    return new Promise((res, rej) =>
      this.socket!.emit(ev, msg, (r: { error?: string } & T) => {
        if (r?.error) rej(new Error(r.error));
        else res(r);
      }),
    );
  }

  /** invite a friend to the lobby you are in (they get a pop-up) */
  async invite(userId: string): Promise<void> {
    await this.connect();
    await this.ack('friend:invite', { userId });
  }
  /** the lobby code a friend is in, if they are in one of this game's lobbies */
  async friendLobby(userId: string): Promise<string> {
    await this.connect();
    const r = await this.ack<{ code: string; game: string }>('friend:lobby', { userId });
    return r.code;
  }

  sendCfg(): void {
    if (this.host) this.socket?.emit('host:msg', { k: 'cfg', cfg: this.cfg });
  }

  /** host: build the start message (people first, then bots) and send it */
  start(myUserId: string, botPick: () => Entrant[]): StartMsg {
    this.me = myUserId;
    const entrants: Entrant[] = this.seats.map((s) => ({ riderId: s.riderId, name: s.name, outfit: 0, gear: s.gear, local: false, human: true, bot: false, owner: s.userId, looks: s.userId === myUserId ? this.myLooks : this.looksBy.get(s.userId) }));
    entrants.push(...botPick());
    const m: StartMsg = { k: 'start', seed: Math.floor(Math.random() * 1e9), cfg: { ...this.cfg }, entrants };
    this.endSent = false;
    this.firstFinish = 0;
    this.guestState.clear();
    this.socket?.emit('host:msg', m);
    return m;
  }

  /** hook a freshly built Sim up to the network */
  attach(sim: Sim, myUserId: string): void {
    this.sim = sim;
    this.me = myUserId;
    sim.onFire = (e) => {
      const m: Msg = { k: 'fire', e };
      if (this.host) this.socket?.emit('host:msg', m);
      else this.socket?.emit('guest:msg', m);
    };
    sim.onHit = (e, projId) => {
      const m: Msg = { k: 'hit', projId, r: e.r, by: e.by, blocked: e.blocked };
      if (this.host) this.socket?.emit('host:msg', m);
      else this.socket?.emit('guest:msg', m);
    };
    sim.onRemoteHit = (o, by, from, to) => {
      const m: Msg = { k: 'smack', r: o.idx, by, from: from?.idx ?? -1, to };
      if (this.host) this.socket?.emit('host:msg', m);
      else this.socket?.emit('guest:msg', m);
    };
  }

  /** every frame while racing */
  tick(dt: number): void {
    const sim = this.sim;
    if (!sim || !this.socket) return;
    this.sendT -= dt;
    if (this.sendT > 0) return;
    this.sendT = 1 / 15;
    if (this.host) {
      const rs: number[][] = [];
      for (const r of sim.riders) {
        if (r.local) rs.push(pack(r));
        else {
          const g = this.guestState.get(r.idx);
          if (g) rs.push(g);
        }
      }
      this.socket.emit('host:msg', { k: 'snap', rs });
      this.checkEnd();
    } else {
      for (const r of sim.riders) if (r.local) this.socket.emit('guest:msg', { k: 'st', d: pack(r) });
    }
  }

  private checkEnd(): void {
    const sim = this.sim!;
    if (this.endSent) return;
    const humans = sim.riders.filter((r) => r.human);
    const done = humans.filter((r) => r.finished);
    if (done.length && !this.firstFinish) this.firstFinish = sim.t;
    const allDone = humans.every((r) => r.finished);
    if (allDone || (this.firstFinish && sim.t - this.firstFinish > 25)) {
      sim.settle();
      const results: Result[] = sim.riders.map((r) => ({ idx: r.idx, place: r.place, time: r.finishT, score: r.score }));
      this.endSent = true;
      this.socket!.emit('host:msg', { k: 'end', results });
      this.onEnd(results);
    }
  }

  backToLobby(): void {
    this.sim = null;
    if (this.host) this.socket?.emit('host:msg', { k: 'lobby' });
  }

  private fromHost(m: Msg): void {
    if (m.k === 'cfg') {
      this.cfg = m.cfg;
      this.onUpdate();
    } else if (m.k === 'start') {
      this.cfg = m.cfg;
      this.onStart(m);
    } else if (m.k === 'snap' && this.sim) {
      for (const d of m.rs) {
        const r = this.sim.riders[d[0]];
        if (r && !r.local) unpack(r, d, this.sim.t);
      }
    } else if (m.k === 'fire' && this.sim) {
      if (!this.sim.riders[m.e.r]?.local) this.sim.addRemoteFire(m.e);
    } else if (m.k === 'hit' && this.sim) {
      this.hit(m);
    } else if (m.k === 'smack' && this.sim) {
      this.smack(m);
    } else if (m.k === 'end') {
      this.onEnd(m.results);
    } else if (m.k === 'lobby') {
      this.sim = null;
      this.onLobby();
    }
  }

  private fromGuest(_from: string, m: Msg): void {
    if (!this.host) return;
    if (m.k === 'looks') {
      if (m.looks) this.looksBy.set(_from, m.looks);
      return;
    }
    if (m.k === 'st' && this.sim) {
      this.guestState.set(m.d[0], m.d);
      const r = this.sim.riders[m.d[0]];
      if (r && !r.local) unpack(r, m.d, this.sim.t);
    } else if (m.k === 'fire' && this.sim) {
      this.sim.addRemoteFire(m.e);
      this.socket?.emit('host:msg', m);
    } else if (m.k === 'hit' && this.sim) {
      this.hit(m);
      this.socket?.emit('host:msg', m);
    } else if (m.k === 'smack' && this.sim) {
      this.smack(m);
      this.socket?.emit('host:msg', m);
    }
  }

  private hit(m: { projId: number; r: number; by: string; blocked: boolean }): void {
    const sim = this.sim!;
    if (m.projId >= 0) sim.removeProj(m.projId);
    const r = sim.riders[m.r];
    if (r && !r.local) this.onEvent({ t: 'hit', r: m.r, by: m.by as never, blocked: m.blocked });
  }
  private smack(m: { r: number; by: string; from: number; to?: { s: number; x: number; y: number } }): void {
    const sim = this.sim!;
    const o = sim.riders[m.r];
    if (!o?.local) return;
    if (m.by === 'portal' && m.to) sim.portalTo(o, m.to, sim.riders[m.from] ?? null);
    else sim.applyHit(o, m.by as never, sim.riders[m.from] ?? null);
  }
}

// a rider's state as numbers: [idx, s, x, y, head, v, vy, flags, spin, flip, grab, uber, uberT, tumble, lean, charge, score, finishT, letters]
function pack(r: RState): number[] {
  const flags = (r.grounded ? 1 : 0) | (r.grind >= 0 ? 2 : 0) | (r.crash > 0 ? 4 : 0) | (r.finished ? 8 : 0) | (r.shield > 0 ? 16 : 0) | (r.spinout > 0 ? 32 : 0) | (r.xtreme ? 64 : 0) | (r.boosting ? 128 : 0) | (r.rocket > 0 ? 256 : 0) | (r.tweak ? 512 : 0) | (r.rampage > 0 ? 1024 : 0) | (r.moon > 0 ? 2048 : 0);
  const f = (n: number) => Math.round(n * 100) / 100;
  return [r.idx, f(r.s), f(r.x), f(r.y), f(r.head), f(r.v), f(r.vy), flags, f(r.spin), f(r.flip), r.grab, r.uber, f(r.uberT), f(r.tumble), f(r.lean), f(r.charge), r.score, f(r.finishT), r.letters];
}

function unpack(r: RState, d: number[], now: number): void {
  r.net ??= [];
  r.net.push({ t: now, s: d[1], x: d[2], y: d[3], head: d[4], v: d[5] });
  if (r.net.length > 6) r.net.shift();
  r.vy = d[6];
  const fl = d[7];
  r.grounded = !!(fl & 1);
  r.grind = fl & 2 ? 0 : -1;
  r.crash = fl & 4 ? 1 : 0;
  if (fl & 8 && !r.finished) {
    r.finished = true;
    r.finishT = d[17];
  }
  r.shield = fl & 16 ? 1 : 0;
  r.spinout = fl & 32 ? 0.5 : 0;
  r.xtreme = !!(fl & 64);
  r.boosting = !!(fl & 128);
  r.rocket = fl & 256 ? 0.5 : 0;
  r.tweak = !!(fl & 512);
  r.rampage = fl & 1024 ? 1 : 0;
  r.moon = fl & 2048 ? 1 : 0;
  r.spin = d[8];
  r.flip = d[9];
  r.grab = d[10];
  r.uber = d[11];
  r.uberT = d[12];
  r.tumble = d[13];
  r.lean = d[14];
  r.charge = d[15];
  r.score = d[16];
  r.letters = d[18];
}

/** move remote riders smoothly between snapshots (drawn about 120 ms behind) */
export function interpolateRemote(sim: Sim, dt: number): void {
  for (const r of sim.riders) {
    if (r.local || !r.net || !r.net.length) continue;
    const target = sim.t - 0.12;
    const n = r.net;
    let a = n[0];
    let b = n[n.length - 1];
    for (let i = 0; i < n.length - 1; i++)
      if (n[i].t <= target && n[i + 1].t >= target) {
        a = n[i];
        b = n[i + 1];
        break;
      }
    let k = b.t > a.t ? (target - a.t) / (b.t - a.t) : 1;
    // past the newest: carry on at its speed for a little while
    if (target > b.t) {
      const ex = Math.min(0.25, target - b.t);
      r.s = b.s + b.v * Math.cos(b.head) * ex;
      r.x = b.x;
      r.y = b.y;
      r.head = b.head;
      r.v = b.v;
      continue;
    }
    k = Math.max(0, Math.min(1, k));
    r.s = a.s + (b.s - a.s) * k;
    r.x = a.x + (b.x - a.x) * k;
    r.y = a.y + (b.y - a.y) * k;
    r.head = a.head + (b.head - a.head) * k;
    r.v = a.v + (b.v - a.v) * k;
    if (r.crash > 0) r.tumble += dt;
  }
}
