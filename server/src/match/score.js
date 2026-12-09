/* Оценка совпадения вакансии с радаром, 0–100. Веса из схемы «поиск по миру»:
   профессия 30, навыки 25, уровень 12, страна и формат 10, свежесть 10, зарплата 8, реакции 5.
   Веса можно подстроить (tune.js) и сохранить в settings.weights — без выкладки кода. */
import { LEVEL_RANK } from '../catalog/normalize.js';
import { remoteAllows } from '../catalog/geo.js';
import { skillsIn, stems, overlap } from './text.js';
import { cosine, hashEmbed } from './embed.js';

export const DEFAULT_WEIGHTS = { profession: 30, skills: 25, level: 12, geo: 10, fresh: 10, salary: 8, reactions: 5 };
export const ZONES = { high: 70, mid: 45 };
/* Зона → как называет приложение (лист «Вакансии», колонка «Совпадение») */
export const ZONE_RU = { high: 'Высокое', mid: 'Среднее', low: 'Низкое' };
export const zoneOf = s => s >= ZONES.high ? 'high' : s >= ZONES.mid ? 'mid' : 'low';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const DAY = 864e5;

/* Подходит ли формат и место работы радару — жёсткий фильтр до оценки.
   countries: выбранные страны (ISO2), WW — «удалёнка отовсюду»; home — страна, где живёт человек. */
export function passesHard(job, p) {
  const f = p.formats, any = !f.length;
  const chosen = p.countries.filter(c => c !== 'WW');
  const inCountry = job.countries.some(c => chosen.includes(c));
  if (job.remote === 'yes') {
    if (!any && !f.includes('remote')) return inCountry && (f.includes('office') || f.includes('hybrid'));
    if (inCountry) return true;
    if (job.remote_regions.length && chosen.some(c => remoteAllows(job.remote_regions, c))) return true;
    if (p.countries.includes('WW')) return remoteAllows(job.remote_regions, p.home) || !p.home;
    return false;
  }
  if (!inCountry) return false;
  if (job.remote === 'hybrid') return any || f.includes('hybrid') || f.includes('office');
  if (any || f.includes('office')) return true;
  /* только «релокация»: офис в другой стране */
  return f.includes('relocation') && !!p.home && !job.countries.includes(p.home);
}

export function components(job, p, now = Date.now()) {
  const c = {};
  const jobText = `${job.title}\n${job.description || ''}`;
  /* Профессия */
  const titleStems = new Set(stems(job.title));
  const wordSim = Math.max(0, ...p.titleStems.map(ts => overlap(ts, titleStems)));
  const jv = job._titleVec ??= hashEmbed(job.title, 128);
  const vecSim = Math.max(0, ...p.titleVecs.map(v => cosine(v, jv)));
  if (job.occupation_key && p.occupations.includes(job.occupation_key)) c.profession = 1;
  else if (job.occupation_key && p.related.includes(job.occupation_key)) c.profession = Math.max(0.6, wordSim * 0.85);
  else c.profession = clamp(Math.max(wordSim * 0.85, (vecSim - 0.35) / 0.55 * 0.8));
  if (p.focusStems.length) { const fs = new Set(stems(jobText.slice(0, 4000))); c.profession = clamp(c.profession * 0.85 + 0.15 * overlap(p.focusStems, fs)); }

  /* Навыки */
  const js = job._skills ??= skillsIn(jobText);
  if (!p.skills.length) { c.skills = 0.5; c.missing = []; }
  else {
    const have = new Set(p.skills);
    const hit = js.filter(s => have.has(s));
    const cov = js.length ? hit.length / Math.min(js.length, 8) : 0.5;
    const emb = p.resumeVec && job.embedding ? clamp((cosine(p.resumeVec, job.embedding) - 0.2) / 0.5) : null;
    c.skills = clamp(emb == null ? cov : 0.7 * clamp(cov) + 0.3 * emb);
    c.hit = hit.slice(0, 4);
    c.missing = js.filter(s => !have.has(s)).slice(0, 3);
  }

  /* Уровень */
  const jr = LEVEL_RANK[job.seniority], pr = LEVEL_RANK[p.level];
  if (jr == null || pr == null) c.level = 0.6;
  else { const d = jr - pr; c.level = d === 0 ? 1 : d === 1 ? 0.55 : d === -1 ? 0.45 : 0; }

  /* Страна и формат: выбранные страны первыми, в порядке выбора */
  const idx = Math.min(...job.countries.map(x => p.countries.indexOf(x)).filter(i => i >= 0), 99);
  if (idx < 99) c.geo = 1 - Math.min(idx, 5) * 0.04;
  else if (job.remote === 'yes') c.geo = job.remote_regions.length ? 0.85 : 0.7;
  else c.geo = 0.4;
  if (p.formats.includes('relocation') && job.relocation) c.geo = clamp(c.geo + 0.1);

  /* Свежесть: сегодняшняя 1, три дня 0,55, неделя 0,25 */
  const age = Math.max(0, (now - new Date(job.posted_at).getTime()) / DAY);
  c.fresh = Math.exp(-age / 5);

  /* Зарплата */
  const sal = job.salary_max_eur || job.salary_min_eur;
  if (!p.salaryMin) c.salary = sal ? 1 : 0.5;
  else if (!sal) c.salary = 0.4;
  else c.salary = sal >= p.salaryMin ? 1 : clamp(0.3 + 0.7 * (sal / p.salaryMin - 0.6) / 0.4, 0, 0.9);

  /* Реакции: похожа на понравившиеся — выше, на скрытые — ниже */
  if (job.embedding && (p.likedVec || p.hiddenVec)) {
    const l = p.likedVec ? cosine(p.likedVec, job.embedding) : 0, h = p.hiddenVec ? cosine(p.hiddenVec, job.embedding) : 0;
    c.reactions = clamp(0.5 + (l - h));
  } else c.reactions = 0.5;
  return c;
}

export function scoreJob(job, p, { weights = DEFAULT_WEIGHTS, now = Date.now() } = {}) {
  const c = components(job, p, now);
  let s = 0, w = 0;
  for (const k of Object.keys(DEFAULT_WEIGHTS)) { s += (weights[k] ?? 0) * c[k]; w += weights[k] ?? 0; }
  const score = Math.round((s / (w || 100)) * 100);
  return { score, zone: zoneOf(score), parts: c, why: whyText(job, c, p), missing: c.missing?.length ? 'Нет в резюме: ' + c.missing.join(', ') : '' };
}

/* «Почему подходит» без нейросети: из сильных сторон оценки. Нейросеть может переписать для лучших (explain.js). */
export function whyText(job, c, p) {
  const out = [];
  if (c.profession >= 0.95) out.push('твоя профессия');
  else if (c.profession >= 0.6) out.push('близкая профессия');
  if (c.hit?.length) out.push('навыки: ' + c.hit.join(', '));
  if (c.level === 1 && job.seniority) out.push('твой уровень');
  if (job.remote === 'yes') out.push(job.remote_regions.includes('WW') ? 'удалёнка откуда угодно' : 'удалёнка');
  else if (job.countries.some(x => p.countries.includes(x))) out.push('в выбранной стране');
  if (job.relocation && p.formats.includes('relocation')) out.push('помогают с переездом');
  if (c.fresh > 0.8) out.push('свежая');
  if ((job.salary_min_eur || job.salary_max_eur) && c.salary >= 1 && p.salaryMin) out.push('зарплата не ниже желаемой');
  const s = out.join(', ');
  return s ? s[0].toUpperCase() + s.slice(1) : '';
}
