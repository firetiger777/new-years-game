# New Year's Game

A party game for 1 to 12 players, one phone each.

1. **Who wrote what?** Everyone answers questions about their 2026, then matches answers to players.
2. **Trivia.** Two random teams with random captains answer multiple choice questions, one category at a time.

Correct answers are worth 10 points, the Supercharged one is worth 20, and the first team to submit a category gets 5. Each round is scored out of 100 and counts equally.

## Editing
- Round 1 questions: `src/content/prompts.ts` (a game uses the first eight)
- Trivia (samples for now, not the real set): packed in `src/content/trivia.pack.ts` by `node tools/pack-trivia.mjs <folder>`
- Rules and scoring: `src/game.ts`

## Running
`npm install`, then `npm run dev`. `npm test` checks the rules. `node test/e2e.mjs four <url> <screenshot folder>` plays a full game in Chrome (also `twelve` and `solo`).

Pushing to `main` tests, builds and publishes the site.
