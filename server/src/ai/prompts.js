/* Тексты для нейросети. Одни и те же для любого провайдера. Персональных данных в них нет:
   только должность, страна, навыки — так можно звать и зарубежную модель с российского сервера. */

export const TRANSLATE_SYSTEM = `You map a job title typed by a job seeker (any language, often Russian) to an occupation and to the titles employers use.
Return JSON only. Pick occupation_key strictly from the given list or null if nothing fits.
titles: for each language code needed, 2-5 short job titles employers in that language actually post (no seniority words). Always include "en".`;
export const translateUser = (role, occupations, langs) =>
  `Title: ${JSON.stringify(role)}\nLanguages: ${langs.join(', ')}\nOccupations: ${JSON.stringify(occupations)}`;
const TITLE_LANGS = ['en', 'de', 'fr', 'es', 'sv', 'nb', 'pl', 'ru'];
export const TRANSLATE_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['occupation_key', 'titles'],
  properties: {
    occupation_key: { type: ['string', 'null'] },
    titles: { type: 'object', additionalProperties: false, required: TITLE_LANGS, properties: Object.fromEntries(TITLE_LANGS.map(l => [l, { type: 'array', items: { type: 'string' } }])) },
  },
};

export const DEEP_SYSTEM = `You search the live web for CURRENT job openings for one occupation in one country.
Rules:
- Use 10-20 searches in the country's language, English and Russian; prefer local job sites and company career pages.
- Open each promising page. Read schema.org JobPosting markup first, then the text.
- Keep only postings dated within the last 14 days with a working link to the posting itself (not a search results page).
- Never invent anything. Skip a posting if you cannot see its title, employer and link.
- Skip scams: pay-to-work, "contact only in Telegram/WhatsApp", crypto/forex, deposits.
Answer with a JSON object only, no prose: {"jobs":[{"title":"","company":"","url":"","location":"","posted":"YYYY-MM-DD","salary":"","remote":"no|yes|hybrid","description":"2-3 sentences"}],"boards":["career page or ATS board URLs you saw"]}`;
export const deepUser = ({ titles, countryName, country, langs, exclude = [] }) =>
  `Occupation titles: ${titles.join(' | ')}\nCountry: ${countryName} (${country})\nLanguages to search in: ${langs.join(', ')}\nToday: ${new Date().toISOString().slice(0, 10)}\nUp to 15 postings.${exclude.length ? `\nAlready known, skip: ${exclude.slice(0, 40).join(' ; ')}` : ''}`;

export const EXTRACT_SYSTEM = `Extract one job posting from the page text. Return JSON only:
{"isJob":true|false,"title":"","company":"","location":"","posted":"YYYY-MM-DD or empty","salary":"","remote":"no|yes|hybrid","description":"2-3 sentences"}.
If the page is a list, an article, closed, or not a job posting, return {"isJob":false}.`;

export const EXPLAIN_SYSTEM = `Write for a job seeker, in Russian, very short.
"why": one line (max 90 chars) why this job fits: profession, strongest matching skills, format.
"missing": one line (max 70 chars) what the job asks that the seeker's skills lack, or empty.
No names, no flattery, no exclamation marks. JSON only: {"why":"","missing":""}`;
export const explainUser = ({ job, profile }) =>
  `Seeker: role ${profile.titles.slice(0, 3).join(', ')}; level ${profile.level || 'unknown'}; skills: ${profile.skills.slice(0, 25).join(', ') || 'unknown'}.\nJob: ${job.title} at ${job.company}; ${job.remote === 'yes' ? 'remote' : (job.countries || []).join(', ')}.\n${String(job.description || '').slice(0, 2500)}`;

/* JSON из ответа модели: целиком, из ```json-блока или первый {...} */
export function parseJson(text) {
  const s = String(text || '').trim();
  try { return JSON.parse(s); } catch { /* дальше */ }
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(s);
  if (fence) { try { return JSON.parse(fence[1]); } catch { /* дальше */ } }
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch { /* дальше */ } }
  throw new Error('Модель ответила не JSON');
}
