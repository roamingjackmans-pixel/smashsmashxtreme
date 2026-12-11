// Online races and showoffs through Shoallhell's room relay (game id `sx`, up to 4 people, bots fill the rest).
// Everyone's game simulates every rider on its own screen; each rider's owner (you for your rider, the host for the
// bots) sends its state, and everyone else's copy is corrected to it smoothly (net/sync.ts). Each game decides the
// hits on the riders it owns; the host is the true host: it owns the bots, relays the guests' states at once, and
// decides the results. Guests -> host: `guest:msg`; host -> everyone: `host:msg`.
import type { Socket } from 'socket.io-client';
import type { EventKind } from '../data/courses';
import type { Looks } from '../data/cosmetics';
import type { Stats, UberPick } from '../data/riders';
import type { Entrant, RState, Sim, SimEvent, Tally } from '../game/sim';
import { getToken, serverBase } from './api';
import { applyState, HostClock, packState, SEND_HZ } from './sync';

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
  /** everyone rides at base: no upgrades, starter board or skis (bots too), so it is all down to riding */
  base?: boolean;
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
  | { k: 'ping'; t: number }
  | { k: 'pong'; t: number; h: number; to: string }
  | { k: 'fire'; e: SimEvent & { t: 'fire' } }
  | { k: 'hit'; projId: number; r: number; by: string; blocked: boolean }
  | { k: 'smack'; r: number; by: string; from: number; to?: { s: number; x: number; y: number } }
  | { k: 'end'; results: Result[]; tallies?: Tally[] }
  | { k: 'tally'; r: number; t: Tally }
  | { k: 'lobby' }
  | { k: 'looks'; looks?: Looks; up?: Partial<Stats>; uo?: UberPick[] };

export class Online {
  socket: Socket | null = null;
  code = '';
  host = false;
  me = '';
  seats: Seat[] = [];
  cfg: RoomCfg = { course: 'sunpeak', event: 'race', items: true, bots: 3, base: false };
  sim: Sim | null = null;
  status = '';
  /** a guest's estimate of the host's race clock */
  clock = new HostClock();
  private pingT = 0;
  private pings = 0;
  /** what each player wears (guests send theirs to the host, who puts them in the start message) */
  myLooks: Looks | undefined;
  private looksBy = new Map<string, Looks>();
  /** each player's upgrades, sent the same way, so every game simulates every rider with their real stats */
  myUp: Partial<Stats> | undefined;
  private upBy = new Map<string, Partial<Stats>>();
  /** which Uber each button does, mine and each player's (every game simulates every rider with them) */
  myUo: UberPick[] | undefined;
  private uoBy = new Map<string, UberPick[]>();
  private sendT = 0;
  /** each game sends the run stats of the riders it owns now and then (they are shown at the end) */
  private tallyT = 0;
  private finSent = new Set<number>();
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
    this.socket?.emit('guest:msg', { k: 'looks', looks: this.myLooks, up: this.myUp, uo: this.myUo });
  }
  setRider(riderId: string, outfit: number, gear: string, name: string): void {
    this.socket?.emit('room:chars', { chars: this.chars(riderId, outfit, gear, name) });
    if (!this.host) this.socket?.emit('guest:msg', { k: 'looks', looks: this.myLooks, up: this.myUp, uo: this.myUo });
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
    const entrants: Entrant[] = this.seats.map((s) => ({ riderId: s.riderId, name: s.name, outfit: 0, gear: s.gear, local: false, human: true, bot: false, owner: s.userId, looks: s.userId === myUserId ? this.myLooks : this.looksBy.get(s.userId), up: s.userId === myUserId ? this.myUp : this.upBy.get(s.userId), uberOrder: s.userId === myUserId ? this.myUo : this.uoBy.get(s.userId) }));
    entrants.push(...botPick());
    const m: StartMsg = { k: 'start', seed: Math.floor(Math.random() * 1e9), cfg: { ...this.cfg }, entrants };
    this.endSent = false;
    this.firstFinish = 0;
    this.socket?.emit('host:msg', m);
    return m;
  }

  /** hook a freshly built Sim up to the network */
  attach(sim: Sim, myUserId: string): void {
    this.sim = sim;
    this.me = myUserId;
    this.clock.reset();
    this.finSent.clear();
    this.tallyT = 0;
    this.pingT = 0;
    this.pings = 0;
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

  /** the host's race clock, here and now */
  hostNow(): number {
    const sim = this.sim;
    if (!sim) return 0;
    return this.host ? sim.t : this.clock.now(sim.t);
  }

  /** every frame while racing */
  tick(dt: number): void {
    const sim = this.sim;
    if (!sim || !this.socket) return;
    // guests keep measuring the host's clock: quickly at first, then once a second
    if (!this.host) {
      this.pingT -= dt;
      if (this.pingT <= 0) {
        this.pingT = this.pings++ < 6 ? 0.2 : 1;
        this.socket.emit('guest:msg', { k: 'ping', t: sim.t });
      }
    }
    this.tallyT -= dt;
    // and straight away when one of them finishes, so the results have the final numbers
    const fin = sim.riders.some((r) => r.local && r.finished && !this.finSent.has(r.idx));
    if (fin) for (const r of sim.riders) if (r.local && r.finished) this.finSent.add(r.idx);
    if (this.tallyT <= 0 || fin) {
      this.tallyT = 1;
      this.sendTallies();
    }
    this.sendT -= dt;
    if (this.sendT > 0) return;
    this.sendT = 1 / SEND_HZ;
    const now = this.hostNow();
    // send the riders this game owns: the host its own and the bots, a guest its own
    const rs = sim.riders.filter((r) => r.local).map((r) => packState(r, now));
    if (this.host) {
      this.socket.emit('host:msg', { k: 'snap', rs });
      this.checkEnd();
    } else for (const d of rs) this.socket.emit('guest:msg', { k: 'st', d });
  }

  private sendTallies(): void {
    const sim = this.sim;
    if (!sim || !this.socket) return;
    for (const r of sim.riders) {
      if (!r.local) continue;
      const m: Msg = { k: 'tally', r: r.idx, t: r.tally };
      if (this.host) this.socket.emit('host:msg', m);
      else this.socket.emit('guest:msg', m);
    }
  }
  /** someone else's rider's run stats */
  private takeTally(i: number, t: Tally | undefined): void {
    const r = this.sim?.riders[i];
    if (r && !r.local && t) r.tally = t;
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
      // everyone's run stats as the host has them, for the results screens
      this.socket!.emit('host:msg', { k: 'end', results, tallies: sim.riders.map((r) => r.tally) });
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
      const now = this.hostNow();
      for (const d of m.rs) applyState(this.sim, d, now);
    } else if (m.k === 'st' && this.sim) {
      // another guest's rider, relayed by the host
      applyState(this.sim, m.d, this.hostNow());
    } else if (m.k === 'pong' && this.sim) {
      if (m.to === this.me) this.clock.pong(m.t, m.h, this.sim.t);
    } else if (m.k === 'fire' && this.sim) {
      if (!this.sim.riders[m.e.r]?.local) this.sim.addRemoteFire(m.e);
    } else if (m.k === 'hit' && this.sim) {
      this.hit(m);
    } else if (m.k === 'smack' && this.sim) {
      this.smack(m);
    } else if (m.k === 'tally') {
      this.takeTally(m.r, m.t);
    } else if (m.k === 'end') {
      m.tallies?.forEach((t, i) => this.takeTally(i, t));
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
      if (m.up) this.upBy.set(_from, m.up);
      if (m.uo) this.uoBy.set(_from, m.uo);
      return;
    }
    if (m.k === 'ping') {
      this.socket?.emit('host:msg', { k: 'pong', t: m.t, h: this.sim?.t ?? 0, to: _from });
      return;
    }
    if (m.k === 'tally') {
      this.takeTally(m.r, m.t);
      this.socket?.emit('host:msg', m);
      return;
    }
    if (m.k === 'st' && this.sim) {
      applyState(this.sim, m.d, this.sim.t);
      // straight on to the other guests (not held for the next snapshot)
      this.socket?.emit('host:msg', m);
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
