/* Приведение вакансии из любого источника к одному виду: страна, формат, зарплата в евро в месяц,
   уровень, язык, отпечаток для дублей. Без ИИ. */
import { createHash } from 'node:crypto';
import { countriesIn, remoteRegionsIn, isIso2 } from './geo.js';
import { ure } from '../util/re.js';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", mdash: '—', ndash: '–', hellip: '…', laquo: '«', raquo: '»', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', euro: '€', pound: '£' };
export function decodeEntities(s) {
  return String(s ?? '').replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e) => {
    if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
    return ENT[e.toLowerCase()] ?? m;
  });
}
/* Greenhouse отдаёт HTML, закодированный сущностями: сначала раскодируем, потом режем теги */
export function htmlToText(html) {
  let s = decodeEntities(html);
  if (/&lt;\w/.test(String(html)) || /<\w/.test(s)) {
    s = s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<\s*(br|\/p|\/div|\/li|\/h\d|li)\b[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' ');
    s = decodeEntities(s);
  }
  return s.replace(/[ \t ]+/g, ' ').replace(/\s*\n\s*/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export const fold = s => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ё/g, 'е');
export const normText = s => fold(s).replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim();

/* Уровень по названию: английский, немецкий, французский, испанский, русский */
const LEVELS = [
  ['intern', ure(/\b(intern|internship|trainee|praktikant\w*|werkstudent\w*|stagiaire|stage|becari[oa]|стаж[её]р\w*|практикант\w*)\b/i)],
  ['head', ure(/\b(head of|director|vp|vice president|chief|cto|cpo|cdo|ceo|leiter\w*|directeur|directrice|director[a]?|руководител\w*|директор\w*|начальник\w*)\b/i)],
  ['lead', ure(/\b(lead|principal|staff|team ?lead|tech ?lead|teamleiter\w*|responsable|лид|ведущ\w*|тимлид\w*|главн\w*)\b/i)],
  ['senior', ure(/\b(senior|sr\.?|snr|experienced|erfahren\w*|confirm[ée]e?|старш\w*|сеньор\w*)\b/i)],
  ['junior', ure(/\b(junior|jr\.?|entry[- ]level|graduate|young professional|débutant\w*|младш\w*|джун\w*|начинающ\w*)\b/i)],
  ['middle', ure(/\b(middle|mid[- ]level|intermediate|medior|мидл\w*)\b/i)],
];
export function seniorityOf(title, text = '') {
  for (const [lv, re] of LEVELS) if (re.test(title)) return lv;
  const m = ure(/(\d+)\+?\s*(years|yrs|jahre|ans|años|лет|года)\b/i).exec(text);
  if (m) { const y = +m[1]; return y >= 7 ? 'senior' : y >= 3 ? 'middle' : 'junior'; }
  return null;
}
export const LEVEL_RANK = { intern: 0, junior: 1, middle: 2, senior: 3, lead: 4, head: 5 };
/* Уровень из прототипа (Junior, Middle, Senior, Lead, Head) → наш ключ */
export const levelKey = s => { const v = fold(s); return Object.keys(LEVEL_RANK).find(k => v.startsWith(k)) || (v.startsWith('стаж') ? 'intern' : null); };

/* Формат работы */
const REMOTE_RE = ure(/\b(remote|fully remote|remote[- ]first|work from home|wfh|telecommut\w*|homeoffice|home office|mobiles arbeiten|t[ée]l[ée]travail|teletrabajo|en remoto|remoto|distanc\w*)\b|удал[её]нн?\w*|из дома/i);
const HYBRID_RE = ure(/\b(hybrid|hybride|híbrido|ibrido)\b|гибрид\w*/i);
const RELOC_RE = ure(/\b(relocation|relocate|visa sponsorship|sponsor(ship)? (a |your )?visa|umzugs\w*|relocalisation|reubicaci[oó]n)\b|релокац\w*|переезд\w*|визов\w* поддержк\w*/i);
export function remoteOf({ remote, location = '', title = '', text = '' }) {
  if (remote === 'hybrid') return 'hybrid';
  if (remote === true) return 'yes';
  const head = `${title} ${location}`;
  if (HYBRID_RE.test(head)) return 'hybrid';
  if (REMOTE_RE.test(head)) return 'yes';
  if (remote === false) return 'no';
  const body = String(text).slice(0, 1500);
  if (HYBRID_RE.test(body)) return 'hybrid';
  if (ure(/\b(100% remote|fully remote|remote position|this (role|position) is remote)\b|полностью удал[её]нн/i).test(body)) return 'yes';
  return 'no';
}
export const relocationOf = text => RELOC_RE.test(String(text).slice(0, 6000));

/* Зарплата → евро в месяц. Период: hour, day, week, month, year. */
const PER_MONTH = { hour: 165, day: 21, week: 4.33, month: 1, year: 1 / 12 };
const CUR = { '€': 'EUR', eur: 'EUR', euro: 'EUR', '$': 'USD', usd: 'USD', '£': 'GBP', gbp: 'GBP', '₽': 'RUB', rub: 'RUB', руб: 'RUB', 'р.': 'RUB', sek: 'SEK', kr: 'SEK', nok: 'NOK', dkk: 'DKK', chf: 'CHF', pln: 'PLN', zł: 'PLN', czk: 'CZK', cad: 'CAD', aud: 'AUD', '₸': 'KZT', kzt: 'KZT', gel: 'GEL', '₾': 'GEL', amd: 'AMD', try: 'TRY', '₺': 'TRY', aed: 'AED', ils: 'ILS', '₪': 'ILS', inr: 'INR', '₹': 'INR' };
export const currencyOf = s => { const k = fold(s).trim(); return CUR[k] || (k.length === 3 ? k.toUpperCase() : null); };
const PERIODS = [
  ['year', ure(/\b(year|years|yearly|annual\w*|annum|p\.?a|yr|jahr\w*|jährlich|an|ans|annuel\w*|año|anual|год\w*|в год)\b/i)],
  ['month', ure(/\b(month\w*|monat\w*|monatlich|mois|mensuel\w*|mes|mensual|мес\w*)\b/i)],
  ['week', ure(/\b(week\w*|woche\w*|semaine|semana|недел\w*)\b/i)],
  ['day', ure(/\b(day|daily|tag|täglich|jour|día|dia|день|сутки|смена)\b/i)],
  ['hour', ure(/\b(hour\w*|hr|stunde\w*|std|heure|hora|час\w*)\b/i)],
];
export function periodOf(s) {
  const v = String(s ?? '');
  for (const [p, re] of PERIODS) if (re.test(v)) return p;
  return null;
}
export function toEurMonth(amount, currency, period, fx) {
  const a = Number(amount);
  if (!Number.isFinite(a) || a <= 0 || !currency) return null;
  const rate = fx[currency];
  if (!rate) return null;
  let p = period;
  if (!p) p = a < 200 ? 'hour' : a >= 15000 && currency !== 'RUB' && currency !== 'KZT' && currency !== 'AMD' && currency !== 'INR' ? 'year' : a >= 400000 ? 'year' : 'month';
  return Math.round(a * rate * PER_MONTH[p]);
}
/* «$120k–150k a year», «от 150 000 до 200 000 ₽», «45 000 € brutto/Jahr» */
export function parseSalaryText(text, fx) {
  if (!text) return null;
  const t = String(text).replace(/ | /g, ' ');
  const curM = t.match(ure(/[€$£₽₸₾₺₪₹]|\b(eur|usd|gbp|rub|руб|sek|nok|dkk|chf|pln|zł|czk|cad|aud|kzt|gel|amd|try|aed|ils|inr)\b/i));
  const cur = curM ? currencyOf(curM[0]) : null;
  const nums = [...t.matchAll(/(\d{1,3}(?:[ ,.]\d{3})+|\d+(?:[.,]\d+)?)\s*(k|тыс\.?|т\.р\.?)?/gi)]
    .map(m => { let n = parseFloat(m[1].replace(/[ ,](?=\d{3}\b)/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')); if (m[2]) n *= 1000; return n; })
    .filter(n => n >= 5);
  if (!cur || !nums.length) return null;
  const period = periodOf(t);
  const min = toEurMonth(Math.min(...nums.slice(0, 2)), cur, period, fx), max = toEurMonth(Math.max(...nums.slice(0, 2)), cur, period, fx);
  return min ? { min, max: max || min } : null;
}

/* Язык описания: кириллица → ru, иначе по частым словам */
const LANG_WORDS = { de: /\b(und|wir|sie|für|mit|der|die|das|ist)\b/gi, fr: /\b(et|nous|vous|pour|avec|les|des|est)\b/gi, es: /\b(y|nosotros|para|con|los|las|es|una)\b/gi, sv: /\b(och|vi|för|med|att|är|som)\b/gi, nb: /\b(og|vi|for|med|å|er|som|du)\b/gi, pl: /\b(i|oraz|dla|jest|się|nas|z)\b/gi, en: /\b(and|we|you|for|with|the|is|are)\b/gi };
export function langOf(text) {
  const s = String(text).slice(0, 3000);
  const cyr = (s.match(/[а-яё]/gi) || []).length, lat = (s.match(/[a-z]/gi) || []).length;
  if (cyr > lat) return 'ru';
  let best = 'en', bn = 0;
  for (const [l, re] of Object.entries(LANG_WORDS)) { const n = (s.match(re) || []).length; if (n > bn) { bn = n; best = l; } }
  return best;
}

const COMPANY_TAIL = ure(/\b(inc|llc|ltd|limited|gmbh|ag|sa|sas|sarl|bv|b\.v|nv|oy|ab|as|aps|plc|corp|corporation|co|company|ооо|оао|зао|пао|ао|ип)\b\.?/gi);
export const normCompany = s => normText(String(s ?? '').replace(COMPANY_TAIL, ' ')).replace(/\s+/g, ' ').trim();
const TITLE_NOISE = /\b(m\/w\/d|w\/m\/d|m\/f\/d|f\/m\/x|h\/f|m\/w|all genders|remote|hybrid|full[- ]time|part[- ]time|vollzeit|teilzeit)\b|\([^)]*\)/gi;
export const normTitle = s => normText(String(s ?? '').replace(TITLE_NOISE, ' ')).replace(/\s+/g, ' ').trim();

/* Отпечаток для дублей: компания + название + страны. Одна вакансия на трёх площадках даёт один отпечаток. */
export function fingerprint({ companyNorm, titleNorm, countries, remote }) {
  const c = [...(countries || [])].sort().join(',') || (remote === 'yes' ? 'remote' : '');
  return createHash('sha1').update(`${companyNorm}|${titleNorm}|${c}`).digest('hex').slice(0, 20);
}

export function dateOf(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return new Date(v < 1e12 ? v * 1000 : v);
  const d = new Date(v);
  return isNaN(d) ? null : d;
}

/* Сырая вакансия адаптера → строка каталога */
export function normalizeJob(raw, { fx, now = new Date() } = {}) {
  const title = decodeEntities(raw.title || '').replace(/\s+/g, ' ').trim();
  if (!title || !raw.url || !/^https?:\/\//.test(raw.url)) return null;
  const description = htmlToText(raw.description || '').slice(0, 20000);
  const location = [raw.location, ...(raw.locations || [])].filter(Boolean).join('; ');
  let countries = (raw.countries || []).map(c => String(c).toUpperCase()).filter(isIso2);
  if (!countries.length) countries = countriesIn(location);
  const remote = remoteOf({ remote: raw.remote, location, title, text: description });
  let remoteRegions = remote !== 'no' ? remoteRegionsIn(`${location} ${raw.remoteScope || ''}`) : [];
  if (remote === 'yes' && !remoteRegions.length && countries.length && /remote\s*[-–(,:]?\s*\(?(us|usa|united states|uk|germany|canada|europe)/i.test(location)) remoteRegions = countries.slice();
  let sMin = null, sMax = null;
  if (raw.salary && (raw.salary.min || raw.salary.max)) {
    const cur = raw.salary.currency ? currencyOf(raw.salary.currency) : null;
    const per = raw.salary.period ? periodOf(raw.salary.period) || raw.salary.period : null;
    sMin = toEurMonth(raw.salary.min || raw.salary.max, cur, per, fx);
    sMax = toEurMonth(raw.salary.max || raw.salary.min, cur, per, fx);
  }
  if (!sMin && raw.salaryText) { const p = parseSalaryText(raw.salaryText, fx); if (p) { sMin = p.min; sMax = p.max; } }
  /* Явно неправдоподобные суммы не показываем: ошибка разбора хуже, чем «не указана» */
  if (sMin && (sMin < 150 || sMin > 60000)) sMin = sMax = null;
  const companyNorm = normCompany(raw.company), titleNorm = normTitle(title);
  const posted = dateOf(raw.postedAt) || now;
  return {
    source: raw.source, source_id: String(raw.sourceId), source_rank: raw.sourceRank ?? 5,
    url: raw.url, company: decodeEntities(raw.company || '').trim(), company_norm: companyNorm,
    title, title_norm: titleNorm, description,
    countries, cities: raw.cities || [], remote, remote_regions: remoteRegions,
    relocation: raw.relocation ?? relocationOf(`${title}\n${description}`),
    salary_min_eur: sMin, salary_max_eur: sMax, salary_text: raw.salaryText || null,
    seniority: raw.seniority || seniorityOf(title, description),
    lang: raw.lang || langOf(`${title}\n${description}`),
    tags: (raw.tags || []).map(t => String(t).slice(0, 40)).slice(0, 20),
    posted_at: posted > now ? now : posted,
    fingerprint: fingerprint({ companyNorm, titleNorm, countries, remote }),
    occupation_hint: raw.occupationHint || null,
  };
}
