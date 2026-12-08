import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggestWeights } from '../src/match/tune.js';
import { DEFAULT_WEIGHTS } from '../src/match/score.js';

test('подстройка весов: часть, которая отличает «нравится» от «скрыто», растёт; сумма 100; границы держатся', () => {
  const rows = [];
  for (let i = 0; i < 200; i++) rows.push({ good: true, parts: { profession: 0.9, skills: 0.8, level: 0.6, geo: 0.8, fresh: 0.5, salary: 0.9, reactions: 0.5 } });
  for (let i = 0; i < 200; i++) rows.push({ good: false, parts: { profession: 0.9, skills: 0.8, level: 0.6, geo: 0.8, fresh: 0.5, salary: 0.2, reactions: 0.5 } });
  const s = suggestWeights(rows);
  assert.ok(s.changed);
  assert.ok(s.weights.salary > DEFAULT_WEIGHTS.salary);
  assert.ok(Math.abs(Object.values(s.weights).reduce((a, b) => a + b, 0) - 100) < 0.5);
  for (const k of Object.keys(DEFAULT_WEIGHTS)) assert.ok(s.weights[k] <= DEFAULT_WEIGHTS[k] * 1.5 + 1 && s.weights[k] >= DEFAULT_WEIGHTS[k] * 0.5 - 1);
  assert.equal(suggestWeights(rows.slice(0, 50)).changed, false, 'мало реакций — не трогаем');
});
