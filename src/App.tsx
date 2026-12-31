import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import {
  ANSWER_MAX, MAX_PLAYERS, NAME_MAX, POINTS, SPEED, TEAMS, actingHost, activeTeams, authors, c, cardsFor, catScore,
  guessRight, guessScore, members, q, shuffle, solo, teamRoundOne, teamTotal, teamTrivia, type Player, type Room, type TeamId,
} from './game';
import { claimSeat, clearNotice, dispatch, host, join, leave, newSeed, storage, useStore } from './net';
import { PROMPTS } from './content/prompts';
import { CATEGORIES, category } from './content/trivia';
import { Avatar, Button, Confetti, Icon, Pager, Sheet, TEAM, nameOf, seat } from './ui';

/** One game per room this year. Set to true to let the host go back to the lobby after the final result. */
const REPLAY: boolean = false;

interface P { room: Room; me: string }
const promptOf = (room: Room, i: number) => PROMPTS.find((p) => p.id === room.settings.prompts[i]) ?? PROMPTS[i];
const amHost = ({ room, me }: P) => actingHost(room) === me;
const teamVars = (t: TeamId) => ({ '--team': TEAM[t].main, '--glow': TEAM[t].glow }) as CSSProperties;
const round = (n: number) => Math.round(n);

function advance({ room, me }: P) {
  dispatch({ type: 'ADVANCE', by: me, from: room.phase, index: room.phase.startsWith('trivia') ? room.catIndex : room.guessIndex, seed: newSeed() });
}

export function App() {
  const { room, me, connected, restoring, notice } = useStore();
  useEffect(() => { scrollTo(0, 0); }, [room?.phase, room?.guessIndex, room?.catIndex]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(clearNotice, 5000);
    return () => clearTimeout(t);
  }, [notice]);

  if (restoring) return <div className="app"><div className="body" style={{ justifyContent: 'center' }}><p className="hint">Reconnecting to your game…</p></div></div>;
  if (!room) return <Home notice={notice} />;
  const p = { room, me };
  return (
    <div className="app">
      <Top {...p} />
      {!connected && <p className="banner" role="status">Reconnecting…</p>}
      {notice && <p className="banner" role="status">{notice}</p>}
      {room.phase === 'lobby' && <Lobby {...p} />}
      {room.phase === 'answer' && <Answer {...p} />}
      {room.phase === 'guess' && <Guess key={room.guessIndex} {...p} />}
      {room.phase === 'guessReveal' && <GuessReveal {...p} />}
      {room.phase === 'roundOne' && <RoundOne {...p} />}
      {room.phase === 'teams' && <Teams {...p} />}
      {room.phase === 'trivia' && <Trivia key={room.catIndex} {...p} />}
      {room.phase === 'triviaReveal' && <TriviaReveal {...p} />}
      {room.phase === 'final' && <Final {...p} />}
    </div>
  );
}

/* ---------- Menu ---------- */

function Home({ notice }: { notice: string | null }) {
  const invited = useMemo(() => (new URLSearchParams(location.search).get('room') ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4), []);
  const [sheet, setSheet] = useState<'host' | 'join' | 'how' | null>(invited.length === 4 ? 'join' : null);
  const [name, setName] = useState(storage.read('nye:name') ?? '');
  const [code, setCode] = useState(invited);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [seats, setSeats] = useState<Player[] | null>(null);
  const open = (s: typeof sheet) => { setError(''); setSeats(null); setSheet(s); };

  async function go() {
    const n = name.trim();
    if (busy || !n || (sheet === 'join' && code.length !== 4)) return;
    setBusy(true);
    setError('');
    storage.write('nye:name', n);
    try {
      if (sheet === 'host') await host(n);
      else {
        const r = await join(code, n);
        if (!r.ok) 'seats' in r ? setSeats(r.seats) : setError(r.error);
      }
    } catch { setError("Couldn't connect. Check your internet and try again."); }
    setBusy(false);
  }

  return (
    <div className="menu">
      <div className="rays" aria-hidden="true" />
      <div className="app">
        <div className="stage">
          <div className="art" aria-hidden="true">
            <div className="slip"><p className="kicker">Who wrote this?</p><p className="big">“I named my sourdough starter.”</p></div>
            <div className="slip"><Icon name="bolt" size={22} /> Supercharged</div>
          </div>
        </div>
        <div className="body" style={{ flex: 'none' }}>
          {notice && <p className="banner" role="status">{notice}</p>}
          <h1>New Year's Game</h1>
          <p className="tag">Guess who wrote what, then settle it with 2026 trivia.</p>
          <div className="chips"><span className="chip">1–{MAX_PLAYERS} players</span><span className="chip">One phone each</span></div>
        </div>
        <div className="foot">
          <Button kind="white" onClick={() => open('host')}>Host a game</Button>
          <Button kind="gold" onClick={() => open('join')}>Join with a code</Button>
          <Button kind="glass" small onClick={() => open('how')}>How to play</Button>
        </div>
      </div>
      {(sheet === 'host' || sheet === 'join') && (
        <Sheet title={seats ? 'Which one is you?' : sheet === 'host' ? 'Host a game' : 'Join a game'} onClose={() => open(null)}>
          {seats ? (
            <>
              <p className="muted">This game has started. If you dropped out, pick your name to get your place back.</p>
              {seats.map((s) => <Button key={s.id} kind="white" onClick={() => claimSeat(code, s.id)}>{s.name}</Button>)}
            </>
          ) : (
            <form className="stack" onSubmit={(e) => { e.preventDefault(); go(); }}>
              {sheet === 'join' && (
                <label className="field">Room code
                  <input className="input code" value={code} autoFocus={!code} autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={4}
                    onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
                </label>
              )}
              <label className="field">Your name
                <input className="input" value={name} maxLength={NAME_MAX} autoFocus={sheet === 'host' || !!code} autoComplete="given-name" onChange={(e) => setName(e.target.value)} />
              </label>
              {error && <p className="error" role="alert">{error}</p>}
              <Button onClick={go} disabled={busy || !name.trim() || (sheet === 'join' && code.length !== 4)}>
                {busy ? 'Connecting…' : sheet === 'host' ? 'Create room' : 'Join game'}
              </Button>
              <button type="submit" hidden />
            </form>
          )}
        </Sheet>
      )}
      {sheet === 'how' && <HowTo onClose={() => open(null)} />}
    </div>
  );
}

function HowTo({ onClose }: { onClose: () => void }) {
  const steps: [string, string][] = [
    ['Answer', 'Everyone privately answers the same questions about their 2026.'],
    ['Guess who', "Match each answer to the player who wrote it. If two people gave the same answer, either name counts."],
    ['Team up', 'The game splits everyone into two random teams, each with a random captain.'],
    ['Trivia', `Work through each category together. Everyone can tap a pick, but only the captain's picks count. Correct answers are worth ${POINTS} points.`],
    ['Supercharge', `The captain can Supercharge one question per category to double it. The first team to submit gets +${SPEED}.`],
    ['Win', "Your team's guessing average and trivia score each count for up to 100."],
  ];
  return (
    <Sheet title="How to play" onClose={onClose}>
      <ol className="how">{steps.map(([t, d], i) => <li key={t}><b className="n">{i + 1}</b><div><b>{t}</b><p className="muted">{d}</p></div></li>)}</ol>
      <Button onClick={onClose}>Got it</Button>
    </Sheet>
  );
}

/* ---------- Shared bits ---------- */

function Top({ room, me }: P) {
  const [ask, setAsk] = useState(false);
  const [how, setHow] = useState(false);
  const closes = room.phase === 'lobby' && room.hostId === me;
  const team = room.teams[me];
  const captain = !!team && !solo(room) && room.captains[team] === me && room.phase !== 'final';
  return (
    <header className="top">
      <button type="button" className="round" aria-label="Leave game" onClick={() => setAsk(true)}><Icon name="x" size={16} /></button>
      <span className="mid" style={team && !solo(room) ? { color: team === 'red' ? '#C0182C' : '#0A66D6' } : undefined}>
        {team && !solo(room) ? <>{captain && <Icon name="crown" size={15} />} {TEAM[team].name} team{captain && ' captain'}</> : room.phase === 'lobby' ? `${room.order.length} of ${MAX_PLAYERS} players` : ''}
      </span>
      <span className="pill" aria-label={`Room code ${room.code}`}>{room.code}</span>
      <button type="button" className="round" aria-label="How to play" onClick={() => setHow(true)}><b>?</b></button>
      {how && <HowTo onClose={() => setHow(false)} />}
      {ask && (
        <Sheet title="Leave the game?" onClose={() => setAsk(false)}>
          <p className="muted">{closes ? 'You are the host, so this closes the room for everyone.' : `You can come back with the code ${room.code}.`}</p>
          <Button kind="red" onClick={() => { leave().catch(() => {}); }}>Leave</Button>
          <Button kind="white" onClick={() => setAsk(false)}>Stay</Button>
        </Sheet>
      )}
    </header>
  );
}

function Foot({ children }: { children: ReactNode }) { return <div className="foot">{children}</div>; }

function HostNext({ room, me, label, disabled }: P & { label: string; disabled?: boolean }) {
  return amHost({ room, me })
    ? <Button disabled={disabled} onClick={() => advance({ room, me })}>{label}</Button>
    : <p className="hint">Waiting for {nameOf(room, actingHost(room))} to continue</p>;
}

function Waiting({ room, me, done, title, force }: P & { done: Record<string, boolean>; title: string; force: string }) {
  const left = room.order.filter((id) => !done[id]).length;
  return (
    <>
      <h1 className="title center">{title}</h1>
      <p className="center muted">{left === 1 ? 'Waiting for 1 more player' : `Waiting for ${left} more players`}</p>
      <div className="grid">
        {room.order.map((id) => <Avatar key={id} room={room} id={id} me={me} dim={!done[id]} badge={done[id] ? <Icon name="check" size={14} /> : undefined} />)}
      </div>
      {amHost({ room, me }) && <Button kind="ghost" onClick={() => advance({ room, me })}>{force}</Button>}
    </>
  );
}

/* ---------- Lobby ---------- */

function Lobby({ room, me }: P) {
  const [copied, setCopied] = useState(false);
  const mine = amHost({ room, me });
  const link = `${location.origin}${location.pathname}?room=${room.code}`;
  async function invite() {
    try {
      if (navigator.share) await navigator.share({ title: "New Year's Game", text: `Join my New Year's Game. Room code: ${room.code}`, url: link });
      else { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch { /* share sheet closed */ }
  }
  const start = () => dispatch({
    type: 'START', by: me, seed: newSeed(),
    settings: { prompts: PROMPTS.slice(0, 8).map((p) => p.id), cats: CATEGORIES.map((k) => ({ id: k.id, key: k.questions.map((x) => x.answer) })) },
  });
  return (
    <>
      <main className="body">
        <p className="kicker center">Room code</p>
        <div className="tiles" aria-label={room.code.split('').join(' ')}>{room.code.split('').map((ch, i) => <span key={i}>{ch}</span>)}</div>
        <Button kind="white" small onClick={invite}>{copied ? 'Link copied' : 'Invite players'}</Button>
        <div className="grid" style={{ marginTop: 12 }}>
          {room.order.map((id) => (
            <div key={id}>
              <Avatar room={room} id={id} me={me} badge={id === room.hostId ? <Icon name="crown" size={14} /> : undefined} />
              {mine && id !== me && id !== room.hostId && (
                <button type="button" className="bare sub" style={{ width: '100%', minHeight: 28 }} aria-label={`Remove ${nameOf(room, id)}`}
                  onClick={() => dispatch({ type: 'REMOVE', by: me, id })}>Remove</button>
              )}
            </div>
          ))}
        </div>
      </main>
      <Foot>
        {mine ? (
          <>
            {room.order.length < 3 && <p className="hint">{solo(room) ? 'On your own, the game is trivia only.' : 'Guessing gets fun with 3 or more players.'}</p>}
            <Button onClick={start}>{solo(room) ? 'Start solo trivia' : `Start with ${room.order.length} players`}</Button>
          </>
        ) : <p className="hint">Waiting for {nameOf(room, actingHost(room))} to start</p>}
      </Foot>
    </>
  );
}

/* ---------- Round 1 ---------- */

function Answer({ room, me }: P) {
  const key = `nye:draft:${room.code}`;
  const [draft, setDraft] = useState<Record<string, string>>(() => {
    if (room.answers[me]) return room.answers[me];
    try { return JSON.parse(storage.read(key) ?? '{}'); } catch { return {}; }
  });
  const [i, setI] = useState(0);
  const n = room.settings.prompts.length;
  const prompt = promptOf(room, i);
  const filled = (k: number) => !!draft[q(k)]?.trim();
  const left = Array.from({ length: n }, (_, k) => k).filter((k) => !filled(k));
  const set = (v: string) => { const d = { ...draft, [q(i)]: v }; setDraft(d); storage.write(key, JSON.stringify(d)); };
  const submit = () => { storage.write(key, null); dispatch({ type: 'ANSWERS', id: me, answers: draft }); };

  if (room.answersIn[me]) {
    return (
      <main className="body">
        <Waiting room={room} me={me} done={room.answersIn} title="Your answers are in" force="Continue without them" />
        <Button kind="white" small onClick={() => dispatch({ type: 'EDIT_ANSWERS', id: me })}>Change my answers</Button>
      </main>
    );
  }
  return (
    <>
      <main className="body">
        <p className="kicker center">Round 1: your 2026</p>
        <Pager count={n} index={i} onChange={setI} state={(k) => ({ done: filled(k) })} />
        <label className="stack" style={{ marginTop: 6 }}>
          <span className="title">{prompt.text}</span>
          <span className="tip"><b>How to write it</b>{prompt.tip}</span>
          <span className="examples">Like: {prompt.examples.map((x) => `“${x}”`).join(' or ')}</span>
          <textarea className="input" rows={3} maxLength={ANSWER_MAX} placeholder="Your answer" value={draft[q(i)] ?? ''} enterKeyHint={i < n - 1 ? 'next' : 'done'}
            onChange={(e) => set(e.target.value.replace(/\n/g, ' '))}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (i < n - 1) setI(i + 1); else e.currentTarget.blur(); } }} />
        </label>
        <p className="muted aside">Everyone will guess who wrote this, so match the style above and don't sign it.</p>
      </main>
      <Foot>
        <div className="row">
          <Button kind="white" disabled={i === 0} onClick={() => setI(i - 1)}>Previous</Button>
          {i < n - 1 && <Button kind="midnight" onClick={() => setI(i + 1)}>Next</Button>}
        </div>
        {left.length === 0 ? <Button onClick={submit}>Submit my answers</Button>
          : i === n - 1 && <Button kind="ghost" onClick={() => setI(left[0])}>{left.length === 1 ? '1 question left' : `${left.length} questions left`}</Button>}
      </Foot>
    </>
  );
}

function hash(s: string) { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }

function Guess({ room, me }: P) {
  const i = room.guessIndex;
  const key = `nye:guess:${room.code}:${i}`;
  const cards = useMemo(() => shuffle(cardsFor(room, i, me), hash(room.code + me + i)), [room.code, me, i]);
  const names = useMemo(() => [...cards].sort((a, b) => nameOf(room, a).localeCompare(nameOf(room, b))), [cards]);
  const [map, setMap] = useState<Record<string, string>>(() => {
    try {
      const saved = JSON.parse(storage.read(key) ?? '{}');
      return Object.fromEntries(Object.entries<string>(saved).filter(([a, b]) => cards.includes(a) && cards.includes(b)));
    } catch { return {}; }
  });
  const [open, setOpen] = useState<string | null>(cards.find((id) => !map[id]) ?? null);
  const done = room.guessesIn[q(i)] ?? {};

  function choose(card: string, name: string) {
    const next = Object.fromEntries(Object.entries(map).filter(([, v]) => v !== name));
    if (map[card] !== name) next[card] = name;
    // The last pair is forced, so fill it in.
    const blank = cards.filter((x) => !next[x]), free = names.filter((x) => !Object.values(next).includes(x));
    if (map[card] !== name && blank.length === 1 && free.length === 1) next[blank[0]] = free[0];
    setMap(next);
    storage.write(key, JSON.stringify(next));
    setOpen(next[card] ? cards.find((x) => !next[x]) ?? null : card);
  }

  if (done[me]) return <main className="body"><Waiting room={room} me={me} done={done} title="Guesses locked in" force="Reveal without them" /></main>;
  const left = cards.filter((x) => !map[x]).length;
  const mine = room.answers[me]?.[q(i)];
  return (
    <>
      <main className="body">
        <p className="kicker">Who wrote what? {i + 1} of {room.settings.prompts.length}</p>
        <h1 className="title">{promptOf(room, i).text}</h1>
        <div className="stack">
          {cards.map((id) => {
            const on = open === id, who = map[id];
            return (
              <div key={id} className={`card${on ? ' on' : ''}`}>
                <button type="button" className="bare match" style={{ width: '100%', textAlign: 'left' }} aria-expanded={on} onClick={() => setOpen(on ? null : id)}>
                  <span className="answer">{room.answers[id][q(i)]}</span>
                  <span className={`name-tag${who ? '' : ' none'}`} style={who ? { background: seat(room, who) } : undefined}>{who ? nameOf(room, who) : 'Who?'}</span>
                </button>
                {on && (
                  <div className="names">
                    {names.map((n) => (
                      <button type="button" key={n} aria-pressed={who === n} onClick={() => choose(id, n)}
                        className={who === n ? 'sel' : Object.values(map).includes(n) ? 'used' : ''} style={who === n ? { background: seat(room, n) } : undefined}>
                        {nameOf(room, n)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {mine && <p className="hint">You wrote “{mine}”</p>}
      </main>
      <Foot>
        <Button disabled={left > 0} onClick={() => { storage.write(key, null); dispatch({ type: 'GUESS', id: me, index: i, map }); }}>
          {left > 0 ? `${left} left to match` : 'Lock in my guesses'}
        </Button>
      </Foot>
    </>
  );
}

function GuessReveal({ room, me }: P) {
  const i = room.guessIndex;
  const got = guessScore(room, me, i);
  const more = room.settings.prompts.some((_, k) => k > i && authors(room, k).length);
  return (
    <>
      <main className="body">
        <p className="kicker">The answers</p>
        <h1 className="title">{promptOf(room, i).text}</h1>
        <p className="big" style={{ color: 'var(--midnight)' }}>You got {got.right} of {got.total}</p>
        <div className="stack">
          {authors(room, i).map((id) => {
            const others = room.order.filter((x) => x !== id && room.guessesIn[q(i)]?.[x]);
            const right = others.filter((x) => guessRight(room, i, id, room.guesses[q(i)]?.[x]?.[id])).length;
            const mine = room.guesses[q(i)]?.[me]?.[id];
            const ok = guessRight(room, i, id, mine);
            return (
              <div key={id} className="card">
                <div className="match">
                  <span className="answer">{room.answers[id][q(i)]}</span>
                  <span className="name-tag" style={{ background: seat(room, id) }}>{nameOf(room, id)}</span>
                </div>
                <div className="meta">
                  {id === me ? <span>This was yours</span>
                    : ok ? <span className="good"><Icon name="check" size={16} />You got it</span>
                    : <span className="bad"><Icon name="x" size={13} />{mine ? `You said ${nameOf(room, mine)}` : 'No guess'}</span>}
                  <span>{right} of {others.length} got it</span>
                </div>
              </div>
            );
          })}
        </div>
      </main>
      <Foot><HostNext room={room} me={me} label={more ? 'Next question' : 'See round 1 results'} /></Foot>
    </>
  );
}

function RoundOne({ room, me }: P) {
  const list = room.order.map((id) => ({ id, ...guessScore(room, id) })).sort((a, b) => b.pct - a.pct);
  return (
    <>
      <main className="body">
        <p className="kicker center">Round 1 results</p>
        <h1 className="title center">Who knows this group best?</h1>
        <div className="stack">
          {list.map((x) => (
            <div key={x.id} className={`card rank${x.id === me ? ' on' : ''}`}>
              <span className="n">{list.findIndex((y) => round(y.pct) === round(x.pct)) + 1}</span>
              <span className="face" style={{ width: 38, height: 38, background: seat(room, x.id) }}>{nameOf(room, x.id)[0]?.toUpperCase()}</span>
              <span className="who">{nameOf(room, x.id)}</span>
              <span className="muted">{x.right} of {x.total}</span>
              <b>{round(x.pct)}</b>
            </div>
          ))}
        </div>
        <p className="hint">Next, random teams. Your team's round 1 score is the average of its players.</p>
      </main>
      <Foot><HostNext room={room} me={me} label="Pick random teams" /></Foot>
    </>
  );
}

/* ---------- Round 2 ---------- */

function CaptainCard({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="captain"><Icon name="crown" size={children ? 28 : 20} /><div><b>{title}</b>{children && <p>{children}</p>}</div></div>;
}

function Teams({ room, me }: P) {
  const mine = amHost({ room, me });
  return (
    <>
      <main className="body">
        <p className="kicker center">Round 2: trivia</p>
        <h1 className="title center">Meet the teams</h1>
        {TEAMS.map((t) => room.captains[t] === me && <CaptainCard key={t} title={`You're the ${TEAM[t].name} team captain!`}>Your picks are your team's answers. Only you can Supercharge and submit.</CaptainCard>)}
        <div className="row" style={{ alignItems: 'stretch' }}>
          {TEAMS.map((t) => (
            <section key={t} className="team" style={teamVars(t)}>
              <h3>{TEAM[t].name}</h3>
              <div className="grid">
                {members(room, t).map((id) => {
                  const cap = room.captains[t] === id;
                  const face = <Avatar room={room} id={id} me={me} size={46} color={TEAM[t].main} tag={cap ? 'Captain' : undefined} badge={cap ? <Icon name="crown" size={14} /> : undefined} />;
                  return mine ? <button type="button" key={id} className="bare" aria-label={`Move ${nameOf(room, id)} to the other team`} onClick={() => dispatch({ type: 'MOVE', by: me, id })}>{face}</button> : <div key={id}>{face}</div>;
                })}
              </div>
              <p className="center muted" style={{ marginTop: 14, fontWeight: 800 }}>Round 1: {round(teamRoundOne(room, t))}</p>
            </section>
          ))}
        </div>
        <p className="center muted">Talk it out and tap your picks. Only the captain's picks count, and only the captain can Supercharge and submit.</p>
        {mine && <p className="hint">Tap a player to move them to the other team.</p>}
      </main>
      <Foot>
        {mine && <Button kind="white" small onClick={() => dispatch({ type: 'SHUFFLE', by: me, seed: newSeed() })}>Shuffle again</Button>}
        <HostNext room={room} me={me} label="Start trivia" disabled={activeTeams(room).length < 2} />
      </Foot>
    </>
  );
}

function Trivia({ room, me }: P) {
  const [i, setI] = useState(0);
  const [remind, setRemind] = useState(false);
  const cat = room.catIndex, k = c(cat);
  const info = category(room.settings.cats[cat].id);
  const team = room.teams[me];
  if (!team || !info) return <main className="body"><p className="hint">Trivia is in progress.</p></main>;
  const captain = room.captains[team], isCap = captain === me, alone = solo(room);
  const finals = room.finals[k]?.[team] ?? {}, boost = room.boosts[k]?.[team];
  const locked = !!room.submitted[k]?.[team];
  const rival: TeamId = team === 'red' ? 'blue' : 'red';
  const rivalIn = !!room.submitted[k]?.[rival];
  const n = info.questions.length, item = info.questions[i];
  const missing = Array.from({ length: n }, (_, x) => x).filter((x) => finals[q(x)] == null);
  const picks = room.picks[k]?.[q(i)] ?? {};
  const capName = nameOf(room, captain);
  const capAway = !!captain && !room.presence[captain];
  const submit = () => { setRemind(false); dispatch({ type: 'SUBMIT', id: me, cat }); };
  return (
    <>
      <main className="body" style={teamVars(team)}>
        <p className="kicker center">Category {cat + 1} of {room.settings.cats.length}: {info.name}</p>
        {locked ? <p className="banner" role="status">Submitted. Waiting for {TEAM[rival].name} to finish.</p>
          : rivalIn && <p className="banner" role="status">{TEAM[rival].name} submitted first and gets +{SPEED}. Take your time.</p>}
        {isCap && !alone && !locked && <CaptainCard title="You're the team captain!" />}
        <Pager count={n} index={i} onChange={setI} state={(x) => ({ done: finals[q(x)] != null, bolt: boost === x })} />
        <h1 className="big" style={{ minHeight: 58 }}>{item.q}</h1>
        <div className="stack">
          {item.options.map((text, o) => {
            const voters = members(room, team).filter((id) => picks[id] === o);
            return (
              <button type="button" key={o} disabled={locked} aria-pressed={picks[me] === o}
                className={`option${finals[q(i)] === o ? ' final' : picks[me] === o ? ' mine' : ''}`}
                onClick={() => { navigator.vibrate?.(10); dispatch({ type: 'PICK', id: me, cat, question: i, option: o }); }}>
                <span className="l">{'ABCD'[o]}</span><span className="t">{text}</span>
                {!alone && <span className="votes" aria-label={voters.map((id) => nameOf(room, id)).join(', ')}>
                  {voters.map((id) => <span key={id} className="face" title={nameOf(room, id)} style={{ background: seat(room, id) }}>{nameOf(room, id)[0]?.toUpperCase()}</span>)}
                </span>}
              </button>
            );
          })}
        </div>
        {isCap && !locked && (
          <Button kind={boost === i ? 'gold' : 'white'} small onClick={() => dispatch({ type: 'BOOST', id: me, cat, question: i })}>
            <Icon name="bolt" />{boost === i ? 'Supercharged for double points' : boost == null ? 'Supercharge this question' : `Move Supercharge here from ${boost + 1}`}
          </Button>
        )}
        {!isCap && boost === i && <p className="hint" style={{ color: 'var(--gold-ink)' }}>{capName} Supercharged this one for double points</p>}
      </main>
      <Foot>
        <div className="row">
          <Button kind="white" small disabled={i === 0} onClick={() => setI(i - 1)}>Previous</Button>
          <Button kind="midnight" small disabled={i === n - 1} onClick={() => setI(i + 1)}>Next</Button>
        </div>
        {!locked && (isCap ? (
          <>
            {!missing.length && boost == null && <p className="hint">You haven't used your Supercharge yet.</p>}
            {missing.length
              ? <Button kind="ghost" onClick={() => setI(missing[0])}>{missing.length === 1 ? '1 question left' : `${missing.length} questions left`}</Button>
              : <Button onClick={() => (boost == null ? setRemind(true) : submit())}>Submit all {n} answers</Button>}
          </>
        ) : capAway
          ? <Button kind="gold" onClick={() => dispatch({ type: 'CAPTAIN', id: me })}>{capName} is offline. Take over as captain</Button>
          : <p className="hint">{capName} is captain and submits for the team</p>)}
      </Foot>
      {remind && isCap && !locked && (
        <Sheet title="Forgot your Supercharge?" onClose={() => setRemind(false)}>
          <p className="muted">It doubles the points on one question if you get it right. You get one per category, and it doesn't carry over.</p>
          <Button kind="gold" onClick={() => setRemind(false)}><Icon name="bolt" />Go back and use it</Button>
          <Button kind="white" onClick={submit}>Submit without it</Button>
        </Sheet>
      )}
    </>
  );
}

function TriviaReveal({ room, me }: P) {
  const cat = room.catIndex, k = c(cat);
  const info = category(room.settings.cats[cat].id);
  const teams = activeTeams(room), alone = solo(room);
  const last = cat + 1 === room.settings.cats.length;
  if (!info) return null;
  return (
    <>
      <main className="body">
        <p className="kicker center">{info.name} results</p>
        <div className="row">
          {teams.map((t) => {
            const s = catScore(room, t, cat);
            return (
              <section key={t} className="team score" style={teamVars(t)}>
                <h3 style={{ marginBottom: 4 }}>{alone ? 'You' : TEAM[t].name}</h3>
                <b>+{s.total}</b>
                <p className="muted">{s.right} of {info.questions.length} right{s.speed ? `, +${s.speed} for speed` : ''}</p>
              </section>
            );
          })}
        </div>
        <div className="stack">
          {info.questions.map((item, i) => (
            <div key={i} className="card">
              <p style={{ fontWeight: 700 }}>{i + 1}. {item.q}</p>
              <p className="answer good" style={{ marginTop: 6 }}>{item.options[item.answer]}</p>
              <div className="meta" style={{ flexDirection: 'column', gap: 4 }}>
                {teams.map((t) => {
                  const pick = room.finals[k]?.[t]?.[q(i)], ok = pick === item.answer;
                  return (
                    <span key={t} className={ok ? 'good' : 'bad'}>
                      <Icon name={ok ? 'check' : 'x'} size={ok ? 16 : 13} />{alone ? 'You' : TEAM[t].name}{ok ? ' got it' : `: ${item.options[pick!] ?? 'no answer'}`}
                      {room.boosts[k]?.[t] === i && <><Icon name="bolt" size={15} color="#8A6600" />{ok ? 'doubled' : 'Supercharge wasted'}</>}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </main>
      <Foot><HostNext room={room} me={me} label={last ? 'See the final result' : 'Next category'} /></Foot>
    </>
  );
}

function Final({ room, me }: P) {
  const teams = activeTeams(room), alone = solo(room);
  const total = (t: TeamId) => round(teamTotal(room, t));
  const tie = !alone && teams.length === 2 && total('red') === total('blue');
  const win = [...teams].sort((a, b) => teamTotal(room, b) - teamTotal(room, a))[0];
  const best = [...room.order].sort((a, b) => guessScore(room, b).pct - guessScore(room, a).pct)[0];
  const read = (id: string) => {
    let right = 0, all = 0;
    room.settings.prompts.forEach((_, i) => {
      if (!room.answers[id]?.[q(i)]) return;
      for (const x of room.order) if (x !== id && room.guessesIn[q(i)]?.[x]) { all++; if (guessRight(room, i, id, room.guesses[q(i)]?.[x]?.[id])) right++; }
    });
    return all ? right / all : 1;
  };
  const mystery = [...room.order].sort((a, b) => read(a) - read(b))[0];
  return (
    <>
      <Confetti />
      <main className="body">
        <p className="kicker center">Final result</p>
        <h1 className="title center" style={{ fontSize: 42, color: alone || tie ? undefined : win === 'red' ? '#D81E33' : '#0A66D6' }}>
          {alone ? `${total(win)} out of 100` : tie ? "It's a tie!" : `${TEAM[win].name} team wins!`}
        </h1>
        {!alone && (
          <div className="card">
            <table>
              <thead><tr><th /><th>Red</th><th>Blue</th></tr></thead>
              <tbody>
                <tr><td>Guessing</td>{TEAMS.map((t) => <td key={t}>{round(teamRoundOne(room, t))}</td>)}</tr>
                {room.settings.cats.map((x, i) => <tr key={x.id}><td className="muted">{category(x.id)?.name}</td>{TEAMS.map((t) => <td key={t} className="muted">+{catScore(room, t, i).total}</td>)}</tr>)}
                <tr><td>Trivia out of 100</td>{TEAMS.map((t) => <td key={t}>{round(teamTrivia(room, t))}</td>)}</tr>
                <tr className="total"><td>Total</td>{TEAMS.map((t) => <td key={t}>{total(t)}</td>)}</tr>
              </tbody>
            </table>
          </div>
        )}
        {alone && <div className="card"><table><tbody>{room.settings.cats.map((x, i) => <tr key={x.id}><td>{category(x.id)?.name}</td><td>{catScore(room, win, i).right} of {x.key.length}</td></tr>)}</tbody></table></div>}
        {room.order.length > 2 && (
          <div className="row">
            <div className="card center"><p className="hint">Best guesser</p><div className="grid"><Avatar room={room} id={best} me={me} /></div></div>
            <div className="card center"><p className="hint">Hardest to read</p><div className="grid"><Avatar room={room} id={mystery} me={me} /></div></div>
          </div>
        )}
      </main>
      <Foot>
        {REPLAY && amHost({ room, me }) ? <Button onClick={() => dispatch({ type: 'AGAIN', by: me })}>Back to the lobby</Button> : <p className="hint">Happy New Year!</p>}
      </Foot>
    </>
  );
}
