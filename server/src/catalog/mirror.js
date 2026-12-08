/* Мост между зонами. Сборщик за рубежом отдаёт изменения каталога по курсору rev,
   российский сервер раз в 10 минут забирает их к себе. Запрос подписан общим секретом (HMAC), людей в нём нет. */
import { createHmac, timingSafeEqual } from 'node:crypto';

export const sign = (secret, body) => createHmac('sha256', secret).update(body).digest('hex');
export function verify(secret, body, sig) {
  if (!secret || !sig) return false;
  const a = Buffer.from(sign(secret, body), 'hex'), b = Buffer.from(String(sig), 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

const COLS = 'id, rev, source, source_id, source_rank, url, company, company_norm, title, title_norm, description, countries, cities, remote, remote_regions, relocation, salary_min_eur, salary_max_eur, salary_text, seniority, occupation_key, lang, tags, posted_at, seen_at, closed_at, scam_score, scam_flags, fingerprint, dup_of, embedding';

/* Сторона сборщика */
export async function changesSince(db, since, limit = 2000) {
  const r = await db.query(`SELECT ${COLS} FROM jobs WHERE rev > $1 ORDER BY rev LIMIT $2`, [since, limit]);
  return { jobs: r.rows, next: r.rows.length ? r.rows[r.rows.length - 1].rev : since };
}

/* Сторона российского сервера. Возвращает число применённых изменений. */
export async function pull(db, cfg, fetchImpl = fetch) {
  const cur = Number((await db.query("SELECT v FROM settings WHERE k='mirror_rev'")).rows[0]?.v?.rev || 0);
  const body = JSON.stringify({ since: cur });
  const r = await fetchImpl(cfg.mirror.collectorUrl.replace(/\/$/, '') + '/internal/catalog/changes', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-blip-sig': sign(cfg.mirror.secret, body) }, body,
  });
  if (!r.ok) throw new Error(`mirror ${r.status}`);
  const { jobs, next } = await r.json();
  const cols = COLS.split(', ');
  /* dup_of ставим вторым проходом: главная вакансия может прийти в этой же пачке позже */
  for (const j of jobs) {
    await db.query(`INSERT INTO jobs (${COLS}, tsv) VALUES (${cols.map((_, i) => '$' + (i + 1)).join(',')}, to_tsvector('simple', $10 || ' ' || $10 || ' ' || lower(left($11, 3000))))
      ON CONFLICT (source, source_id) DO UPDATE SET ${cols.filter(c => !['id', 'source', 'source_id'].includes(c)).map(c => `${c}=EXCLUDED.${c}`).join(', ')}, tsv=EXCLUDED.tsv`,
    cols.map(c => c === 'dup_of' ? null : j[c]));
  }
  for (const j of jobs) if (j.dup_of) await db.query('UPDATE jobs SET dup_of=$2 WHERE id=$1 AND EXISTS (SELECT 1 FROM jobs WHERE id=$2)', [j.id, j.dup_of]);
  await db.query(`INSERT INTO settings(k, v) VALUES ('mirror_rev', $1) ON CONFLICT (k) DO UPDATE SET v=EXCLUDED.v, updated_at=now()`, [JSON.stringify({ rev: next })]);
  return jobs.length;
}
