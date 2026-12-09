/* Проверка полей радара и перевод значений прототипа («Удалёнка», «Германия») в серверные (remote, DE). */
import { bad } from '../errors.js';
import { isIso2 } from '../catalog/geo.js';
import { levelKey } from '../catalog/normalize.js';

export const FORMATS = { 'Удалёнка': 'remote', 'Релокация': 'relocation', 'Гибрид': 'hybrid', 'Офис': 'office' };
export const FORMAT_KEYS = ['remote', 'relocation', 'hybrid', 'office'];
/* Страны прототипа (src/js/state.js, COUNTRIES) */
export const PROTO_COUNTRIES = { 'Удалёнка отовсюду': 'WW', 'Кипр': 'CY', 'Грузия': 'GE', 'Армения': 'AM', 'Сербия': 'RS', 'Черногория': 'ME', 'Турция': 'TR', 'Казахстан': 'KZ', 'Узбекистан': 'UZ', 'ОАЭ': 'AE', 'Таиланд': 'TH', 'Малайзия': 'MY', 'Вьетнам': 'VN', 'Индонезия': 'ID', 'Польша': 'PL', 'Германия': 'DE', 'Нидерланды': 'NL', 'Испания': 'ES', 'Португалия': 'PT', 'Великобритания': 'GB', 'США': 'US', 'Канада': 'CA', 'Россия': 'RU' };

const uniq = a => [...new Set(a)];
const str = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);

export function cleanPatch(patch, { limits }) {
  const out = {};
  if ('roles' in patch) {
    if (!Array.isArray(patch.roles)) throw bad('bad_roles', 'Должности — это список');
    const roles = uniq(patch.roles.map(r => str(r, 60)).filter(Boolean)).slice(0, 5);
    out.roles = roles;
  }
  if ('countries' in patch) {
    if (!Array.isArray(patch.countries)) throw bad('bad_countries', 'Страны — это список');
    const cs = uniq(patch.countries.map(c => PROTO_COUNTRIES[c] || String(c).toUpperCase()).filter(c => c === 'WW' || isIso2(c)));
    if (cs.length > 30) throw bad('too_many_countries', 'Не больше 30 стран на радар');
    out.countries = cs;
  }
  if ('formats' in patch) {
    if (!Array.isArray(patch.formats)) throw bad('bad_formats', 'Форматы — это список');
    out.formats = uniq(patch.formats.map(f => FORMATS[f] || f).filter(f => FORMAT_KEYS.includes(f)));
  }
  if ('level' in patch) out.level = patch.level ? levelKey(patch.level) : null;
  if ('focus' in patch) out.focus = str(patch.focus, 200);
  if ('salaryMinEur' in patch) {
    const v = patch.salaryMinEur == null || patch.salaryMinEur === '' ? null : Math.round(Number(patch.salaryMinEur));
    if (v != null && !(v >= 0 && v <= 100000)) throw bad('bad_salary', 'Зарплата в евро в месяц, от 0 до 100 000');
    out.salary_min_eur = v;
  }
  if ('searchTitles' in patch) {
    /* человек поправил перевод должности: «Ищу: Florist, Fleuriste…» */
    const t = {};
    for (const [lang, arr] of Object.entries(patch.searchTitles || {})) if (/^[a-z]{2}$/.test(lang) && Array.isArray(arr)) t[lang] = uniq(arr.map(x => str(x, 80)).filter(Boolean)).slice(0, 6);
    out.search_titles = t;
  }
  if ('schedHours' in patch) out.sched_hours = cleanHours(patch.schedHours, limits);
  /* «Подбор под резюме» (149-ФЗ ст. 10.2-2): выключен — только по должностям, без оценки, лента по дате */
  if ('personalized' in patch) {
    if (typeof patch.personalized !== 'boolean') throw bad('bad_personalized', 'Подбор под резюме: да или нет');
    out.personalized = patch.personalized;
  }
  return out;
}

export function cleanHours(hours, limits) {
  if (!Array.isArray(hours) || !hours.length) throw bad('bad_schedule', 'Нужен хотя бы один час автопоиска');
  const hs = hours.map(Number);
  if (hs.some(h => !Number.isInteger(h) || h < 0 || h > 23)) throw bad('bad_schedule', 'Часы автопоиска — от 0 до 23');
  if (new Set(hs).size !== hs.length) throw bad('same_hour', 'Два поиска на одно время — выбери разное');
  if (hs.length > limits.schedSlotsMax) throw bad('too_many_slots', `Не больше ${limits.schedSlotsMax} поисков в день`);
  return hs.sort((a, b) => a - b);
}

/* Чего не хватает радару, чтобы искать. Пустой список — готов. */
export function missingForSearch(r) {
  const m = [];
  if (!r.roles?.length) m.push({ field: 'roles', text: 'Напиши, кого ищет радар' });
  if (!r.countries?.length) m.push({ field: 'countries', text: 'Выбери страны или «Удалёнка отовсюду»' });
  return m;
}
