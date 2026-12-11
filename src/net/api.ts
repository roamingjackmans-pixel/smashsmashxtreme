// Shoallhell accounts (shared by the owner's games): email + password sign-in and the Ski Snowboard Xtreme cloud save
// (game id `sx`). The server URL comes from config.json (written at deploy; empty = this site, which Vite proxies).
import { mergeProfiles, profile, replaceProfile, setOnSave, type Profile } from '../save';

export class ApiError extends Error {
  status: number;
  constructor(status: number, msg: string) {
    super(msg);
    this.status = status;
  }
}

let serverPromise: Promise<string> | null = null;
export function serverBase(): Promise<string> {
  serverPromise ??= fetch(`${import.meta.env.BASE_URL}config.json`, { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : {}))
    .then((c: { server?: string }) => (c.server ?? '').replace(/\/$/, ''))
    .catch(() => '');
  return serverPromise;
}

const slot = new URLSearchParams(location.search).get('slot');
const TOKEN_KEY = slot ? `shoallhell.token.slot${slot}` : 'shoallhell.token';
export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}
function setToken(t: string | null): void {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* blocked */
  }
}

async function api<T>(path: string, body?: unknown, method?: string): Promise<T> {
  const base = await serverBase();
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${base}/games/shoallhell/api${path}`, {
      method: method ?? (body === undefined ? 'GET' : 'POST'),
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, 'No connection to the account server.');
  }
  let data: Record<string, unknown> = {};
  try {
    data = await res.json();
  } catch {
    /* not JSON */
  }
  if (!res.ok) throw new ApiError(res.status, String(data.error ?? `Error ${res.status}`));
  return data as T;
}

export interface User {
  id: string;
  name: string;
  email?: string;
}
export const account = { user: null as User | null, rev: 0, status: '' };
const listeners: (() => void)[] = [];
export function onAccount(f: () => void): void {
  listeners.push(f);
}
const changed = () => listeners.forEach((f) => f());

export async function signIn(email: string, password: string, create: boolean, name?: string): Promise<void> {
  const r = await api<{ token: string; user: User }>(create ? '/signup' : '/login', { email, password, name });
  setToken(r.token);
  account.user = r.user;
  await pull();
  changed();
}
export async function signOut(): Promise<void> {
  try {
    await api('/logout', {});
  } catch {
    /* gone anyway */
  }
  setToken(null);
  account.user = null;
  changed();
}
export async function forgot(email: string): Promise<void> {
  await api('/password/forgot', { email });
}
export async function resetPassword(email: string, code: string, password: string): Promise<void> {
  const r = await api<{ token: string; user: User }>('/password/reset', { email, code, password });
  setToken(r.token);
  account.user = r.user;
  await pull();
  changed();
}

/** on start: if a session is saved, fetch the account and merge the cloud save with this device's */
export async function restore(): Promise<void> {
  if (!getToken()) return;
  try {
    await pull();
    changed();
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) setToken(null);
  }
}

async function pull(): Promise<void> {
  const r = await api<{ user: User; profile: Profile | null; rev: number }>('/sx/me');
  account.user = r.user;
  account.rev = r.rev;
  if (r.profile && r.profile.v === 1) {
    replaceProfile(mergeProfiles(profile, r.profile));
  }
  void push();
}

let pushTimer: number | null = null;
let pushing = false;
async function push(): Promise<void> {
  if (!account.user || pushing) return;
  pushing = true;
  try {
    const r = await api<{ rev: number }>('/sx/profile', { profile, rev: account.rev }, 'PUT');
    account.rev = r.rev;
    account.status = 'Saved to your account';
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) {
      // another device saved: merge and try again
      try {
        const r = await api<{ profile: Profile | null; rev: number }>('/sx/me');
        account.rev = r.rev;
        if (r.profile) replaceProfile(mergeProfiles(profile, r.profile));
      } catch {
        /* next time */
      }
    } else account.status = 'Cloud save failed; saved on this device';
  } finally {
    pushing = false;
  }
}
setOnSave(() => {
  if (!account.user) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = window.setTimeout(() => void push(), 1500);
});

// ------------------------------------------------------------------ friends (shared by all of Joseph's games)

export interface Friend {
  id: string;
  name: string;
  code: string;
  online?: boolean;
  /** which game they are in, and the lobby code if they are in one */
  game?: string | null;
  lobby?: string | null;
}
export interface FriendsView {
  code: string;
  friends: Friend[];
  incoming: Friend[];
  outgoing: Friend[];
}
export const Friends = {
  list: () => api<FriendsView>('/friends'),
  add: (code: string) => api<{ ok: boolean; friends: boolean; view: FriendsView }>('/friends/add', { code }),
  accept: (id: string) => api<{ ok: boolean; view: FriendsView }>('/friends/accept', { id }),
  remove: (id: string) => api<{ ok: boolean; view: FriendsView }>('/friends/remove', { id }),
};
