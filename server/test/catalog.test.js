import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeJob, parseSalaryText, seniorityOf, remoteOf, htmlToText, langOf } from '../src/catalog/normalize.js';
import { countriesIn, remoteRegionsIn, remoteAllows } from '../src/catalog/geo.js';
import { classify } from '../src/occupations/classify.js';
import { scamCheck } from '../src/catalog/scam.js';
import { jobPostingsFromHtml } from '../src/catalog/jsonld.js';
import { BOARDS, boardFromUrl } from '../src/catalog/sources/boards.js';
import { FEEDS } from '../src/catalog/sources/feeds.js';
import { loadConfig } from '../src/config.js';
import { makeCtx, addJobs, job } from './helpers.js';

const fx = loadConfig({ region: 'world', aiProvider: 'none' }).fx;

test('страна из города на разных языках, «us» в тексте не США', () => {
  assert.deepEqual(countriesIn('München, Bayern'), ['DE']);
  assert.deepEqual(countriesIn('Лимасол'), ['CY']);
  assert.deepEqual(countriesIn('Remote - US'), ['US']);
  assert.deepEqual(countriesIn('join us in the office'), []);
  assert.deepEqual(countriesIn('Atlanta, Georgia, USA'), ['US']);
});

test('удалёнка и её регион', () => {
  assert.equal(remoteOf({ location: 'Remote, Europe' }), 'yes');
  assert.equal(remoteOf({ location: 'Berlin', text: 'Hybrid: 2 days in office' }), 'hybrid');
  assert.equal(remoteOf({ location: 'Удалённо' }), 'yes');
  assert.equal(remoteOf({ location: 'Paris', remote: false }), 'no');
  assert.deepEqual(remoteRegionsIn('Remote (EU timezones)'), ['EU']);
  assert.ok(remoteAllows(['EU'], 'DE'));
  assert.ok(!remoteAllows(['US'], 'RU'));
  assert.ok(remoteAllows(['WW'], 'RU'));
});

test('зарплата в евро в месяц', () => {
  assert.deepEqual(parseSalaryText('$120k–150k a year', fx), { min: 9200, max: 11500 });
  assert.deepEqual(parseSalaryText('45.000 € brutto/Jahr', fx), { min: 3750, max: 3750 });
  assert.deepEqual(parseSalaryText('от 150 000 до 200 000 ₽', fx), { min: 1485, max: 1980 });
  assert.equal(parseSalaryText('competitive', fx), null);
});

test('уровень по названию на разных языках', () => {
  assert.equal(seniorityOf('Senior Product Designer'), 'senior');
  assert.equal(seniorityOf('Старший бухгалтер'), 'senior');
  assert.equal(seniorityOf('Werkstudent Marketing'), 'intern');
  assert.equal(seniorityOf('Head of Design'), 'head');
  assert.equal(seniorityOf('Ведущий дизайнер'), 'lead');
  assert.equal(seniorityOf('Designer', 'at least 8 years of experience'), 'senior');
});

test('одна профессия на всех языках', () => {
  for (const t of ['Florist', 'Floristin (m/w/d)', 'Fleuriste H/F', 'флорист', 'Blomsterbindare']) assert.equal(classify(t)?.key, 'florist', t);
  for (const t of ['Senior Product Designer', 'Продуктовый дизайнер', 'Product Designerin']) assert.equal(classify(t)?.key, 'product-designer', t);
  assert.equal(classify('Softwareentwicklerin Java')?.key, 'software-developer');
  assert.equal(classify('Водитель категории C')?.key, 'truck-driver');
  assert.equal(classify('Something Unusual'), null);
});

test('HTML Greenhouse (закодированный сущностями) превращается в текст', () => {
  assert.equal(htmlToText('&lt;p&gt;Hello &amp;amp; welcome&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Figma&lt;/li&gt;&lt;/ul&gt;'), 'Hello & welcome\nFigma');
  assert.equal(langOf('Wir suchen eine Floristin für unser Team und bieten'), 'de');
  assert.equal(langOf('Ищем флориста в команду'), 'ru');
});

test('щит от скама', () => {
  assert.ok(scamCheck({ title: 'Оператор', company: 'X', description: 'Лёгкий заработок! Оплатите обучение 5000 руб, пишите в телеграм' }).score >= 0.6);
  assert.ok(scamCheck({ title: 'Courier', company: 'Y', description: 'Receive and forward packages from home, reshipping job' }).score >= 0.6);
  assert.ok(scamCheck({ title: 'Product Designer', company: 'Figma', source_rank: 1, description: 'We design tools. You will work with Figma, research and prototyping across the product team. '.repeat(3) }).score < 0.3);
});

test('разметка JobPosting читается без нейросети', () => {
  const html = `<html><script type="application/ld+json">{"@context":"https://schema.org","@type":"JobPosting","title":"Florist","datePosted":"2026-12-05","hiringOrganization":{"name":"Blumen Haus"},"jobLocation":{"@type":"Place","address":{"addressLocality":"Hamburg","addressCountry":"DE"}},"baseSalary":{"currency":"EUR","value":{"minValue":2600,"maxValue":3000,"unitText":"MONTH"}}}</script></html>`;
  const [j] = jobPostingsFromHtml(html, 'https://blumen.example/job/1');
  assert.equal(j.title, 'Florist');
  assert.equal(j.company, 'Blumen Haus');
  assert.deepEqual(j.salary, { min: 2600, max: 3000, currency: 'EUR', period: 'MONTH' });
  const n = normalizeJob({ ...j, source: 'deep', sourceId: '1' }, { fx });
  assert.deepEqual(n.countries, ['DE']);
  assert.equal(n.salary_min_eur, 2600);
});

test('доска компании по ссылке на вакансию', () => {
  assert.deepEqual(boardFromUrl('https://boards.greenhouse.io/figma/jobs/123'), { platform: 'greenhouse', token: 'figma' });
  assert.deepEqual(boardFromUrl('https://jobs.lever.co/spotify/abc'), { platform: 'lever', token: 'spotify' });
  assert.deepEqual(boardFromUrl('https://bunq.recruitee.com/o/designer'), { platform: 'recruitee', token: 'bunq' });
  assert.equal(boardFromUrl('https://example.com/careers'), null);
});

/* Ответы источников в том виде, в каком их отдают API (сокращённо) */
const FIX = {
  greenhouse: { jobs: [{ id: 1, title: 'Product Designer', updated_at: '2026-12-07T10:00:00Z', first_published: '2026-12-06T10:00:00Z', absolute_url: 'https://boards.greenhouse.io/acme/jobs/1', location: { name: 'Remote - Europe' }, content: '&lt;p&gt;Figma, prototyping&lt;/p&gt;', company_name: 'Acme' }] },
  lever: [{ id: 'a1', text: 'Senior UX Designer', hostedUrl: 'https://jobs.lever.co/acme/a1', createdAt: Date.now() - 864e5, categories: { location: 'Lisbon, Portugal', commitment: 'Full-time' }, workplaceType: 'hybrid', descriptionPlain: 'Design system work', salaryRange: { min: 50000, max: 70000, currency: 'EUR', interval: 'per-year-salary' } }],
  ashby: { jobs: [{ id: 'x', title: 'Product Designer', isListed: true, location: 'Amsterdam', isRemote: false, workplaceType: 'OnSite', publishedAt: '2026-12-07T00:00:00Z', jobUrl: 'https://jobs.ashbyhq.com/acme/x', descriptionPlain: 'Hello' }, { id: 'hidden', title: 'Secret', isListed: false, jobUrl: 'https://jobs.ashbyhq.com/acme/h' }] },
  smartrecruiters: { content: [{ id: '7', name: 'Floristin', releasedDate: '2026-12-07T00:00:00Z', location: { city: 'Wien', country: 'at', remote: false }, experienceLevel: { id: 'associate' } }] },
  recruitee: { offers: [{ id: 5, title: 'Fleuriste', careers_url: 'https://acme.recruitee.com/o/fleuriste', country_code: 'FR', city: 'Paris', published_at: '2026-12-07 10:00:00 UTC', description: '<p>Bouquets</p>', status: 'published' }] },
  workable: { name: 'Acme', jobs: [{ title: 'Designer', shortcode: 'AB1', url: 'https://apply.workable.com/acme/j/AB1/', country: 'Greece', city: 'Athens', published_on: '2026-12-07', telecommuting: false }] },
};
const FEED_FIX = {
  remotive: { jobs: [{ id: 1, url: 'https://remotive.com/remote-jobs/design/1', title: 'Product Designer', company_name: 'R', publication_date: '2026-12-07T10:00:00', candidate_required_location: 'Europe', description: '<p>Figma</p>', salary: '$80k - $100k' }] },
  remoteok: [{ legal: 'notice' }, { id: '2', epoch: Math.floor(Date.now() / 1000) - 3600, position: 'UX Designer', company: 'RO', location: 'Worldwide', url: 'https://remoteok.com/remote-jobs/2', description: 'x', salary_min: 60000, salary_max: 90000 }],
  himalayas: { jobs: [{ guid: 'h1', title: 'Product Designer', companyName: 'H', applicationLink: 'https://himalayas.app/companies/h/jobs/1', pubDate: Math.floor(Date.now() / 1000) - 7200, locationRestrictions: ['Germany', 'Poland'], seniority: ['Senior'] }] },
  arbeitnow: { data: [{ slug: 's1', company_name: 'A', title: 'Werkstudent Design', description: 'x', remote: false, url: 'https://www.arbeitnow.com/jobs/s1', location: 'Berlin', created_at: Math.floor(Date.now() / 1000) - 3600 }] },
  jobicy: { jobs: [{ id: 9, url: 'https://jobicy.com/jobs/9', jobTitle: 'Designer', companyName: 'J', jobGeo: 'EMEA', pubDate: '2026-12-07 10:00:00', jobLevel: 'Midweight' }] },
};

test('каждый источник разбирается в общий вид', () => {
  for (const [p, def] of Object.entries(BOARDS)) {
    const raws = def.parse(FIX[p], 'acme');
    assert.ok(raws.length >= 1, p);
    const n = normalizeJob({ ...raws[0], source: p }, { fx, now: new Date('2026-12-08T12:00:00Z') });
    assert.ok(n && n.title && n.url.startsWith('https://'), p);
    assert.ok(n.source_id.startsWith('acme:'), p);
  }
  assert.equal(BOARDS.ashby.parse(FIX.ashby, 'acme').length, 1, 'скрытая вакансия Ashby не попадает');
  assert.equal(BOARDS.smartrecruiters.parse(FIX.smartrecruiters, 'acme')[0].countries[0], 'AT');
  const lv = normalizeJob({ ...BOARDS.lever.parse(FIX.lever, 'acme')[0], source: 'lever' }, { fx });
  assert.equal(lv.remote, 'hybrid');
  assert.deepEqual(lv.countries, ['PT']);
  assert.equal(lv.salary_min_eur, 4167);
  for (const [id, def] of Object.entries(FEEDS)) {
    const raws = def.parse(FEED_FIX[id]);
    assert.ok(raws.length >= 1, id);
    const n = normalizeJob({ ...raws[0], source: id }, { fx });
    assert.ok(n && n.title, id);
  }
  assert.equal(FEEDS.remoteok.parse(FEED_FIX.remoteok).length, 1, 'уведомление Remote OK — не вакансия');
});

test('каталог: дубли с разных площадок сливаются, главной остаётся доска компании', async () => {
  const ctx = await makeCtx();
  await addJobs(ctx, [job({ source: 'remotive', sourceRank: 4, sourceId: 'r1', company: 'Acme GmbH', title: 'Product Designer (m/w/d)', url: 'https://remotive.com/1' })]);
  await addJobs(ctx, [job({ source: 'greenhouse', sourceRank: 1, sourceId: 'acme:1', company: 'Acme', title: 'Product Designer', url: 'https://boards.greenhouse.io/acme/jobs/1' })]);
  const r = (await ctx.db.query('SELECT source, dup_of FROM jobs ORDER BY id')).rows;
  assert.equal(r.find(x => x.source === 'greenhouse').dup_of, null);
  assert.ok(r.find(x => x.source === 'remotive').dup_of);
});

test('каталог: старше 14 дней не берём, повторный приход обновляет, а не дублирует', async () => {
  const ctx = await makeCtx();
  const old = await addJobs(ctx, [job({ postedAt: new Date(Date.now() - 20 * 864e5).toISOString() })]);
  assert.equal(old.added, 0);
  const j = job();
  await addJobs(ctx, [j]);
  const again = await addJobs(ctx, [{ ...j, title: 'Senior Product Designer II' }]);
  assert.equal(again.updated, 1);
  assert.equal((await ctx.db.query('SELECT count(*)::int AS n FROM jobs')).rows[0].n, 1);
});
