/** Pure game rules. Every change to a room goes through `reduce` inside a database transaction. */

export type TeamId = 'red' | 'blue';
export type Phase =
  | 'lobby' | 'answer' | 'guess' | 'guessReveal' | 'roundOne'
  | 'teams' | 'trivia' | 'triviaReveal' | 'final';

export interface Player { id: string; name: string }
type Map<T> = Record<string, T>;

export interface Settings {
  prompts: string[];
  /** Trivia categories in play: id plus the index (0-3) of the right answer to each question. */
  cats: { id: string; key: number[] }[];
}

export interface Room {
  code: string; hostId: string; proto: number; phase: Phase; lastActive: number;
  order: string[]; players: Map<Player>; presence: Map<boolean>;
  settings: Settings;
  answers: Map<Map<string>>;            // player -> q0.. -> text
  answersIn: Map<boolean>;
  guessIndex: number;
  guesses: Map<Map<Map<string>>>;       // q0.. -> guesser -> author -> guessed player
  guessesIn: Map<Map<boolean>>;         // q0.. -> guesser
  teams: Map<TeamId>;
  captains: Partial<Record<TeamId, string>>;
  catIndex: number;
  picks: Map<Map<Map<number>>>;         // c0.. -> q0.. -> player -> option
  finals: Map<Map<Map<number>>>;        // c0.. -> team -> q0.. -> option
  boosts: Map<Map<number>>;             // c0.. -> team -> question index
  submitted: Map<Map<boolean>>;         // c0.. -> team
  firstIn: Map<TeamId>;                 // c0.. -> team that submitted first
}

export const PROTO = 1;
export const MAX_PLAYERS = 12;
export const NAME_MAX = 16;
export const ANSWER_MAX = 120;
export const POINTS = 10;
export const SPEED = 5;
export const TEAMS: TeamId[] = ['red', 'blue'];

export const q = (i: number) => `q${i}`;
export const c = (i: number) => `c${i}`;

export type Action =
  | { type: 'JOIN'; id: string; name: string }
  | { type: 'REMOVE'; by: string; id: string }
  | { type: 'START'; by: string; settings: Settings; seed: number }
  | { type: 'ANSWERS'; id: string; answers: Map<string> }
  | { type: 'EDIT_ANSWERS'; id: string }
  | { type: 'GUESS'; id: string; index: number; map: Map<string> }
  | { type: 'ADVANCE'; by: string; from: Phase; index: number; seed: number }
  | { type: 'SHUFFLE'; by: string; seed: number }
  | { type: 'MOVE'; by: string; id: string }
  | { type: 'PICK'; id: string; cat: number; question: number; option: number }
  | { type: 'BOOST'; id: string; cat: number; question: number }
  | { type: 'SUBMIT'; id: string; cat: number }
  | { type: 'CAPTAIN'; id: string }
  | { type: 'AGAIN'; by: string };

const blank = {
  answers: {}, answersIn: {}, guessIndex: 0, guesses: {}, guessesIn: {}, teams: {}, captains: {},
  catIndex: 0, picks: {}, finals: {}, boosts: {}, submitted: {}, firstIn: {},
};

export function createRoom(code: string, host: Player): Room {
  return {
    code, hostId: host.id, proto: PROTO, phase: 'lobby', lastActive: 0,
    order: [host.id], players: { [host.id]: host }, presence: {},
    settings: { prompts: [], cats: [] }, ...structuredClone(blank),
  };
}

/** The database drops empty objects and arrays, so put them back. */
export function normalize(raw: any): Room {
  return {
    ...structuredClone(blank), ...raw,
    order: raw.order ?? [], players: raw.players ?? {}, presence: raw.presence ?? {},
    settings: { prompts: raw.settings?.prompts ?? [], cats: raw.settings?.cats ?? [] },
  };
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(list: T[], seed: number): T[] {
  const out = [...list], r = rng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The host runs the game. If they drop, the earliest player still here takes over. */
export function actingHost(room: Room): string {
  if (room.presence[room.hostId]) return room.hostId;
  return room.order.find((id) => room.presence[id]) ?? room.hostId;
}

export const members = (room: Room, team: TeamId) => room.order.filter((id) => room.teams[id] === team);
export const activeTeams = (room: Room) => TEAMS.filter((t) => members(room, t).length > 0);

function assignTeams(room: Room, seed: number): Room {
  const ids = shuffle(room.order, seed);
  const teams: Map<TeamId> = {};
  ids.forEach((id, i) => { teams[id] = TEAMS[i % 2]; });
  return { ...room, teams, captains: pickCaptains({ ...room, teams }, seed + 1) };
}

function pickCaptains(room: Room, seed: number): Room['captains'] {
  const out: Room['captains'] = {};
  TEAMS.forEach((t, i) => {
    const all = members(room, t);
    const here = all.filter((id) => room.presence[id]);
    const pick = shuffle(here.length ? here : all, seed + i)[0];
    if (pick) out[t] = pick;
  });
  return out;
}

export const same = (a: string, b: string) => tidy(a) === tidy(b);
const tidy = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '') || s.trim();

/** Players who answered this question. */
export const authors = (room: Room, i: number) => room.order.filter((id) => room.answers[id]?.[q(i)]);

/** Answers a player has to match: everyone's but their own. */
export const cardsFor = (room: Room, i: number, me: string) => authors(room, i).filter((id) => id !== me);

/** Right if it names the author, or anyone who gave the same answer. */
export function guessRight(room: Room, i: number, author: string, guessed?: string): boolean {
  if (!guessed) return false;
  const a = room.answers[author]?.[q(i)], b = room.answers[guessed]?.[q(i)];
  return guessed === author || (!!a && !!b && same(a, b));
}

export function guessScore(room: Room, id: string, only?: number) {
  let right = 0, total = 0;
  room.settings.prompts.forEach((_, i) => {
    if (only != null && i !== only) return;
    for (const author of cardsFor(room, i, id)) {
      total++;
      if (guessRight(room, i, author, room.guesses[q(i)]?.[id]?.[author])) right++;
    }
  });
  return { right, total, pct: total ? (right / total) * 100 : 0 };
}

export function teamRoundOne(room: Room, team: TeamId): number {
  const ids = members(room, team);
  return ids.length ? ids.reduce((s, id) => s + guessScore(room, id).pct, 0) / ids.length : 0;
}

export function catScore(room: Room, team: TeamId, cat: number) {
  const key = room.settings.cats[cat]?.key ?? [];
  const mine = room.finals[c(cat)]?.[team] ?? {};
  const boost = room.boosts[c(cat)]?.[team];
  let right = 0, points = 0;
  key.forEach((k, i) => {
    if (mine[q(i)] !== k) return;
    right++;
    points += boost === i ? POINTS * 2 : POINTS;
  });
  const speed = activeTeams(room).length > 1 && room.firstIn[c(cat)] === team ? SPEED : 0;
  return { right, points, speed, total: points + speed };
}

/** Trivia as a score out of 100, so it weighs the same as round 1. */
export function teamTrivia(room: Room, team: TeamId): number {
  const bonus = activeTeams(room).length > 1 ? SPEED : 0;
  let got = 0, max = 0;
  room.settings.cats.forEach((cat, i) => {
    got += catScore(room, team, i).total;
    max += (cat.key.length + 1) * POINTS + bonus;
  });
  return max ? (got / max) * 100 : 0;
}

export const solo = (room: Room) => room.order.length === 1;
export const teamTotal = (room: Room, t: TeamId) => (solo(room) ? 0 : teamRoundOne(room, t)) + teamTrivia(room, t);

const allIn = (room: Room, done: Map<boolean> = {}) => room.order.every((id) => done[id]);

/** Guess questions someone can actually play; skips any that nobody answered. */
function nextPrompt(room: Room, from: number): number {
  for (let i = from; i < room.settings.prompts.length; i++) if (authors(room, i).length) return i;
  return -1;
}

function toGuess(room: Room, from: number): Room {
  const i = nextPrompt(room, from);
  return i < 0 ? { ...room, phase: 'roundOne' } : { ...room, phase: 'guess', guessIndex: i };
}

const stepIndex = (room: Room) => (room.phase.startsWith('trivia') ? room.catIndex : room.guessIndex);

export function reduce(room: Room, a: Action): Room {
  switch (a.type) {
    case 'JOIN': {
      if (room.players[a.id]) return { ...room, players: { ...room.players, [a.id]: { id: a.id, name: a.name } } };
      if (room.phase !== 'lobby' || room.order.length >= MAX_PLAYERS) return room;
      return { ...room, order: [...room.order, a.id], players: { ...room.players, [a.id]: { id: a.id, name: a.name } } };
    }
    case 'REMOVE': {
      if (room.phase !== 'lobby' || a.id === room.hostId || (a.by !== a.id && a.by !== actingHost(room))) return room;
      const players = { ...room.players }, presence = { ...room.presence };
      delete players[a.id];
      delete presence[a.id];
      return { ...room, players, presence, order: room.order.filter((id) => id !== a.id) };
    }
    case 'START': {
      if (room.phase !== 'lobby' || a.by !== actingHost(room)) return room;
      const next: Room = { ...room, ...structuredClone(blank), settings: a.settings };
      return solo(room) ? { ...assignTeams(next, a.seed), phase: 'trivia' } : { ...next, phase: 'answer' };
    }
    case 'ANSWERS': {
      if (room.phase !== 'answer' || !room.players[a.id]) return room;
      const mine: Map<string> = {};
      room.settings.prompts.forEach((_, i) => {
        const t = (a.answers[q(i)] ?? '').trim().slice(0, ANSWER_MAX);
        if (t) mine[q(i)] = t;
      });
      const next = {
        ...room,
        answers: { ...room.answers, [a.id]: mine },
        answersIn: { ...room.answersIn, [a.id]: true },
      };
      return allIn(next, next.answersIn) ? toGuess(next, 0) : next;
    }
    case 'EDIT_ANSWERS': {
      if (room.phase !== 'answer') return room;
      const answersIn = { ...room.answersIn };
      delete answersIn[a.id];
      return { ...room, answersIn };
    }
    case 'GUESS': {
      if (room.phase !== 'guess' || a.index !== room.guessIndex || !room.players[a.id]) return room;
      const k = q(a.index);
      const next = {
        ...room,
        guesses: { ...room.guesses, [k]: { ...room.guesses[k], [a.id]: a.map } },
        guessesIn: { ...room.guessesIn, [k]: { ...room.guessesIn[k], [a.id]: true } },
      };
      return allIn(next, next.guessesIn[k]) ? { ...next, phase: 'guessReveal' } : next;
    }
    case 'ADVANCE': {
      // `from` and `index` make a double tap harmless.
      if (a.by !== actingHost(room) || a.from !== room.phase || a.index !== stepIndex(room)) return room;
      switch (room.phase) {
        case 'answer': return toGuess(room, 0);
        case 'guess': return { ...room, phase: 'guessReveal' };
        case 'guessReveal': return toGuess(room, room.guessIndex + 1);
        case 'roundOne': return { ...assignTeams(room, a.seed), phase: 'teams' };
        case 'teams': return activeTeams(room).length === 2 ? { ...room, phase: 'trivia', catIndex: 0 } : room;
        case 'triviaReveal':
          return room.catIndex + 1 < room.settings.cats.length
            ? { ...room, phase: 'trivia', catIndex: room.catIndex + 1 }
            : { ...room, phase: 'final' };
        default: return room;
      }
    }
    case 'SHUFFLE':
      return room.phase === 'teams' && a.by === actingHost(room) ? assignTeams(room, a.seed) : room;
    case 'MOVE': {
      if (room.phase !== 'teams' || a.by !== actingHost(room) || !room.teams[a.id]) return room;
      const from = room.teams[a.id], to: TeamId = from === 'red' ? 'blue' : 'red';
      const next = { ...room, teams: { ...room.teams, [a.id]: to } };
      const captains = { ...room.captains };
      if (captains[from] === a.id) {
        const left = members(next, from);
        if (left.length) captains[from] = left[0]; else delete captains[from];
      }
      if (!captains[to]) captains[to] = a.id;
      return { ...next, captains };
    }
    case 'PICK': {
      const team = room.teams[a.id], k = c(a.cat);
      if (room.phase !== 'trivia' || a.cat !== room.catIndex || !team || room.submitted[k]?.[team]) return room;
      const cat = room.picks[k] ?? {};
      const next = { ...room, picks: { ...room.picks, [k]: { ...cat, [q(a.question)]: { ...cat[q(a.question)], [a.id]: a.option } } } };
      if (room.captains[team] !== a.id) return next;
      const fin = room.finals[k] ?? {};
      return { ...next, finals: { ...room.finals, [k]: { ...fin, [team]: { ...fin[team], [q(a.question)]: a.option } } } };
    }
    case 'BOOST': {
      const team = room.teams[a.id], k = c(a.cat);
      if (room.phase !== 'trivia' || a.cat !== room.catIndex || !team || room.captains[team] !== a.id || room.submitted[k]?.[team]) return room;
      const cat = { ...room.boosts[k] };
      if (cat[team] === a.question) delete cat[team]; else cat[team] = a.question;
      return { ...room, boosts: { ...room.boosts, [k]: cat } };
    }
    case 'SUBMIT': {
      const team = room.teams[a.id], k = c(a.cat);
      if (room.phase !== 'trivia' || a.cat !== room.catIndex || !team || room.captains[team] !== a.id || room.submitted[k]?.[team]) return room;
      const count = room.settings.cats[a.cat].key.length;
      if (Object.keys(room.finals[k]?.[team] ?? {}).length < count) return room;
      const submitted = { ...room.submitted, [k]: { ...room.submitted[k], [team]: true } };
      const next = { ...room, submitted, firstIn: { ...room.firstIn, [k]: room.firstIn[k] ?? team } };
      return activeTeams(room).every((t) => submitted[k][t]) ? { ...next, phase: 'triviaReveal' } : next;
    }
    case 'CAPTAIN': {
      // A teammate can only take over once the captain has dropped off.
      const team = room.teams[a.id], cap = team && room.captains[team];
      if (!team || (cap && room.presence[cap])) return room;
      return { ...room, captains: { ...room.captains, [team]: a.id } };
    }
    case 'AGAIN':
      return room.phase === 'final' && a.by === actingHost(room)
        ? { ...room, ...structuredClone(blank), phase: 'lobby' } : room;
  }
}
