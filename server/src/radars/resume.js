/* Резюме радара. Файл приложение разбирает само (PDF, .docx, вставка текстом) и присылает текст.
   Сервер вырезает контакты, достаёт навыки, уровень и стаж, считает смысловой вектор и хранит текст зашифрованным. */
import { bad } from '../errors.js';
import { seal, open, stripContacts } from '../util/crypto.js';
import { skillsIn, yearsIn } from '../match/text.js';
import { seniorityOf } from '../catalog/normalize.js';
import { getRadar } from './service.js';
import { checkAchievements } from '../economy/rewards.js';

export async function setResume(db, cfg, deps, userId, radarId, text) {
  const radar = await getRadar(db, userId, radarId);
  const clean = stripContacts(String(text || '')).replace(/\s+\n/g, '\n').trim();
  if (clean.length < 80) throw bad('resume_short', 'Резюме слишком короткое: вставь текст целиком (от 80 символов)');
  const body = clean.slice(0, cfg.limits.resumeMaxChars);
  const skills = skillsIn(body);
  const years = yearsIn(body);
  const level = radar.level || seniorityOf(body.split('\n').slice(0, 5).join(' '), body);
  const [vec] = await deps.embedder.embed([body.slice(0, 4000)], 'query').catch(() => [null]);
  return db.tx(async t => {
    const r = (await t.query('INSERT INTO resumes(user_id, text_enc, skills, level, years, embedding) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
      [userId, seal(body, cfg.resumeKey), skills, level, years, vec])).rows[0];
    await t.query('UPDATE radars SET resume_id=$2, level=COALESCE(level, $3), updated_at=now() WHERE id=$1', [radar.id, r.id, level]);
    /* старое резюме этого радара, которое больше нигде не используется, стираем сразу */
    if (radar.resume_id) await t.query('DELETE FROM resumes WHERE id=$1 AND NOT EXISTS (SELECT 1 FROM radars WHERE resume_id=$1)', [radar.resume_id]);
    const ach = await checkAchievements(t, userId);
    return { resumeId: r.id, skills, years, level, chars: body.length, contactsRemoved: clean !== String(text || '').trim(), achievements: ach };
  });
}

export async function getResumeText(db, cfg, userId, radarId) {
  const r = (await db.query('SELECT s.text_enc FROM radars r JOIN resumes s ON s.id=r.resume_id WHERE r.id=$1 AND r.user_id=$2', [radarId, userId])).rows[0];
  return r ? open(r.text_enc, cfg.resumeKey) : null;
}

/* «Удалить мои данные»: резюме стираются сразу, остальное — по документам (legal-data) */
export async function deleteResumes(db, userId) {
  await db.query('UPDATE radars SET resume_id=NULL WHERE user_id=$1', [userId]);
  const r = await db.query('DELETE FROM resumes WHERE user_id=$1 RETURNING id', [userId]);
  return { deleted: r.rows.length };
}
