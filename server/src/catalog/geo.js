import { ure } from '../util/re.js';
/* Страны: ISO2 → названия на нескольких языках и крупные города. По ним город из вакансии превращается в страну.
   Регионы удалёнки: WW (откуда угодно), EU, EMEA, AMERICAS, APAC, CIS. */
export const COUNTRIES = {
  RU: ['Russia', 'Russian Federation', 'Россия', 'РФ', 'Москва', 'Moscow', 'Санкт-Петербург', 'Saint Petersburg', 'Новосибирск', 'Екатеринбург', 'Казань', 'Нижний Новгород'],
  KZ: ['Kazakhstan', 'Казахстан', 'Almaty', 'Алматы', 'Astana', 'Астана'],
  UZ: ['Uzbekistan', 'Узбекистан', 'Tashkent', 'Ташкент'],
  GE: ['Georgia', 'Грузия', 'Tbilisi', 'Тбилиси', 'Batumi', 'Батуми'],
  AM: ['Armenia', 'Армения', 'Yerevan', 'Ереван'],
  AZ: ['Azerbaijan', 'Азербайджан', 'Baku', 'Баку'],
  RS: ['Serbia', 'Сербия', 'Srbija', 'Belgrade', 'Белград', 'Beograd', 'Novi Sad', 'Нови-Сад'],
  ME: ['Montenegro', 'Черногория', 'Crna Gora', 'Podgorica', 'Подгорица', 'Budva', 'Будва'],
  TR: ['Turkey', 'Türkiye', 'Турция', 'Istanbul', 'İstanbul', 'Стамбул', 'Antalya', 'Анталья', 'Ankara'],
  CY: ['Cyprus', 'Кипр', 'Limassol', 'Лимасол', 'Nicosia', 'Никосия', 'Larnaca', 'Ларнака', 'Paphos', 'Пафос'],
  AE: ['United Arab Emirates', 'UAE', 'ОАЭ', 'Dubai', 'Дубай', 'Abu Dhabi', 'Абу-Даби'],
  IL: ['Israel', 'Израиль', 'Tel Aviv', 'Тель-Авив', 'Haifa', 'Jerusalem'],
  TH: ['Thailand', 'Таиланд', 'Bangkok', 'Бангкок', 'Phuket', 'Пхукет'],
  MY: ['Malaysia', 'Малайзия', 'Kuala Lumpur', 'Куала-Лумпур'],
  VN: ['Vietnam', 'Viet Nam', 'Вьетнам', 'Ho Chi Minh', 'Хошимин', 'Hanoi', 'Ханой'],
  ID: ['Indonesia', 'Индонезия', 'Jakarta', 'Джакарта', 'Bali', 'Бали'],
  SG: ['Singapore', 'Сингапур'],
  IN: ['India', 'Индия', 'Bangalore', 'Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Pune', 'Chennai'],
  JP: ['Japan', 'Япония', 'Tokyo', 'Токио', 'Osaka'],
  AU: ['Australia', 'Австралия', 'Sydney', 'Сидней', 'Melbourne', 'Мельбурн', 'Brisbane'],
  NZ: ['New Zealand', 'Новая Зеландия', 'Auckland', 'Wellington'],
  PL: ['Poland', 'Polska', 'Польша', 'Warsaw', 'Warszawa', 'Варшава', 'Kraków', 'Krakow', 'Краков', 'Wrocław', 'Wroclaw', 'Вроцлав', 'Gdańsk', 'Gdansk', 'Poznań', 'Poznan', 'Познань', 'Łódź', 'Lodz'],
  DE: ['Germany', 'Deutschland', 'Германия', 'Allemagne', 'Berlin', 'Берлин', 'Munich', 'München', 'Мюнхен', 'Hamburg', 'Гамбург', 'Frankfurt', 'Франкфурт', 'Köln', 'Cologne', 'Stuttgart', 'Düsseldorf', 'Leipzig', 'Dresden', 'Hannover', 'Nürnberg', 'Bremen'],
  AT: ['Austria', 'Österreich', 'Австрия', 'Vienna', 'Wien', 'Вена', 'Graz', 'Linz', 'Salzburg'],
  CH: ['Switzerland', 'Schweiz', 'Suisse', 'Швейцария', 'Zurich', 'Zürich', 'Цюрих', 'Geneva', 'Genève', 'Женева', 'Basel', 'Bern', 'Lausanne'],
  NL: ['Netherlands', 'Nederland', 'Нидерланды', 'Голландия', 'Holland', 'Amsterdam', 'Амстердам', 'Rotterdam', 'Роттердам', 'Utrecht', 'Eindhoven', 'The Hague', 'Den Haag'],
  BE: ['Belgium', 'België', 'Belgique', 'Бельгия', 'Brussels', 'Bruxelles', 'Брюссель', 'Antwerp', 'Antwerpen', 'Ghent', 'Gent'],
  FR: ['France', 'Франция', 'Paris', 'Париж', 'Lyon', 'Лион', 'Marseille', 'Toulouse', 'Bordeaux', 'Lille', 'Nantes', 'Nice'],
  ES: ['Spain', 'España', 'Испания', 'Madrid', 'Мадрид', 'Barcelona', 'Барселона', 'Valencia', 'Валенсия', 'Málaga', 'Malaga', 'Малага', 'Seville', 'Sevilla'],
  PT: ['Portugal', 'Португалия', 'Lisbon', 'Lisboa', 'Лиссабон', 'Porto', 'Порту', 'Braga'],
  IT: ['Italy', 'Italia', 'Италия', 'Rome', 'Roma', 'Рим', 'Milan', 'Milano', 'Милан', 'Turin', 'Torino', 'Bologna', 'Florence', 'Firenze'],
  GB: ['United Kingdom', 'UK', 'Great Britain', 'England', 'Scotland', 'Великобритания', 'Англия', 'London', 'Лондон', 'Manchester', 'Edinburgh', 'Bristol', 'Cambridge', 'Oxford', 'Birmingham', 'Glasgow', 'Leeds'],
  IE: ['Ireland', 'Éire', 'Ирландия', 'Dublin', 'Дублин', 'Cork'],
  SE: ['Sweden', 'Sverige', 'Швеция', 'Stockholm', 'Стокгольм', 'Gothenburg', 'Göteborg', 'Malmö', 'Malmo', 'Uppsala'],
  NO: ['Norway', 'Norge', 'Норвегия', 'Oslo', 'Осло', 'Bergen', 'Trondheim', 'Stavanger'],
  DK: ['Denmark', 'Danmark', 'Дания', 'Copenhagen', 'København', 'Копенгаген', 'Aarhus'],
  FI: ['Finland', 'Suomi', 'Финляндия', 'Helsinki', 'Хельсинки', 'Espoo', 'Tampere'],
  EE: ['Estonia', 'Eesti', 'Эстония', 'Tallinn', 'Таллин', 'Tartu'],
  LV: ['Latvia', 'Latvija', 'Латвия', 'Riga', 'Rīga', 'Рига'],
  LT: ['Lithuania', 'Lietuva', 'Литва', 'Vilnius', 'Вильнюс', 'Kaunas'],
  CZ: ['Czechia', 'Czech Republic', 'Česko', 'Чехия', 'Prague', 'Praha', 'Прага', 'Brno'],
  SK: ['Slovakia', 'Slovensko', 'Словакия', 'Bratislava'],
  HU: ['Hungary', 'Magyarország', 'Венгрия', 'Budapest', 'Будапешт'],
  RO: ['Romania', 'România', 'Румыния', 'Bucharest', 'București', 'Cluj'],
  BG: ['Bulgaria', 'България', 'Болгария', 'Sofia', 'София', 'Plovdiv', 'Varna'],
  GR: ['Greece', 'Ελλάδα', 'Греция', 'Athens', 'Афины', 'Thessaloniki'],
  HR: ['Croatia', 'Hrvatska', 'Хорватия', 'Zagreb', 'Split'],
  SI: ['Slovenia', 'Slovenija', 'Словения', 'Ljubljana'],
  US: ['United States', 'USA', 'U.S.', 'US', 'США', 'America', 'New York', 'NYC', 'Нью-Йорк', 'San Francisco', 'Сан-Франциско', 'Los Angeles', 'Seattle', 'Boston', 'Austin', 'Chicago', 'Denver', 'Miami', 'Atlanta', 'Washington, DC', 'Remote - US', 'Remote, US'],
  CA: ['Canada', 'Канада', 'Toronto', 'Торонто', 'Vancouver', 'Ванкувер', 'Montreal', 'Montréal', 'Ottawa', 'Calgary'],
  MX: ['Mexico', 'México', 'Мексика', 'Mexico City', 'Ciudad de México', 'Guadalajara'],
  BR: ['Brazil', 'Brasil', 'Бразилия', 'São Paulo', 'Sao Paulo', 'Rio de Janeiro'],
  AR: ['Argentina', 'Аргентина', 'Buenos Aires'],
  CO: ['Colombia', 'Колумбия', 'Bogotá', 'Bogota', 'Medellín'],
  CL: ['Chile', 'Чили', 'Santiago'],
  ZA: ['South Africa', 'ЮАР', 'Cape Town', 'Johannesburg'],
  EG: ['Egypt', 'Египет', 'Cairo'],
};
export const EU = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE'];
export const REGIONS = {
  EU: EU,
  EMEA: [...EU, 'GB', 'CH', 'NO', 'IS', 'RS', 'ME', 'TR', 'IL', 'AE', 'ZA', 'EG', 'GE', 'AM', 'UA', 'KZ'],
  EUROPE: [...EU, 'GB', 'CH', 'NO', 'IS', 'RS', 'ME', 'AL', 'MK', 'BA'],
  AMERICAS: ['US', 'CA', 'MX', 'BR', 'AR', 'CO', 'CL', 'PE', 'UY'],
  LATAM: ['MX', 'BR', 'AR', 'CO', 'CL', 'PE', 'UY'],
  APAC: ['SG', 'IN', 'JP', 'AU', 'NZ', 'TH', 'MY', 'VN', 'ID', 'PH', 'KR'],
  CIS: ['RU', 'KZ', 'UZ', 'AM', 'GE', 'AZ', 'KG', 'BY'],
};
/* Метки регионов удалёнки в тексте вакансий */
const REGION_WORDS = [
  [ure(/\b(worldwide|anywhere|global(ly)?|any location|work from anywhere|fully distributed)\b|из любой (точки|страны)|откуда угодно/i), 'WW'],
  [/\b(EMEA)\b/, 'EMEA'],
  [ure(/\b(europe|european union|CET|CEST)\b|европ|\bЕС\b/i), 'EU'], [/\bEU\b/, 'EU'],
  [/\b(americas|north america|LATAM|latin america)\b/i, 'AMERICAS'],
  [/\b(APAC|asia[- ]pacific)\b/i, 'APAC'],
  [ure(/\b(CIS|СНГ)\b/), 'CIS'],
];

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isShort = n => /^[A-Z.]{2,4}$/.test(n);
/* Длинные названия ищем без учёта регистра, короткие метки (US, UK, UAE) — строго заглавными, чтобы «us» в тексте не стал США */
const NAME_RE = Object.entries(COUNTRIES).map(([iso, names]) => {
  const long = names.filter(n => !isShort(n)), short = names.filter(isShort);
  return [iso,
    long.length ? new RegExp(`(?:^|[^\\p{L}])(?:${long.map(esc).join('|')})(?=$|[^\\p{L}])`, 'iu') : null,
    short.length ? new RegExp(`(?:^|[^A-Za-z])(?:${short.map(esc).join('|')})(?=$|[^A-Za-z])`, 'u') : null];
});

/* «Berlin, Germany» → ['DE'] */
export function countriesIn(text) {
  if (!text) return [];
  const out = [];
  for (const [iso, longRe, shortRe] of NAME_RE) if (longRe?.test(text) || shortRe?.test(text)) out.push(iso);
  /* Georgia: штат США или страна. Если рядом США — это штат */
  if (out.includes('GE') && out.includes('US') && !/Грузи|Tbilisi|Тбилиси|Batumi/i.test(text)) out.splice(out.indexOf('GE'), 1);
  return out;
}

export function remoteRegionsIn(text) {
  const out = new Set();
  for (const [re, tag] of REGION_WORDS) if (re.test(text || '')) out.add(tag);
  return [...out];
}

export const ISO2 = new Set(Object.keys(COUNTRIES).concat(EU));
export const isIso2 = c => typeof c === 'string' && /^[A-Z]{2}$/.test(c);

/* Может ли человек из страны home работать на удалёнке с ограничением regions */
export function remoteAllows(regions, home) {
  if (!regions || !regions.length) return true; /* не сказано — считаем открытой, но с меньшим баллом */
  for (const r of regions) {
    if (r === 'WW') return true;
    if (r === home) return true;
    if (REGIONS[r] && home && REGIONS[r].includes(home)) return true;
  }
  return false;
}
