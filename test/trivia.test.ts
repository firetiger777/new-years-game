import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES } from '../src/content/trivia.ts';

// Failure messages name positions only, so running the tests never spoils a question.
test('trivia has five categories of well-formed questions', () => {
  assert.equal(CATEGORIES.map((x) => x.id).join(), 'politics,culture,entertainment,science,money');
  const seen = new Set<string>();
  for (const cat of CATEGORIES) {
    // Ten in the real set, at least three in the samples.
    assert.ok(cat.questions.length >= 3 && cat.questions.length <= 10, `${cat.id}: number of questions`);
    const spots = [0, 0, 0, 0];
    cat.questions.forEach((x, i) => {
      const at = `${cat.id} ${i + 1}`;
      assert.ok(x.q.trim() && x.q.length <= 120, `${at}: question length`);
      assert.ok(!seen.has(x.q), `${at}: repeated question`);
      seen.add(x.q);
      assert.ok(x.options.length === 4 && new Set(x.options.map((o) => o.trim().toLowerCase())).size === 4, `${at}: four different options`);
      assert.ok(x.options.every((o) => o.trim() && o.length <= 50), `${at}: option length`);
      assert.ok(Number.isInteger(x.answer) && x.answer >= 0 && x.answer < 4, `${at}: answer in range`);
      spots[x.answer]++;
    });
    assert.ok(Math.max(...spots) <= 4, `${cat.id}: right answers are spread out`);
  }
});
