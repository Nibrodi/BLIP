/* Удалённые доски: общий поток, забираем целиком раз в час. Условия: Remotive — не собирать почты,
   Remote OK — ставить ссылку на них (url ведёт на их страницу), Himalayas и Arbeitnow — открытые фиды. */
export const FEEDS = {
  remotive: {
    rank: 4,
    url: () => 'https://remotive.com/api/remote-jobs',
    parse: d => (d.jobs || []).map(j => ({
      sourceId: j.id, url: j.url, title: j.title, company: j.company_name, description: j.description,
      remote: true, remoteScope: j.candidate_required_location, location: j.candidate_required_location,
      postedAt: j.publication_date, salaryText: j.salary || null, tags: [j.category, j.job_type].filter(Boolean),
    })),
  },
  remoteok: {
    rank: 4,
    url: () => 'https://remoteok.com/api',
    /* первый элемент — юридическое уведомление, не вакансия */
    parse: d => (Array.isArray(d) ? d : []).filter(j => j && j.id && j.position).map(j => ({
      sourceId: j.id, url: j.url, title: j.position, company: j.company, description: j.description,
      remote: true, remoteScope: j.location, location: j.location, postedAt: j.epoch || j.date,
      salary: j.salary_min ? { min: j.salary_min, max: j.salary_max, currency: 'USD', period: 'year' } : null, tags: j.tags || [],
    })),
  },
  himalayas: {
    rank: 4,
    url: (page = 0) => `https://himalayas.app/jobs/api?limit=100&offset=${page * 100}`,
    pages: 5,
    parse: d => (d.jobs || []).map(j => ({
      sourceId: j.guid || j.applicationLink, url: j.applicationLink, title: j.title, company: j.companyName,
      description: j.description || j.excerpt, remote: true,
      remoteScope: (j.locationRestrictions || []).join(', ') || 'Worldwide', location: (j.locationRestrictions || []).join(', '),
      postedAt: j.pubDate, seniority: mapSeniority(j.seniority),
      salary: j.minSalary ? { min: j.minSalary, max: j.maxSalary, currency: j.currency || 'USD', period: 'year' } : null,
      tags: j.categories || [],
    })),
  },
  arbeitnow: {
    rank: 4,
    url: (page = 0) => `https://www.arbeitnow.com/api/job-board-api?page=${page + 1}`,
    pages: 3,
    parse: d => (d.data || []).map(j => ({
      sourceId: j.slug, url: j.url, title: j.title, company: j.company_name, description: j.description,
      remote: j.remote ? true : undefined, location: j.location, countries: j.remote ? [] : ['DE'].filter(() => !/,\s*(Austria|Switzerland|Netherlands)/i.test(j.location || '')),
      postedAt: j.created_at, tags: [...(j.tags || []), ...(j.job_types || [])],
    })),
  },
  jobicy: {
    rank: 4,
    url: () => 'https://jobicy.com/api/v2/remote-jobs?count=100',
    parse: d => (d.jobs || []).map(j => ({
      sourceId: j.id, url: j.url, title: j.jobTitle, company: j.companyName, description: j.jobDescription || j.jobExcerpt,
      remote: true, remoteScope: j.jobGeo, location: j.jobGeo, postedAt: j.pubDate, seniority: mapSeniority([j.jobLevel]),
      salary: j.annualSalaryMin ? { min: j.annualSalaryMin, max: j.annualSalaryMax, currency: j.salaryCurrency || 'USD', period: 'year' } : null,
      tags: [].concat(j.jobIndustry || [], j.jobType || []),
    })),
  },
};

function mapSeniority(arr) {
  const s = String((arr || []).join(' ')).toLowerCase();
  if (/intern/.test(s)) return 'intern';
  if (/entry|junior/.test(s)) return 'junior';
  if (/mid/.test(s)) return 'middle';
  if (/senior/.test(s)) return 'senior';
  if (/lead|manager|principal/.test(s)) return 'lead';
  if (/director|exec|vp/.test(s)) return 'head';
  return null;
}
