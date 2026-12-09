/* Запись в общий каталог: приведение, профессия, щит, смысл, дубли. Одна функция на все источники. */
import { normalizeJob, fold } from './normalize.js';
import { classify, defaultIndex } from '../occupations/classify.js';
import { scamCheck } from './scam.js';

const tsText = j => { const t = fold(j.title); return `${t} ${t} ${fold(j.company)} ${fold(j.description).slice(0, 3000)}`; };

/* raws — сырые вакансии одного источника. Возвращает {added, updated, skipped, ids}. */
export async function upsertJobs(db, cfg, embedder, raws, { now = new Date() } = {}) {
  const res = { added: 0, updated: 0, skipped: 0, ids: [] };
  const maxAge = cfg.limits.jobMaxAgeDays * 864e5;
  const norm = [];
  for (const raw of raws) {
    const j = normalizeJob(raw, { fx: cfg.fx, now });
    if (!j) { res.skipped++; continue; }
    /* старые не берём: дата на странице ≤ 14 дней, как в промпте прототипа */
    if (now - j.posted_at > maxAge) { res.skipped++; continue; }
    norm.push(j);
  }
  if (!norm.length) return res;
  const vecs = await embedder.embed(norm.map(j => `${j.title}\n${j.description.slice(0, 1500)}`), 'passage').catch(() => norm.map(() => null));
  const idx = defaultIndex();
  for (let i = 0; i < norm.length; i++) {
    const j = norm[i];
    const occ = j.occupation_hint && idx.byKey.has(j.occupation_hint) ? { key: j.occupation_hint } : classify(j.title, idx);
    const median = occ ? await medianSalary(db, occ.key, j.countries) : null;
    const scam = scamCheck(j, { medianSalaryEur: median });
    const r = await db.query(`
      INSERT INTO jobs (source, source_id, source_rank, url, company, company_norm, title, title_norm, description, countries, cities,
        remote, remote_regions, relocation, salary_min_eur, salary_max_eur, salary_text, seniority, occupation_key, lang, tags,
        posted_at, scam_score, scam_flags, fingerprint, embedding, tsv)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26, to_tsvector('simple', $27))
      ON CONFLICT (source, source_id) DO UPDATE SET
        url=EXCLUDED.url, company=EXCLUDED.company, company_norm=EXCLUDED.company_norm, title=EXCLUDED.title, title_norm=EXCLUDED.title_norm,
        description=EXCLUDED.description, countries=EXCLUDED.countries, cities=EXCLUDED.cities, remote=EXCLUDED.remote,
        remote_regions=EXCLUDED.remote_regions, relocation=EXCLUDED.relocation, salary_min_eur=EXCLUDED.salary_min_eur,
        salary_max_eur=EXCLUDED.salary_max_eur, salary_text=EXCLUDED.salary_text, seniority=EXCLUDED.seniority,
        occupation_key=EXCLUDED.occupation_key, lang=EXCLUDED.lang, tags=EXCLUDED.tags,
        posted_at=LEAST(jobs.posted_at, EXCLUDED.posted_at), scam_score=EXCLUDED.scam_score, scam_flags=EXCLUDED.scam_flags,
        fingerprint=EXCLUDED.fingerprint, embedding=COALESCE(EXCLUDED.embedding, jobs.embedding), tsv=EXCLUDED.tsv,
        seen_at=now(), closed_at=NULL, rev=nextval('jobs_rev'), updated_at=now()
      RETURNING id, (xmax = 0) AS inserted`,
    [j.source, j.source_id, j.source_rank, j.url, j.company, j.company_norm, j.title, j.title_norm, j.description, j.countries, j.cities,
      j.remote, j.remote_regions, j.relocation, j.salary_min_eur, j.salary_max_eur, j.salary_text, j.seniority, occ?.key || null, j.lang, j.tags,
      j.posted_at, scam.score, scam.flags, j.fingerprint, vecs[i], tsText(j)]);
    const { id, inserted } = r.rows[0];
    inserted ? res.added++ : res.updated++;
    res.ids.push(id);
    await dedupe(db, id, j);
  }
  return res;
}

/* Дубли: та же компания, то же название, те же страны. Главной остаётся вакансия с лучшего источника
   (доска компании лучше госслужбы, госслужба лучше перепечатки), у остальных dup_of. */
async function dedupe(db, id, j) {
  if (!j.company_norm) return;
  const r = await db.query(`SELECT id, source_rank FROM jobs WHERE fingerprint=$1 AND closed_at IS NULL ORDER BY source_rank, id`, [j.fingerprint]);
  if (r.rows.length < 2) { await db.query('UPDATE jobs SET dup_of=NULL WHERE id=$1 AND dup_of IS NOT NULL', [id]); return; }
  const main = r.rows[0].id;
  await db.query(`UPDATE jobs SET dup_of = CASE WHEN id=$1 THEN NULL ELSE $1 END, rev=nextval('jobs_rev')
    WHERE fingerprint=$2 AND closed_at IS NULL AND dup_of IS DISTINCT FROM (CASE WHEN id=$1 THEN NULL ELSE $1 END)`, [main, j.fingerprint]);
}

/* Медиана зарплат по профессии и стране: для правила «втрое выше рынка». Нужны хотя бы 8 вакансий с зарплатой. */
async function medianSalary(db, occ, countries) {
  if (!countries.length) return null;
  const r = await db.query(`SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY salary_min_eur) AS m, count(*)::int AS n
    FROM jobs WHERE occupation_key=$1 AND countries && $2 AND salary_min_eur IS NOT NULL AND posted_at > now() - interval '90 days'`, [occ, countries]);
  return r.rows[0].n >= 8 ? Number(r.rows[0].m) : null;
}

/* Источник больше не отдаёт вакансию — закрыта. Для доски компании: всё, что не пришло в последнем полном ответе. */
export async function closeMissing(db, source, prefix, seenIds) {
  const r = await db.query(`UPDATE jobs SET closed_at=now(), rev=nextval('jobs_rev'), updated_at=now()
    WHERE source=$1 AND source_id LIKE $2 AND closed_at IS NULL AND NOT (source_id = ANY($3)) RETURNING id`, [source, prefix + '%', seenIds.map(String)]);
  return r.rows.length;
}

/* Закрытые старше 30 дней удаляем совсем (так требуют NAV и здравый смысл), старше 14 дней — закрываем */
export async function sweep(db, cfg) {
  const a = await db.query(`UPDATE jobs SET closed_at=now(), rev=nextval('jobs_rev') WHERE closed_at IS NULL AND posted_at < now() - $1::interval RETURNING id`, [`${cfg.limits.jobMaxAgeDays + 16} days`]);
  const b = await db.query(`DELETE FROM jobs WHERE closed_at < now() - $1::interval AND NOT EXISTS (SELECT 1 FROM radar_matches m WHERE m.job_id=jobs.id AND (m.fav OR m.status <> 'new')) RETURNING id`, [`${cfg.collector.closedKeepDays} days`]);
  return { closed: a.rows.length, deleted: b.rows.length };
}
