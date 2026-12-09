/* Платные помощники из прототипа: сопроводительное письмо (25 монет) и глубокий разбор резюме (80).
   Монеты списываются до вызова и возвращаются, если нейросеть не ответила. Повтор с тем же ключом не списывает второй раз. */
import { AppError } from '../errors.js';
import { spend, refund } from '../economy/ledger.js';
import { getResumeText } from '../radars/resume.js';

const LETTER_SYSTEM = `Write a short cover letter (120-180 words) for this job, in the language of the job posting.
Use only facts from the candidate summary; never invent employers, numbers or degrees. No placeholders like [Name]. Plain text.`;
const REVIEW_SYSTEM = `Ты карьерный консультант. Разбери резюме для поиска работы за рубежом. По-русски, коротко.
Верни JSON: {"score":0-100,"strong":["..."],"fix":["конкретная правка"],"missing_for_roles":["навык или опыт, которого не хватает для целевых должностей"],"headline":"строка-заголовок резюме на английском"}`;

async function candidate(db, cfg, userId, radar) {
  /* В зарубежную модель с российского сервера уходит не текст резюме, а выжимка: должность, уровень, навыки */
  if (cfg.ai.sendResume) {
    const text = await getResumeText(db, cfg, userId, radar.id);
    if (text) return text.slice(0, 12000);
  }
  const r = radar.resume_id ? (await db.query('SELECT skills, years, level FROM resumes WHERE id=$1', [radar.resume_id])).rows[0] : null;
  return `Target roles: ${radar.roles.join(', ')}. Level: ${r?.level || radar.level || '—'}. Years: ${r?.years ?? '—'}. Skills: ${(r?.skills || []).join(', ') || '—'}.`;
}

async function paid(db, userId, price, kind, key, fn) {
  await db.tx(t => spend(t, { userId, price, kind, key }));
  try { return await fn(); }
  catch (e) {
    await db.tx(t => refund(t, userId, key, 'ai_error'));
    throw new AppError(503, 'ai_failed', 'Нейросеть не ответила, монеты вернули. Попробуй через пару минут');
  }
}

export async function coverLetter(db, cfg, ai, userId, matchId, idemKey) {
  if (!ai?.available) throw new AppError(503, 'ai_off', 'Нейросеть пока не подключена');
  const m = (await db.query(`SELECT m.id, j.title, j.company, j.description, r.* FROM radar_matches m JOIN jobs j ON j.id=m.job_id JOIN radars r ON r.id=m.radar_id WHERE m.id=$1 AND r.user_id=$2`, [matchId, userId])).rows[0];
  if (!m) throw new AppError(404, 'not_found', 'Вакансия не найдена');
  const cand = await candidate(db, cfg, userId, m);
  return paid(db, userId, cfg.prices.coverLetter, 'letter', `letter:${matchId}:${idemKey}`, async () => {
    const { data } = await ai.raw.completeJson({ system: LETTER_SYSTEM + '\nReturn JSON: {"letter":""}', user: `Job: ${m.title} at ${m.company}\n${String(m.description).slice(0, 4000)}\n\nCandidate:\n${cand}`, maxTokens: 1500 });
    return { letter: String(data.letter || '').slice(0, 4000) };
  });
}

export async function resumeReview(db, cfg, ai, userId, radar, idemKey) {
  if (!ai?.available) throw new AppError(503, 'ai_off', 'Нейросеть пока не подключена');
  if (!radar.resume_id) throw new AppError(422, 'no_resume', 'Сначала загрузи резюме этого радара', { action: 'upload_resume' });
  const cand = await candidate(db, cfg, userId, radar);
  return paid(db, userId, cfg.prices.deepReview, 'review', `review:${radar.id}:${idemKey}`, async () => {
    const { data } = await ai.raw.completeJson({ system: REVIEW_SYSTEM, user: `Целевые должности: ${radar.roles.join(', ')}. Страны: ${radar.countries.join(', ')}.\n\n${cand}`, maxTokens: 2500 });
    return data;
  });
}
