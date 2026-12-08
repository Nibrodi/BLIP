/* Слова и навыки: токены с лёгкой обрезкой окончаний (ru, en, de), навыки из резюме, похожесть текстов. */
import { normText, fold } from '../catalog/normalize.js';
import { OCCUPATIONS } from '../../data/occupations.seed.js';
import { ure } from '../util/re.js';

const STOP = new Set('a an and or the of to in for on with at by from as is are be we you our your will this that it its into about who what all any can de der die das und mit für zu im von le la les des et pour avec en du un une y el los las para con del и в на с по для от до из о а не или что как это мы вы'.split(' '));
const SUFFIX = [
  ['ru', /(иями|ями|ами|ого|его|ому|ему|ыми|ими|ией|ия|ие|ий|ый|ой|ая|яя|ое|ее|ые|ие|ах|ях|ов|ев|ам|ям|ом|ем|ы|и|а|я|у|ю|е|о)$/],
  ['de', /(innen|ungen|ung|in|en|er|es|e|n|s)$/],
  ['en', /(ments|ment|ings|ing|ers|er|ed|es|s)$/],
];
export function stem(w) {
  if (w.length <= 4 || /\d/.test(w)) return w;
  const re = /[а-я]/.test(w) ? SUFFIX[0][1] : null;
  if (re) return w.replace(re, '') || w;
  for (const [, r] of SUFFIX.slice(1)) { const s = w.replace(r, ''); if (s.length >= 4 && s !== w) return s; }
  return w;
}
export const tokens = s => normText(s).split(' ').filter(w => w.length > 1 && !STOP.has(w));
export const stems = s => tokens(s).map(stem);

/* Словарь навыков: из профессий + общие. Ищем фразой, с границами слов. */
const EXTRA = ['excel', 'english', 'german', 'french', 'spanish', 'russian', 'communication', 'leadership', 'management', 'notion', 'miro', 'tilda', 'webflow', 'framer', 'sketch', 'adobe xd', 'photoshop', 'illustrator', 'blender', '3d', 'html', 'css', 'swift', 'kotlin', 'java', 'c++', 'php', 'ruby', 'rust', 'scala', 'r', 'matlab', 'aws', 'azure', 'gcp', 'linux', 'graphql', 'redis', 'mongodb', 'mysql', 'clickhouse', 'airflow', 'spark', 'dbt', 'looker', 'metabase', 'google analytics', 'mixpanel', 'hubspot', 'jira', 'confluence', 'scrum', 'kanban', 'okr', 'b2b', 'b2c', 'saas', 'fintech', 'e-commerce', 'mobile', 'web', 'accessibility', 'wcag', 'design thinking', 'cjm', 'customer journey', 'jobs to be done', 'jtbd', 'driving license', 'haccp'];
export const SKILLS = [...new Set([...OCCUPATIONS.flatMap(o => o.skills || []), ...EXTRA])];
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SKILL_RE = SKILLS.map(s => [s, new RegExp(`(^|[^\\p{L}\\p{N}+#])${esc(fold(s))}(?=$|[^\\p{L}\\p{N}+#])`, 'u')]);
/* одно и то же разными словами */
const ALIAS = { 'adobe photoshop': ['photoshop'], 'adobe illustrator': ['illustrator'], 'node.js': ['nodejs', 'node js'], 'postgresql': ['postgres'], 'user research': ['исследования пользователей', 'custdev', 'кастдев', 'интервью с пользователями'], 'design system': ['дизайн-система', 'дизайн система', 'design systems'], 'prototyping': ['прототипирование', 'прототипы'], 'a/b testing': ['a/b тесты', 'ab-тесты', 'a/b-тест', 'ab testing', 'a/b tests'], 'usability testing': ['юзабилити', 'usability tests'], 'figma': ['фигма'], 'excel': ['эксель'], '1c': ['1с'] };
const ALIAS_RE = Object.entries(ALIAS).flatMap(([k, arr]) => arr.map(a => [k, new RegExp(`(^|[^\\p{L}\\p{N}])${esc(fold(a))}(?=$|[^\\p{L}\\p{N}])`, 'u')]));

export function skillsIn(text) {
  const t = fold(text);
  const out = new Set();
  for (const [s, re] of SKILL_RE) if (re.test(t)) out.add(s);
  for (const [s, re] of ALIAS_RE) if (re.test(t)) out.add(s);
  if (out.has('adobe photoshop')) out.delete('photoshop');
  if (out.has('adobe illustrator')) out.delete('illustrator');
  return [...out];
}

/* Похожесть по словам: доля стемов запроса, найденных в документе (как BM25 без длинных хвостов) */
export function overlap(queryStems, docStemsSet) {
  if (!queryStems.length) return 0;
  let hit = 0;
  for (const s of new Set(queryStems)) if (docStemsSet.has(s)) hit++;
  return hit / new Set(queryStems).size;
}

/* Примерный стаж из резюме: «7 лет», «2016 — н.в.» */
export function yearsIn(text) {
  const t = String(text || '');
  const m = t.match(ure(/(\d{1,2})\+?\s*(years|yrs|лет|года|год)\b/i));
  if (m) return Math.min(40, +m[1]);
  const ys = [...t.matchAll(/\b(19[89]\d|20[0-3]\d)\b/g)].map(x => +x[1]);
  const present = /(н\.\s?в\.|по настоящее|present|по сей день|сейчас|current)/i.test(t);
  const all = present ? [...ys, new Date().getFullYear()] : ys;
  if (all.length >= 2) return Math.min(40, Math.max(...all) - Math.min(...all));
  return null;
}
