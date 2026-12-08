/* Доски компаний на ATS: открытые API без ключа. Адрес доски = платформа + токен компании.
   Перед запуском перечитать условия каждой платформы (ссылки в docs/sources.md). */
const strip = s => String(s ?? '');

export const BOARDS = {
  greenhouse: {
    url: t => `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(t)}/jobs?content=true`,
    parse: (d, t) => (d.jobs || []).map(j => ({
      sourceId: `${t}:${j.id}`, url: j.absolute_url, title: j.title, company: j.company_name || t,
      description: j.content, location: j.location?.name, locations: (j.offices || []).map(o => o.location || o.name),
      postedAt: j.first_published || j.updated_at,
    })),
  },
  lever: {
    url: t => `https://api.lever.co/v0/postings/${encodeURIComponent(t)}?mode=json`,
    parse: (d, t) => (Array.isArray(d) ? d : []).map(j => ({
      sourceId: `${t}:${j.id}`, url: j.hostedUrl, title: j.text, company: t,
      description: [j.descriptionPlain || j.description, ...(j.lists || []).map(l => `${l.text}\n${strip(l.content)}`), j.additionalPlain].filter(Boolean).join('\n'),
      location: j.categories?.location, locations: j.categories?.allLocations || [], countries: j.country ? [j.country] : [],
      remote: j.workplaceType === 'remote' ? true : j.workplaceType === 'hybrid' ? 'hybrid' : j.workplaceType === 'on-site' || j.workplaceType === 'onsite' ? false : undefined,
      postedAt: j.createdAt, seniority: null,
      salary: j.salaryRange ? { min: j.salaryRange.min, max: j.salaryRange.max, currency: j.salaryRange.currency, period: j.salaryRange.interval } : null,
      tags: [j.categories?.team, j.categories?.department, j.categories?.commitment].filter(Boolean),
    })),
  },
  ashby: {
    url: t => `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(t)}?includeCompensation=true`,
    /* Ashby: скрытые (isListed=false) не показывать — это условие пользования */
    parse: (d, t) => (d.jobs || []).filter(j => j.isListed !== false).map(j => {
      const comp = (j.compensation?.summaryComponents || []).find(c => c.compensationType === 'Salary');
      return {
        sourceId: `${t}:${j.id}`, url: j.jobUrl, title: j.title, company: d.organizationName || t,
        description: j.descriptionPlain || j.descriptionHtml,
        location: [j.location, j.address?.postalAddress?.addressCountry].filter(Boolean).join(', '),
        locations: (j.secondaryLocations || []).map(l => l.location),
        remote: j.isRemote ? true : j.workplaceType === 'Hybrid' ? 'hybrid' : j.workplaceType === 'OnSite' ? false : undefined,
        postedAt: j.publishedAt,
        salary: comp ? { min: comp.minValue, max: comp.maxValue, currency: comp.currencyCode, period: comp.interval } : null,
        salaryText: j.compensation?.compensationTierSummary || null,
        tags: [j.department, j.team, j.employmentType].filter(Boolean),
      };
    }),
  },
  smartrecruiters: {
    url: t => `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(t)}/postings?limit=100`,
    parse: (d, t) => (d.content || []).map(j => ({
      sourceId: `${t}:${j.id}`, url: `https://jobs.smartrecruiters.com/${encodeURIComponent(t)}/${j.id}`, title: j.name, company: j.company?.name || t,
      description: '', location: [j.location?.city, j.location?.region].filter(Boolean).join(', '),
      countries: j.location?.country ? [String(j.location.country).toUpperCase()] : [],
      remote: j.location?.remote ? true : j.location?.hybrid ? 'hybrid' : undefined,
      postedAt: j.releasedDate, seniority: mapSrLevel(j.experienceLevel?.id),
      tags: [j.department?.label, j.function?.label, j.typeOfEmployment?.label].filter(Boolean),
    })),
  },
  recruitee: {
    url: t => `https://${encodeURIComponent(t)}.recruitee.com/api/offers/`,
    parse: (d, t) => (d.offers || []).filter(j => !j.status || j.status === 'published').map(j => ({
      sourceId: `${t}:${j.id}`, url: j.careers_url, title: j.title, company: j.company_name || t,
      description: `${strip(j.description)}\n${strip(j.requirements)}`, location: j.location || [j.city, j.country].filter(Boolean).join(', '),
      countries: j.country_code ? [j.country_code] : [],
      remote: j.remote ? true : j.hybrid ? 'hybrid' : j.on_site ? false : undefined,
      postedAt: j.published_at || j.created_at,
      salary: j.salary?.min ? { min: j.salary.min, max: j.salary.max, currency: j.salary.currency, period: j.salary.period } : null,
      tags: [j.department, j.employment_type_code].filter(Boolean),
    })),
  },
  workable: {
    url: t => `https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(t)}?details=true`,
    parse: (d, t) => (d.jobs || []).map(j => ({
      sourceId: `${t}:${j.shortcode}`, url: j.url || j.shortlink || `https://apply.workable.com/${t}/j/${j.shortcode}/`, title: j.title, company: d.name || t,
      description: j.description || '', location: [j.city, j.state, j.country].filter(Boolean).join(', '),
      countries: j.country_code ? [j.country_code] : [],
      remote: j.telecommuting ? true : undefined, postedAt: j.published_on || j.created_at,
      tags: [j.department, j.employment_type].filter(Boolean),
    })),
  },
};

function mapSrLevel(id) {
  return { internship: 'intern', entry_level: 'junior', associate: 'middle', mid_senior_level: 'senior', director: 'head', executive: 'head' }[id] || null;
}

/* Узнать доску по ссылке на вакансию: так растёт список досок из находок нейросети и ссылок людей */
const BOARD_URL = [
  ['greenhouse', /^https?:\/\/(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/([\w-]+)/i],
  ['greenhouse', /^https?:\/\/boards-api\.greenhouse\.io\/v1\/boards\/([\w-]+)/i],
  ['lever', /^https?:\/\/jobs\.(?:eu\.)?lever\.co\/([\w.-]+)/i],
  ['ashby', /^https?:\/\/jobs\.ashbyhq\.com\/([\w.%-]+)/i],
  ['smartrecruiters', /^https?:\/\/(?:jobs|careers)\.smartrecruiters\.com\/([\w-]+)/i],
  ['recruitee', /^https?:\/\/([\w-]+)\.recruitee\.com/i],
  ['workable', /^https?:\/\/apply\.workable\.com\/([\w-]+)/i],
];
export function boardFromUrl(url) {
  for (const [platform, re] of BOARD_URL) {
    const m = re.exec(String(url || ''));
    if (m && !['api', 'www', 'jobs', 'embed', 'j'].includes(m[1].toLowerCase())) return { platform, token: decodeURIComponent(m[1]).toLowerCase() };
  }
  return null;
}
