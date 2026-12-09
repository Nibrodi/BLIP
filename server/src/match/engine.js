/* Подбор под радар: жёсткие фильтры → кандидаты из каталога → оценка → лучшие 20 в выдачу.
   Занимает доли секунды, нейросеть не нужна. */
import { scoreJob, passesHard, DEFAULT_WEIGHTS } from './score.js';
import { stems } from './text.js';
import { hashEmbed } from './embed.js';
import { coreTitle } from '../occupations/classify.js';
import { fold } from '../catalog/normalize.js';

export async function loadWeights(db) {
  const r = await db.query("SELECT v FROM settings WHERE k='weights'");
  return { ...DEFAULT_WEIGHTS, ...(r.rows[0]?.v || {}) };
}

function centroid(vecs) {
  const vs = vecs.filter(Boolean);
  if (!vs.length) return null;
  const out = new Array(vs[0].length).fill(0);
  for (const v of vs) for (let i = 0; i < v.length; i++) out[i] += v[i] / vs.length;
  return out;
}

/* Всё, что нужно оценщику о радаре, одним объектом */
export async function radarProfile(db, radar) {
  const u = (await db.query('SELECT home_country FROM users WHERE id=$1', [radar.user_id])).rows[0] || {};
  const occ = radar.occupations.length
    ? (await db.query('SELECT key, related FROM occupations WHERE key = ANY($1)', [radar.occupations])).rows : [];
  const titles = [...new Set([...radar.roles, ...Object.values(radar.search_titles || {}).flat()])].filter(Boolean);
  let skills = [], resumeVec = null;
  if (radar.resume_id) {
    const r = (await db.query('SELECT skills, embedding FROM resumes WHERE id=$1', [radar.resume_id])).rows[0];
    if (r) { skills = r.skills || []; resumeVec = r.embedding; }
  }
  const react = (await db.query(`SELECT j.embedding, (m.fav OR m.status <> 'new') AS liked FROM radar_matches m JOIN jobs j ON j.id=m.job_id
    WHERE m.radar_id=$1 AND (m.fav OR m.status <> 'new' OR m.hidden_reason IS NOT NULL) ORDER BY m.id DESC LIMIT 60`, [radar.id])).rows;
  return {
    radarId: radar.id,
    occupations: radar.occupations,
    related: [...new Set(occ.flatMap(o => o.related || []))].filter(k => !radar.occupations.includes(k)),
    titles,
    titleStems: titles.map(t => stems(coreTitle(t))).filter(a => a.length),
    titleVecs: titles.map(t => hashEmbed(t, 128)),
    level: radar.level,
    countries: radar.countries,
    formats: radar.formats,
    home: u.home_country || null,
    salaryMin: radar.salary_min_eur,
    focusStems: stems(radar.focus || ''),
    skills, resumeVec,
    likedVec: centroid(react.filter(x => x.liked).map(x => x.embedding)),
    hiddenVec: centroid(react.filter(x => !x.liked).map(x => x.embedding)),
  };
}

/* Запрос для полнотекстового поиска: любое из названий, каждое слово с префиксом */
export function tsQuery(titles) {
  const parts = [];
  for (const t of titles) {
    const ws = stems(coreTitle(t)).map(w => fold(w).replace(/[^\p{L}\p{N}]/gu, '')).filter(w => w.length >= 3).slice(0, 4);
    if (ws.length) parts.push('(' + ws.map(w => w + ':*').join(' & ') + ')');
  }
  return parts.slice(0, 20).join(' | ');
}

export async function candidates(db, radar, p, { limit = 200, maxAgeDays = 14, excludeSeen = true } = {}) {
  const chosen = p.countries.filter(c => c !== 'WW');
  const q = tsQuery(p.titles);
  const params = [radar.id, p.occupations, chosen, q || null, `${maxAgeDays} days`, limit, p.related];
  const r = await db.query(`
    SELECT j.id, j.title, j.company, j.company_norm, j.url, j.description, j.countries, j.cities, j.remote, j.remote_regions, j.relocation,
           j.salary_min_eur, j.salary_max_eur, j.salary_text, j.seniority, j.occupation_key, j.lang, j.posted_at, j.embedding, j.scam_flags, j.source
      FROM jobs j
     WHERE j.closed_at IS NULL AND j.dup_of IS NULL AND j.scam_score < 0.6
       AND j.posted_at > now() - $5::interval
       ${excludeSeen ? 'AND NOT EXISTS (SELECT 1 FROM radar_matches m WHERE m.radar_id=$1 AND m.job_id=j.id)' : 'AND $1::uuid IS NOT NULL'}
       AND (j.occupation_key = ANY($2) OR j.occupation_key = ANY($7) OR ($4::text IS NOT NULL AND j.tsv @@ to_tsquery('simple', $4)))
       AND (j.countries && $3 OR j.remote = 'yes')
     ORDER BY (j.occupation_key = ANY($2)) DESC, j.posted_at DESC
     LIMIT $6`, params);
  return r.rows.filter(j => passesHard(j, p));
}

/* Выбор лучших: сначала сильные, не больше perCompany от одной компании, слабые — только если мало остальных */
export function pick(scored, { perRun = 20, perCompany = 2, minStrong = 5 } = {}) {
  scored.sort((a, b) => b.s.score - a.s.score || new Date(b.j.posted_at) - new Date(a.j.posted_at));
  const byCo = new Map(), out = [];
  for (const x of scored) {
    const k = x.j.company_norm || x.j.company;
    if ((byCo.get(k) || 0) >= perCompany) continue;
    byCo.set(k, (byCo.get(k) || 0) + 1);
    out.push(x);
    if (out.length >= perRun) break;
  }
  const strong = out.filter(x => x.s.zone !== 'low');
  return strong.length >= minStrong ? strong : out.slice(0, Math.max(strong.length, Math.min(out.length, minStrong)));
}

/* Один проход подбора. Пишет найденное в radar_matches и возвращает, что нашёл. */
export async function matchRadar(db, cfg, radar, { runId = null, now = Date.now() } = {}) {
  if (radar.personalized === false) return matchPlain(db, cfg, radar, { runId });
  const p = await radarProfile(db, radar);
  const weights = await loadWeights(db);
  const cands = await candidates(db, radar, p, { limit: cfg.limits.candidates, maxAgeDays: cfg.limits.jobMaxAgeDays });
  const scored = cands.map(j => ({ j, s: scoreJob(j, p, { weights, now }) }));
  const chosen = pick(scored, { perRun: cfg.limits.perRun, perCompany: cfg.limits.perCompany });
  const inserted = [];
  for (const { j, s } of chosen) {
    const r = await db.query(`INSERT INTO radar_matches(radar_id, job_id, run_id, score, zone, parts, why, missing)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (radar_id, job_id) DO NOTHING RETURNING id`,
    [radar.id, j.id, runId, s.score, s.zone, JSON.stringify(roundParts(s.parts)), s.why, s.missing]);
    if (r.rows[0]) inserted.push({ matchId: r.rows[0].id, jobId: j.id, score: s.score, zone: s.zone, title: j.title, company: j.company });
  }
  return { found: inserted.length, matches: inserted, candidates: cands.length };
}

/* Подбор под резюме выключен (149-ФЗ ст. 10.2-2): только введённые должности, без резюме, реакций и похожих профессий,
   без оценки; свежие сверху. Фильтры по стране и формату — это выбор человека, они остаются. */
async function matchPlain(db, cfg, radar, { runId }) {
  const p = await radarProfile(db, { ...radar, resume_id: null });
  p.related = []; p.skills = []; p.resumeVec = null; p.likedVec = null; p.hiddenVec = null; p.salaryMin = null;
  const cands = await candidates(db, radar, p, { limit: cfg.limits.candidates, maxAgeDays: cfg.limits.jobMaxAgeDays });
  const ownTitle = j => p.occupations.includes(j.occupation_key) || p.titleStems.some(ts => { const s = new Set(stems(j.title)); return ts.length && ts.every(x => s.has(x)); });
  const byCo = new Map(), chosen = [];
  for (const j of cands.filter(ownTitle).sort((a, b) => new Date(b.posted_at) - new Date(a.posted_at))) {
    const k = j.company_norm || j.company;
    if ((byCo.get(k) || 0) >= cfg.limits.perCompany) continue;
    byCo.set(k, (byCo.get(k) || 0) + 1);
    chosen.push(j);
    if (chosen.length >= cfg.limits.perRun) break;
  }
  const inserted = [];
  for (const j of chosen) {
    const r = await db.query(`INSERT INTO radar_matches(radar_id, job_id, run_id, score, zone, why) VALUES ($1,$2,$3,NULL,NULL,$4)
      ON CONFLICT (radar_id, job_id) DO NOTHING RETURNING id`, [radar.id, j.id, runId, 'По должности, без подбора под резюме']);
    if (r.rows[0]) inserted.push({ matchId: r.rows[0].id, jobId: j.id, score: null, zone: null, title: j.title, company: j.company });
  }
  return { found: inserted.length, matches: inserted, candidates: cands.length };
}

const roundParts = c => Object.fromEntries(Object.entries(c).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, Math.round(v * 100) / 100]));

/* Почему пусто и что предложить — чтобы человек не упёрся в «ничего нет» (docs/scenarios.md, тупик 4) */
export async function emptyHints(db, radar, p, cfg) {
  const hints = [];
  const age = `${cfg.limits.jobMaxAgeDays} days`;
  if (p.occupations.length) {
    const r = await db.query(`SELECT c AS country, count(*)::int AS n FROM jobs, unnest(countries) c
      WHERE occupation_key = ANY($1) AND closed_at IS NULL AND dup_of IS NULL AND posted_at > now() - $2::interval
      GROUP BY c ORDER BY n DESC LIMIT 5`, [p.occupations, age]);
    const other = r.rows.filter(x => !p.countries.includes(x.country));
    if (other.length) hints.push({ action: 'add_countries', countries: other.map(x => x.country), text: `Есть в других странах: ${other.map(x => `${x.country} ${x.n}`).join(', ')}` });
    const rem = await db.query(`SELECT count(*)::int AS n FROM jobs WHERE occupation_key = ANY($1) AND remote='yes' AND closed_at IS NULL AND dup_of IS NULL AND posted_at > now() - $2::interval`, [p.occupations, age]);
    if (rem.rows[0].n && !(p.formats.includes('remote') || !p.formats.length)) hints.push({ action: 'add_remote', text: `Удалённых вакансий: ${rem.rows[0].n}. Добавить формат «Удалёнка»?` });
  }
  if (p.related.length) hints.push({ action: 'add_related', occupations: p.related.slice(0, 3), text: 'Можно добавить похожие профессии' });
  if (p.formats.length && !p.formats.includes('relocation')) hints.push({ action: 'add_relocation', text: 'Добавить «Релокация»: офисы в других странах с переездом' });
  hints.push({ action: 'deep', text: 'Глубокий поиск: нейросеть поищет на местных сайтах' });
  hints.push({ action: 'wait', text: 'Радар продолжит искать сам и пришлёт сообщение, когда появятся вакансии' });
  return hints;
}
