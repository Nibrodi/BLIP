/* Госслужбы занятости: любые профессии, от флориста до водителя, в своей стране.
   Собираем «по спросу»: только профессии и страны, где есть радары (иначе каталог разрастётся до миллионов).
   search({titles, lang}) → сырые вакансии. Форматы ответов сверены с документацией на декабрь 2026, перед запуском перепроверить. */

export const GOV = {
  /* Германия, Bundesagentur für Arbeit (Jobsuche). Ключ X-API-Key публичный, из документации bundesAPI. */
  DE: {
    id: 'ba', rank: 3, needs: null,
    async search({ titles }, http) {
      const out = [];
      for (const was of titles.slice(0, 3)) {
        const { data } = await http.get(`https://rest.arbeitsagentur.de/jobboerse/jobsuche-service/pc/v4/jobs?was=${encodeURIComponent(was)}&size=100&veroeffentlichtseit=14&angebotsart=1`, { headers: { 'X-API-Key': 'jobboerse-jobsuche' } });
        out.push(...(data.stellenangebote || []).map(j => ({
          sourceId: j.refnr, url: j.externeUrl || `https://www.arbeitsagentur.de/jobsuche/jobdetail/${encodeURIComponent(j.refnr)}`,
          title: j.titel || j.beruf, company: j.arbeitgeber, description: j.beruf || '',
          location: [j.arbeitsort?.ort, j.arbeitsort?.region, j.arbeitsort?.land].filter(Boolean).join(', '), countries: ['DE'],
          postedAt: j.aktuelleVeroeffentlichungsdatum || j.modifikationsTimestamp, lang: 'de',
        })));
      }
      return out;
    },
  },
  /* Швеция, JobTech JobSearch. Работает без ключа, ключ даёт больше запросов. */
  SE: {
    id: 'jobtech', rank: 3, needs: null,
    async search({ titles }, http, keys) {
      const out = [];
      const since = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 19);
      for (const q of titles.slice(0, 3)) {
        const { data } = await http.get(`https://jobsearch.api.jobtechdev.se/search?q=${encodeURIComponent(q)}&limit=100&published-after=${since}`, { headers: keys.jobtech ? { 'api-key': keys.jobtech } : {} });
        out.push(...(data.hits || []).map(j => ({
          sourceId: j.id, url: j.webpage_url || j.application_details?.url, title: j.headline, company: j.employer?.name,
          description: j.description?.text, location: [j.workplace_address?.municipality, j.workplace_address?.country].filter(Boolean).join(', '),
          countries: ['SE'], postedAt: j.publication_date, salaryText: j.salary_description, lang: 'sv',
          remote: /distans|remote/i.test(`${j.headline} ${j.description?.text || ''}`.slice(0, 600)) ? true : undefined,
        })));
      }
      return out;
    },
  },
  /* Норвегия, NAV pam-stilling-feed: токен выдают по письму. Условие: неактивные объявления удалять. */
  NO: {
    id: 'nav', rank: 3, needs: 'nav',
    async search({ titles }, http, keys) {
      const { data } = await http.get('https://pam-stilling-feed.nav.no/api/v1/feed', { headers: { authorization: `Bearer ${keys.nav}` } });
      const words = titles.map(t => t.toLowerCase());
      return (data.items || []).filter(i => i._feed_entry?.status === 'ACTIVE' && words.some(w => String(i.title || '').toLowerCase().includes(w.split(' ')[0])))
        .map(i => ({ sourceId: i._feed_entry.uuid, url: i.url || `https://arbeidsplassen.nav.no/stillinger/stilling/${i._feed_entry.uuid}`, title: i.title, company: i._feed_entry.businessName, location: `${i._feed_entry.municipal || ''}, Norway`, countries: ['NO'], postedAt: i.date_modified, lang: 'nb' }));
    },
  },
  /* Россия, «Работа России» (открытые данные trudvsem.ru). Проверить, что API жив, перед запуском. */
  RU: {
    id: 'trudvsem', rank: 3, needs: null,
    async search({ titles }, http) {
      const out = [];
      const from = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 19) + 'Z';
      for (const text of titles.filter(t => /[а-яё]/i.test(t)).slice(0, 3)) {
        const { data } = await http.get(`https://opendata.trudvsem.ru/api/v1/vacancies?text=${encodeURIComponent(text)}&limit=100&modifiedFrom=${encodeURIComponent(from)}`);
        out.push(...(data?.results?.vacancies || []).map(({ vacancy: v }) => ({
          sourceId: v.id, url: v.vac_url, title: v['job-name'], company: v.company?.name,
          description: [v.duty, v.requirement?.qualification, v.requirement?.education].filter(Boolean).join('\n'),
          location: v.addresses?.address?.[0]?.location || v.region?.name, countries: ['RU'],
          postedAt: v['creation-date'], lang: 'ru',
          remote: /удал[её]нн/i.test(`${v.schedule || ''} ${v.employment || ''}`) ? true : undefined,
          salary: v.salary_min ? { min: v.salary_min, max: v.salary_max || v.salary_min, currency: 'RUB', period: 'month' } : null,
        })));
      }
      return out;
    },
  },
  /* США, USAJOBS: бесплатный ключ и почта в заголовке */
  US: {
    id: 'usajobs', rank: 3, needs: 'usajobs',
    async search({ titles }, http, keys) {
      const out = [];
      for (const q of titles.slice(0, 2)) {
        const { data } = await http.get(`https://data.usajobs.gov/api/search?Keyword=${encodeURIComponent(q)}&DatePosted=14&ResultsPerPage=100`, { headers: { 'Authorization-Key': keys.usajobs, 'User-Agent': keys.usajobsEmail, Host: 'data.usajobs.gov' } });
        out.push(...(data.SearchResult?.SearchResultItems || []).map(({ MatchedObjectDescriptor: d }) => ({
          sourceId: d.PositionID, url: d.PositionURI, title: d.PositionTitle, company: d.OrganizationName,
          description: d.UserArea?.Details?.JobSummary || d.QualificationSummary, location: d.PositionLocationDisplay, countries: ['US'],
          postedAt: d.PublicationStartDate,
          salary: d.PositionRemuneration?.[0] ? { min: +d.PositionRemuneration[0].MinimumRange, max: +d.PositionRemuneration[0].MaximumRange, currency: 'USD', period: d.PositionRemuneration[0].RateIntervalCode === 'PA' ? 'year' : d.PositionRemuneration[0].RateIntervalCode === 'PH' ? 'hour' : null } : null,
        })));
      }
      return out;
    },
  },
  /* Великобритания, Reed: ключ, Basic-авторизация ключом как логином */
  GB: {
    id: 'reed', rank: 4, needs: 'reed',
    async search({ titles }, http, keys) {
      const out = [];
      for (const q of titles.slice(0, 2)) {
        const { data } = await http.get(`https://www.reed.co.uk/api/1.0/search?keywords=${encodeURIComponent(q)}&resultsToTake=100`, { headers: { authorization: 'Basic ' + Buffer.from(keys.reed + ':').toString('base64') } });
        out.push(...(data.results || []).map(j => ({
          sourceId: j.jobId, url: j.jobUrl, title: j.jobTitle, company: j.employerName, description: j.jobDescription,
          location: `${j.locationName || ''}, United Kingdom`, countries: ['GB'], postedAt: parseUkDate(j.date),
          salary: j.minimumSalary ? { min: j.minimumSalary, max: j.maximumSalary, currency: j.currency || 'GBP', period: j.minimumSalary < 200 ? 'hour' : 'year' } : null,
        })));
      }
      return out;
    },
  },
};

function parseUkDate(s) { const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(s || ''); return m ? `${m[3]}-${m[2]}-${m[1]}` : s; }
