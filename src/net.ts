import { useSyncExternalStore } from 'react';
import { initializeApp } from 'firebase/app';
import { get, getDatabase, onDisconnect, onValue, ref, remove, runTransaction, serverTimestamp, set } from 'firebase/database';
import { firebaseConfig } from './firebaseConfig';
import { MAX_PLAYERS, PROTO, createRoom, normalize, reduce, type Action, type Player, type Room } from './game';

const db = getDatabase(initializeApp(firebaseConfig));
const ROOT = 'rooms-newyears';
const STALE_MS = 24 * 60 * 60_000;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O, so codes read aloud clearly

const roomRef = (code: string) => ref(db, `${ROOT}/${code}`);
const presenceRef = (code: string, id: string) => ref(db, `${ROOT}/${code}/presence/${id}`);

function read(key: string) { try { return localStorage.getItem(key); } catch { return null; } }
function write(key: string, v: string | null) {
  try { if (v == null) localStorage.removeItem(key); else localStorage.setItem(key, v); } catch { /* private mode */ }
}
export const storage = { read, write };

const bytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const newId = () => 'p' + Array.from(bytes(10), (b) => b.toString(16).padStart(2, '0')).join('');
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => LETTERS[n % LETTERS.length]).join('');
export const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

export interface State {
  room: Room | null;
  me: string;
  connected: boolean;
  /** True while reopening the room this phone was last in. */
  restoring: boolean;
  notice: string | null;
}

let state: State = {
  room: null, me: read('nye:id') ?? newId(), connected: true, restoring: !!read('nye:room'), notice: null,
};
write('nye:id', state.me);
const listeners = new Set<() => void>();
const patch = (p: Partial<State>) => { state = { ...state, ...p }; listeners.forEach((l) => l()); };
export const useStore = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);

let stop: (() => void) | null = null;
let current: string | null = null;

function enter(code: string, id: string) {
  stop?.();
  current = code;
  if (id !== state.me) { write('nye:id', id); patch({ me: id }); }
  write('nye:room', code);
  const offRoom = onValue(roomRef(code), (snap) => {
    const raw = snap.val();
    const room = raw ? normalize(raw) : null;
    if (!room || !room.players[id]) {
      exit(room ? 'You were removed from the room.' : 'That room has closed.');
      return;
    }
    patch({ room, restoring: false });
  });
  // Presence has to be set again after every reconnect: the server clears it when a phone sleeps.
  let seen = false;
  const offConn = onValue(ref(db, '.info/connected'), (snap) => {
    const up = snap.val() === true;
    if (up) {
      seen = true;
      onDisconnect(presenceRef(code, id)).remove();
      set(presenceRef(code, id), true).catch(() => {});
    }
    patch({ connected: up || !seen });
  });
  stop = () => { offRoom(); offConn(); };
}

function exit(notice: string | null) {
  stop?.();
  stop = null;
  current = null;
  write('nye:room', null);
  patch({ room: null, restoring: false, notice, connected: true });
}

export const clearNotice = () => patch({ notice: null });

async function send(code: string, action: Action) {
  await runTransaction(roomRef(code), (cur) =>
    // Null means "not loaded yet": returning null makes Firebase retry with the real room.
    cur == null ? null : { ...reduce(normalize(cur), action), lastActive: serverTimestamp() });
}

export function dispatch(action: Action) {
  if (current) send(current, action).catch(() => patch({ notice: "That didn't go through. Try again." }));
}

export async function host(name: string) {
  tidyOldRooms();
  let code = newCode();
  for (let i = 0; i < 5 && (await get(roomRef(code))).exists(); i++) code = newCode();
  await set(roomRef(code), { ...createRoom(code, { id: state.me, name }), lastActive: serverTimestamp() });
  enter(code, state.me);
}

export type JoinResult = { ok: true } | { ok: false; error: string } | { ok: false; seats: Player[] };

export async function join(code: string, name: string): Promise<JoinResult> {
  const raw = (await get(roomRef(code))).val();
  if (!raw) return { ok: false, error: 'No room with that code. Check the letters and try again.' };
  const room = normalize(raw);
  if (room.proto !== PROTO) return { ok: false, error: 'That room uses a different version. Refresh the page and try again.' };
  if (room.players[state.me]) { enter(code, state.me); return { ok: true }; }
  if (room.phase !== 'lobby') {
    const seats = room.order.filter((id) => !room.presence[id]).map((id) => room.players[id]);
    return seats.length ? { ok: false, seats } : { ok: false, error: 'That game has already started.' };
  }
  if (room.order.length >= MAX_PLAYERS) return { ok: false, error: `That room is full (${MAX_PLAYERS} players).` };
  await send(code, { type: 'JOIN', id: state.me, name });
  enter(code, state.me);
  return { ok: true };
}

/** Pick up a disconnected player's seat, for a phone that died or switched browsers. */
export const claimSeat = (code: string, id: string) => enter(code, id);

export async function leave() {
  const { room, me } = state;
  if (!room) return;
  const code = room.code;
  const last = !room.order.some((id) => id !== me && room.presence[id]);
  exit(null);
  onDisconnect(presenceRef(code, me)).cancel();
  if (room.phase === 'lobby' && (me === room.hostId || last)) await remove(roomRef(code));
  else if (room.phase === 'lobby') await send(code, { type: 'REMOVE', by: me, id: me });
  else await remove(presenceRef(code, me));
}

async function tidyOldRooms() {
  try {
    const rooms = (await get(ref(db, ROOT))).val() ?? {};
    for (const [code, r] of Object.entries<any>(rooms)) {
      if (typeof r?.lastActive === 'number' && Date.now() - r.lastActive > STALE_MS) remove(roomRef(code));
    }
  } catch { /* cleanup only */ }
}

const last = read('nye:room');
if (last) enter(last, state.me);
