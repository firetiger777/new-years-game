// Plays whole games in Chrome against the live database: node test/e2e.mjs four|twelve|solo|keyboard <url> <screenshot dir>
import { chromium } from 'playwright-core';
import { initializeApp } from 'firebase/app';
import { getDatabase, get, ref, remove, runTransaction, serverTimestamp, set, goOffline } from 'firebase/database';
import { firebaseConfig } from '../src/firebaseConfig.ts';
import * as g from '../src/game.ts';

const [mode, url, shots] = process.argv.slice(2);
const db = getDatabase(initializeApp(firebaseConfig));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
let code = '';
const room = async () => g.normalize((await get(ref(db, `rooms-newyears/${code}`))).val());
const bot = (a) => runTransaction(ref(db, `rooms-newyears/${code}`), (cur) => (cur == null ? null : { ...g.reduce(g.normalize(cur), a), lastActive: serverTimestamp() }));
const check = (ok, what) => { if (!ok) throw new Error('FAILED: ' + what); console.log(`${mode}: ok ${what}`); };
const until = async (what, fn) => { for (let i = 0; i < 80; i++) { const r = await room(); if (fn(r)) return r; await new Promise((s) => setTimeout(s, 100)); } throw new Error('TIMEOUT: ' + what); };

async function phone(size = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport: size, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(9000);
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return page;
}
const tap = (p, name) => p.getByRole('button', { name }).first().click();
const snap = async (p, name) => {
  await p.waitForTimeout(250);
  const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) errors.push(`${name} scrolls sideways by ${wide}px`);
  await p.screenshot({ path: `${shots}/${mode}-${name}.png` });
};
const idOf = (p) => p.evaluate(() => localStorage.getItem('nye:id'));

async function hostGame(p, name) {
  await p.goto(url);
  await snap(p, '01-menu');
  await tap(p, 'Host a game');
  await p.getByLabel('Your name').fill(name);
  await tap(p, 'Create room');
  code = (await p.locator('.pill').textContent()).trim();
}
async function answerAll(p, who) {
  for (let i = 0; i < 8; i++) {
    await p.locator('textarea').fill(`${who} answer ${i + 1}`);
    if (i < 7) await tap(p, /^Next/);
  }
  await tap(p, 'Submit my answers');
}
async function captainPlays(p, r, team, wrong, boost = true) {
  const cat = r.catIndex, key = r.settings.cats[cat].key;
  for (let i = 0; i < key.length; i++) {
    await p.getByRole('button', { name: new RegExp(`^Question ${i + 1}\\b`) }).click();
    await p.locator('.option').nth(wrong ? (key[i] + 1) % 4 : key[i]).click();
    await until('pick saved', (x) => x.finals[g.c(cat)]?.[team]?.[g.q(i)] != null);
    if (i === 0 && boost) await tap(p, /Supercharge this question/);
  }
}

try {
  if (mode === 'four') {
    const names = ['Nora', 'Maya', 'Theo', 'Priya'];
    const pages = await Promise.all(names.map(() => phone()));
    await hostGame(pages[0], names[0]);
    for (let i = 1; i < 4; i++) {
      await pages[i].goto(`${url}?room=${code}`);
      await pages[i].getByLabel('Your name').fill(names[i]);
      await tap(pages[i], 'Join game');
      await pages[i].getByText('Waiting for Nora to start').waitFor();
    }
    await snap(pages[0], '02-lobby');
    await tap(pages[0], /^Start with 4/);
    await pages[1].locator('textarea').waitFor();
    await snap(pages[1], '03-answer');
    await Promise.all(pages.map((p, i) => answerAll(p, names[i])));
    for (let i = 0; i < 8; i++) {
      const r = await until('guess phase', (x) => x.phase === 'guess' && x.guessIndex === i);
      await Promise.all(pages.map(async (p, k) => {
        const me = await idOf(p);
        await p.getByText(`Who wrote what? ${i + 1} of 8`).waitFor();
        if (i === 0 && k === 0) await snap(p, '04-guess');
        for (const author of g.cardsFor(r, i, me)) {
          const card = p.locator('.card', { hasText: r.answers[author][g.q(i)] });
          if ((await card.locator('.name-tag').textContent()) === r.players[author].name) continue;
          if (!(await card.locator('.names').count())) await card.locator('.match').click();
          await card.locator('.names button', { hasText: r.players[author].name }).click();
        }
        await tap(p, 'Lock in my guesses');
      }));
      await pages[0].getByText('You got 3 of 3').waitFor();
      if (i === 0) await snap(pages[0], '05-reveal');
      await tap(pages[0], /Next question|See round 1/);
    }
    await pages[0].getByText('Who knows this group best?').waitFor();
    await snap(pages[0], '06-round1');
    await tap(pages[0], 'Pick random teams');
    await pages[0].getByText('Meet the teams').waitFor();
    await tap(pages[0], 'Shuffle again');
    await snap(pages[0], '07-teams');
    await tap(pages[0], 'Start trivia');
    const ids = await Promise.all(pages.map(idOf));
    let r = await until('trivia', (x) => x.phase === 'trivia');
    for (let cat = 0; cat < r.settings.cats.length; cat++) {
      r = await until('category', (x) => x.phase === 'trivia' && x.catIndex === cat);
      const cap = (t) => pages[ids.indexOf(r.captains[t])];
      const mate = pages[ids.indexOf(g.members(r, 'red').find((x) => x !== r.captains.red))];
      if (cat === 0) {
        await mate.locator('.option').nth(2).click();
        const m = await until('mate pick', (x) => Object.keys(x.picks.c0?.q0 ?? {}).length === 1);
        check(!m.finals.c0, 'a teammate tap does not set the answer');
        check(!(await mate.getByRole('button', { name: /Supercharge|Submit/ }).count()), 'teammates have no Supercharge or Submit');
        await cap('red').getByText("You're the team captain!").waitFor();
        check(!(await mate.getByText("You're the team captain!").count()), 'only the captain sees the captain card');
      }
      await captainPlays(cap('red'), r, 'red', false);
      if (cat === 0) await snap(cap('red'), '08-trivia-captain');
      await tap(cap('red'), /^Submit all/);
      await cap('blue').getByText('Red submitted first').waitFor();
      check((await room()).phase === 'trivia', 'no reveal until both teams submit');
      await captainPlays(cap('blue'), r, 'blue', cat % 2 === 0, cat !== 1);
      if (cat === 0) await snap(cap('blue'), '09-trivia-blue');
      await tap(cap('blue'), /^Submit all/);
      if (cat === 1) {
        await cap('blue').getByText('Forgot your Supercharge?').waitFor();
        await snap(cap('blue'), '09-supercharge-reminder');
        check((await room()).phase === 'trivia', 'submitting without a Supercharge asks first');
        await tap(cap('blue'), 'Go back and use it');
        await tap(cap('blue'), /^Submit all/);
        await tap(cap('blue'), 'Submit without it');
      }
      await pages[0].getByText(/results$/).waitFor();
      if (cat === 0) await snap(pages[0], '10-trivia-reveal');
      await tap(pages[0], /Next category|See the final/);
    }
    await pages[0].getByText('Red team wins!').waitFor();
    await snap(pages[0], '11-final');
    check(Math.round(g.teamTotal(await room(), 'red')) === 200, 'a perfect team scores 200');
    await pages[0].getByText('Happy New Year!').waitFor();
    check(!(await pages[0].getByRole('button', { name: 'Back to the lobby' }).count()), 'one game only: the host has no replay button');
    const late = await phone();
    await late.goto(`${url}?room=${code}`);
    await late.getByLabel('Your name').fill('Late');
    await tap(late, 'Join game');
    await late.getByText('That game has already started').waitFor();
    check(true, 'latecomers cannot join');
    r = await room();
    check(g.members(r, 'red').length === 2 && g.members(r, 'blue').length === 2, '4 players split 2 and 2');
  }

  if (mode === 'twelve') {
    const p = await phone();
    await hostGame(p, 'Nora');
    const me = await idOf(p);
    const bots = ['Alexandria-Rose', 'Maya', 'Theo', 'Priya', 'Sam', 'Jordan', 'Wei', 'Olu', 'Casey', 'Rosa', 'Nikolai'].map((n, i) => [`bot${i}`, n]);
    for (const [id, name] of bots) { await bot({ type: 'JOIN', id, name }); await set(ref(db, `rooms-newyears/${code}/presence/${id}`), true); }
    await p.getByText('12 of 12 players').waitFor();
    await snap(p, '02-lobby');
    const late = await phone();
    await late.goto(`${url}?room=${code}`);
    await late.getByLabel('Your name').fill('Late');
    await tap(late, 'Join game');
    await late.getByText('That room is full').waitFor();
    check(true, 'a 13th player is told the room is full');
    await tap(p, /^Start with 12/);
    const long = 'I genuinely believed the Knicks would lose and told everyone at work about it for three straight months';
    for (const [id] of bots) await bot({ type: 'ANSWERS', id, answers: Object.fromEntries(Array.from({ length: 8 }, (_, i) => [g.q(i), id === 'bot0' ? long : id === 'bot1' || id === 'bot2' ? 'Same thing' : `${id} said ${i}`])) });
    await answerAll(p, 'Nora');
    let r = await until('guess', (x) => x.phase === 'guess');
    await p.getByText('11 left to match').waitFor();
    await snap(p, '04-guess');
    for (const [id] of bots.slice(0, 10)) await bot({ type: 'GUESS', id, index: 0, map: Object.fromEntries(g.cardsFor(r, 0, id).map((a, k, l) => [a, l[(k + (id === 'bot3' ? 0 : 1)) % l.length]])) });
    for (let n = 11; n > 0;) { await p.locator('.names button:not(.used):not(.sel)').first().click(); n = await p.getByText(/left to match/).count() ? parseInt(await p.getByText(/left to match/).textContent()) : 0; }
    await tap(p, 'Lock in my guesses');
    await tap(p, 'Reveal without them');
    for (let i = 0; ; i++) {
      r = await until('reveal', (x) => x.phase !== 'guess' || x.guessIndex === i);
      if (r.phase === 'guess') await bot({ type: 'ADVANCE', by: me, from: 'guess', index: i, seed: 1 });
      if (i === 0) { await p.getByText('The answers').waitFor(); await snap(p, '05-reveal'); }
      await bot({ type: 'ADVANCE', by: me, from: 'guessReveal', index: i, seed: 1 });
      if ((await room()).phase === 'roundOne') break;
    }
    await p.getByText('Who knows this group best?').waitFor();
    await tap(p, 'Pick random teams');
    await p.getByText('Meet the teams').waitFor();
    await snap(p, '07-teams');
    await tap(p, 'Start trivia');
    r = await until('trivia', (x) => x.phase === 'trivia');
    const mine = r.teams[me];
    for (const id of g.members(r, mine)) if (id !== me) await bot({ type: 'PICK', id, cat: 0, question: 0, option: 1 });
    await snap(p, '08-trivia-votes');
    check(g.members(r, 'red').length === 6 && g.members(r, 'blue').length === 6, '12 players split 6 and 6');
  }

  if (mode === 'keyboard') {
    // Chrome can't show a phone keyboard here, so fake what one does: the page keeps its size and the visible part shrinks.
    const sizes = [[390, 844, 430, 0], [390, 844, 430, 160], [360, 640, 300, 60], [320, 568, 290, 0], [760, 560, 290, 40]];
    for (const [width, height, seen, top] of sizes) {
      const p = await phone({ width, height });
      await p.addInitScript(() => {
        const vv = Object.assign(new EventTarget(), { width: innerWidth, height: innerHeight, offsetTop: 0, offsetLeft: 0, scale: 1 });
        Object.defineProperty(window, 'visualViewport', { value: vv });
        window.keyboard = (h, t) => { vv.height = h; vv.offsetTop = t; vv.dispatchEvent(new Event('resize')); };
      });
      const at = `${width}x${height}, ${seen} visible, moved ${top}`;
      const inView = async (what, loc) => {
        const b = await loc.boundingBox();
        check(b && b.y >= top - 1 && b.y + b.height <= top + seen + 1, `${what} is above the keyboard (${at})`);
      };
      await p.goto(url);
      await tap(p, 'Host a game');
      await p.getByLabel('Your name').fill('Nora');
      await p.evaluate(([h, t]) => window.keyboard(h, t), [seen, top]);
      await inView('Create room', p.getByRole('button', { name: 'Create room' }));
      await inView('the name field', p.getByLabel('Your name'));
      await tap(p, 'Create room');
      code = (await p.locator('.pill').textContent()).trim();
      await p.evaluate((h) => window.keyboard(h, 0), height);
      await bot({ type: 'JOIN', id: 'bot', name: 'Maya' });
      await tap(p, /^Start with 2/);
      const box = p.locator('textarea');
      await box.click();
      await p.evaluate(([h, t]) => window.keyboard(h, t), [seen, top]);
      for (let i = 0; i < 8; i++) {
        await box.fill(`Answer ${i + 1}`);
        const next = p.getByRole('button', { name: i < 7 ? 'Next' : 'Submit my answers' });
        if (i === 0 || i === 2 || i === 7) { await inView(i < 7 ? 'Next' : 'Submit', next); await inView('the text box', box);
          const [t, f] = [await box.boundingBox(), await p.locator('.foot').boundingBox()];
          check(t.y + t.height <= f.y + 1, `the buttons don't cover the text box (${at})`);
          await inView('the question', p.locator('label .title')); await snap(p, `${width}-${top}-q${i + 1}`); }
        if (i % 2) await box.press('Enter'); else if (i < 7) await next.click();
        if (i < 7) check(await box.evaluate((e) => e === document.activeElement), 'the keyboard stays up for the next question');
      }
      await p.context().close();
      await remove(ref(db, `rooms-newyears/${code}`));
    }
  }

  if (mode === 'solo') {
    const p = await phone({ width: 360, height: 640 });
    await hostGame(p, 'Nora');
    await snap(p, '02-lobby');
    await tap(p, 'Start solo trivia');
    let r = await until('trivia', (x) => x.phase === 'trivia');
    check(true, 'solo skips straight to trivia');
    await captainPlays(p, r, 'red', false);
    await p.reload();
    await p.getByRole('button', { name: /^Submit all/ }).waitFor();
    check(true, 'a refresh returns to the same place');
    await snap(p, '08-trivia');
    await p.context().close();
    await until('dropped', (x) => !Object.keys(x.presence).length);
    const p2 = await phone({ width: 360, height: 640 });
    await p2.goto(`${url}?room=${code}`);
    await p2.getByLabel('Your name').fill('Someone');
    await tap(p2, 'Join game');
    await p2.getByText('Which one is you?').waitFor();
    await tap(p2, 'Nora');
    await tap(p2, /^Submit all/);
    check(true, 'a new phone can take back a lost seat');
    for (let cat = 0; cat < r.settings.cats.length; cat++) {
      if (cat) { r = await until('category', (x) => x.phase === 'trivia' && x.catIndex === cat); await captainPlays(p2, r, 'red', false); await tap(p2, /^Submit all/); }
      await tap(p2, /Next category|See the final/);
    }
    await p2.getByText('100 out of 100').waitFor();
    await snap(p2, '11-final');
    check(true, 'a perfect solo game scores 100');
  }
  check(!errors.length, 'no page errors or sideways scrolling' + (errors.length ? ': ' + [...new Set(errors)].join(' | ').slice(0, 900) : ''));
} catch (e) {
  console.log(`${mode}: ${String(e).slice(0, 900)}`, [...new Set(errors)].join(' | ').slice(0, 600));
  let n = 0;
  for (const c of browser.contexts()) for (const p of c.pages()) await p.screenshot({ path: `${shots}/${mode}-fail-${n++}.png` }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  if (code) await remove(ref(db, `rooms-newyears/${code}`));
  goOffline(db);
}
process.exit();
