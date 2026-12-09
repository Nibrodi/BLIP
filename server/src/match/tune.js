/* Подстройка весов оценки по реакциям людей. Раз в неделю: для каждой части оценки сравниваем,
   насколько она выше у вакансий, которые открыли, сохранили или откликнулись, чем у скрытых.
   Вес части, которая лучше отличает «нравится» от «скрыто», немного растёт, и наоборот. Шаг маленький,
   границы жёсткие (половина и полтора стартового веса), сумма всегда 100. Результат пишется в settings.weights. */
import { DEFAULT_WEIGHTS } from './score.js';

export function suggestWeights(rows, cur = DEFAULT_WEIGHTS, { step = 0.15, minRows = 200 } = {}) {
  const liked = rows.filter(r => r.good), hidden = rows.filter(r => !r.good);
  if (liked.length < minRows / 2 || hidden.length < minRows / 2) return { weights: cur, changed: false, reason: 'мало реакций' };
  const avg = (arr, k) => arr.reduce((s, r) => s + (r.parts[k] ?? 0.5), 0) / arr.length;
  const lift = Object.fromEntries(Object.keys(DEFAULT_WEIGHTS).map(k => [k, avg(liked, k) - avg(hidden, k)]));
  const mean = Object.values(lift).reduce((a, b) => a + b, 0) / Object.keys(lift).length;
  const next = {};
  for (const k of Object.keys(DEFAULT_WEIGHTS)) {
    const w = cur[k] * (1 + step * Math.sign(lift[k] - mean) * Math.min(1, Math.abs(lift[k] - mean) * 4));
    next[k] = Math.min(DEFAULT_WEIGHTS[k] * 1.5, Math.max(DEFAULT_WEIGHTS[k] * 0.5, w));
  }
  const sum = Object.values(next).reduce((a, b) => a + b, 0);
  for (const k of Object.keys(next)) next[k] = Math.round((next[k] / sum) * 1000) / 10;
  return { weights: next, changed: true, lift };
}

export async function tuneWeights(db, { apply = false } = {}) {
  const r = await db.query(`SELECT m.parts, (m.fav OR m.status <> 'new' OR m.opened_at IS NOT NULL) AND m.hidden_reason IS NULL AS good
    FROM radar_matches m WHERE m.score IS NOT NULL AND m.found_at > now() - interval '30 days' AND (m.fav OR m.status <> 'new' OR m.opened_at IS NOT NULL OR m.hidden_reason IS NOT NULL)`);
  const cur = { ...DEFAULT_WEIGHTS, ...((await db.query("SELECT v FROM settings WHERE k='weights'")).rows[0]?.v || {}) };
  const s = suggestWeights(r.rows, cur);
  if (apply && s.changed) await db.query(`INSERT INTO settings(k, v) VALUES ('weights', $1) ON CONFLICT (k) DO UPDATE SET v=EXCLUDED.v, updated_at=now()`, [JSON.stringify(s.weights)]);
  return s;
}
