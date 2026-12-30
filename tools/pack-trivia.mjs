// Packs trivia JSON into src/content/trivia.pack.ts so answers aren't readable at a glance in the repo.
// Usage: node tools/pack-trivia.mjs <folder holding politics.final.json, culture.final.json, ...>
import fs from 'node:fs';
import path from 'node:path';

const NAMES = { politics: 'Politics', culture: 'Cultural Events', entertainment: 'Entertainment', science: 'Science', money: 'Money' };
const cats = Object.entries(NAMES).map(([id, name]) => {
  const list = JSON.parse(fs.readFileSync(path.join(process.argv[2], `${id}.final.json`), 'utf8'));
  return { id, name, questions: list.map(({ q, options, answer }) => ({ q, options, answer })) };
});
const packed = [...Buffer.from(JSON.stringify(cats), 'utf8').toString('base64')].reverse().join('');
fs.writeFileSync('src/content/trivia.pack.ts', `/** Spoilers! Made by tools/pack-trivia.mjs. */\nexport const PACK = '${packed}';\n`);
console.log(cats.map((c) => `${c.id}: ${c.questions.length}`).join(', '));
