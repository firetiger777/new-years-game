import test from 'node:test';
import assert from 'node:assert/strict';
import * as g from '../src/game.ts';

const settings: g.Settings = { prompts: ['a', 'b'], cats: [{ id: 'x', key: Array(10).fill(1) }, { id: 'y', key: Array(10).fill(2) }] };
const roundTrip = (r: g.Room) => g.normalize(JSON.parse(JSON.stringify(r, (_k, v) => (v && typeof v === 'object' && !Object.keys(v).length ? undefined : v))));
const step = (r: g.Room, a: g.Action) => roundTrip(g.reduce(r, a));

function lobby(n: number) {
  let r = g.createRoom('ABCD', { id: 'p0', name: 'P0' });
  for (let i = 1; i < n; i++) r = step(r, { type: 'JOIN', id: `p${i}`, name: `P${i}` });
  r.presence = Object.fromEntries(r.order.map((id) => [id, true]));
  return r;
}
const adv = (r: g.Room) => step(r, { type: 'ADVANCE', by: 'p0', from: r.phase, index: r.phase.startsWith('trivia') ? r.catIndex : r.guessIndex, seed: 7 });

function playTrivia(r: g.Room, first: g.TeamId, option: Partial<Record<g.TeamId, number>>) {
  const cat = r.catIndex;
  const teams = [first, ...g.activeTeams(r).filter((t) => t !== first)];
  for (const t of teams) {
    const cap = r.captains[t]!;
    for (let i = 0; i < 10; i++) r = step(r, { type: 'PICK', id: cap, cat, question: i, option: option[t]! });
    r = step(r, { type: 'BOOST', id: cap, cat, question: 3 });
    r = step(r, { type: 'SUBMIT', id: cap, cat });
  }
  return r;
}

for (let n = 2; n <= 12; n++) test(`full game with ${n} players`, () => {
  let r = step(lobby(n), { type: 'START', by: 'p0', settings, seed: 1 });
  assert.equal(r.phase, 'answer');
  for (const id of r.order) r = step(r, { type: 'ANSWERS', id, answers: { q0: `one ${id}`, q1: `two ${id}` } });
  for (let i = 0; i < 2; i++) {
    assert.equal(r.phase, 'guess');
    for (const id of r.order) r = step(r, { type: 'GUESS', id, index: i, map: Object.fromEntries(g.cardsFor(r, i, id).map((x) => [x, x])) });
    assert.equal(r.phase, 'guessReveal');
    r = adv(r);
  }
  assert.equal(r.phase, 'roundOne');
  for (const id of r.order) assert.equal(g.guessScore(r, id).pct, 100);
  r = adv(r);
  assert.ok(Math.abs(g.members(r, 'red').length - g.members(r, 'blue').length) <= 1);
  for (const t of g.TEAMS) assert.equal(r.teams[r.captains[t]!], t);
  r = adv(r);
  r = playTrivia(r, 'red', { red: 1, blue: 0 });
  assert.deepEqual(g.catScore(r, 'red', 0), { right: 10, points: 110, speed: 5, total: 115 });
  assert.equal(g.catScore(r, 'blue', 0).total, 0);
  r = playTrivia(adv(r), 'blue', { red: 2, blue: 2 });
  assert.equal(g.catScore(r, 'red', 1).total, 110);
  assert.equal(g.catScore(r, 'blue', 1).total, 115);
  r = adv(r);
  assert.equal(r.phase, 'final');
  assert.equal(Math.round(g.teamTotal(r, 'red') * 100), Math.round((100 + (225 / 230) * 100) * 100));
  assert.equal(step(r, { type: 'AGAIN', by: 'p0' }).phase, 'lobby');
});

test('one player goes straight to trivia and can reach 100', () => {
  let r = step(lobby(1), { type: 'START', by: 'p0', settings, seed: 1 });
  assert.equal(r.phase, 'trivia');
  r = playTrivia(r, 'red', { red: 1 });
  r = playTrivia(adv(r), 'red', { red: 2 });
  r = adv(r);
  assert.equal(r.phase, 'final');
  assert.equal(g.teamTotal(r, 'red'), 100);
});

test('matching answers accept either name', () => {
  let r = step(lobby(3), { type: 'START', by: 'p0', settings, seed: 1 });
  r = step(r, { type: 'ANSWERS', id: 'p0', answers: { q0: 'x', q1: 'x' } });
  r = step(r, { type: 'ANSWERS', id: 'p1', answers: { q0: 'Aura!' } });
  r = step(r, { type: 'ANSWERS', id: 'p2', answers: { q0: 'aura' } });
  r = step(r, { type: 'GUESS', id: 'p0', index: 0, map: { p1: 'p2', p2: 'p1' } });
  assert.equal(g.guessScore(r, 'p0', 0).right, 2);
  assert.equal(g.guessScore(r, 'p1', 0).right, 0);
});

test('only the captain sets answers, boosts and submits', () => {
  let r = step(lobby(4), { type: 'START', by: 'p0', settings, seed: 1 });
  while (r.phase !== 'trivia') r = adv(r);
  const cap = r.captains.red!, mate = g.members(r, 'red').find((x) => x !== cap)!;
  r = step(r, { type: 'PICK', id: mate, cat: 0, question: 0, option: 1 });
  assert.equal(r.picks.c0.q0[mate], 1);
  assert.equal(r.finals.c0, undefined);
  r = step(r, { type: 'BOOST', id: mate, cat: 0, question: 0 });
  r = step(r, { type: 'SUBMIT', id: mate, cat: 0 });
  r = step(r, { type: 'CAPTAIN', id: mate });
  assert.equal(r.boosts.c0, undefined);
  assert.equal(r.captains.red, cap);
  r = step(r, { type: 'SUBMIT', id: cap, cat: 0 });
  assert.equal(r.submitted.c0, undefined, 'cannot submit with blanks');
  delete r.presence[cap];
  r = step(r, { type: 'CAPTAIN', id: mate });
  assert.equal(r.captains.red, mate);
});

test('double taps, late joins, a full room and a missing host', () => {
  let r = lobby(12);
  assert.equal(step(r, { type: 'JOIN', id: 'late', name: 'L' }).order.length, 12);
  r = step(r, { type: 'START', by: 'p0', settings, seed: 1 });
  assert.equal(step(r, { type: 'JOIN', id: 'late', name: 'L' }).order.length, 12);
  for (const id of r.order) r = step(r, { type: 'ANSWERS', id, answers: { q0: id, q1: id } });
  const a: g.Action = { type: 'ADVANCE', by: 'p0', from: 'guess', index: 0, seed: 1 };
  r = step(step(r, a), a);
  assert.equal(r.phase, 'guessReveal');
  assert.equal(step(r, { type: 'ADVANCE', by: 'p1', from: 'guessReveal', index: 0, seed: 1 }).phase, 'guessReveal');
  delete r.presence.p0;
  assert.equal(step(r, { type: 'ADVANCE', by: 'p1', from: 'guessReveal', index: 0, seed: 1 }).phase, 'guess');
});

test('moving players keeps a captain on each team', () => {
  let r = step(lobby(3), { type: 'START', by: 'p0', settings, seed: 1 });
  while (r.phase !== 'teams') r = adv(r);
  for (const id of ['p0', 'p1', 'p2', 'p0', 'p1']) {
    r = step(r, { type: 'MOVE', by: 'p0', id });
    for (const t of g.activeTeams(r)) assert.equal(r.teams[r.captains[t]!], t);
  }
});
