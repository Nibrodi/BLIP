/* Разметка schema.org JobPosting: её ставят ради Google, поэтому она есть на большинстве страниц вакансий.
   Читаем её без нейросети. */
import { decodeEntities } from './normalize.js';

export function jobPostingsFromHtml(html, pageUrl) {
  const out = [];
  for (const m of String(html).matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try { data = JSON.parse(m[1].trim()); } catch { try { data = JSON.parse(decodeEntities(m[1].trim())); } catch { continue; } }
    for (const node of flatten(data)) {
      const t = [].concat(node['@type'] || []);
      if (!t.includes('JobPosting')) continue;
      out.push(fromNode(node, pageUrl));
    }
  }
  return out.filter(j => j.title);
}

function flatten(d) {
  if (Array.isArray(d)) return d.flatMap(flatten);
  if (d && typeof d === 'object') return [d, ...(d['@graph'] ? flatten(d['@graph']) : [])];
  return [];
}

function fromNode(n, pageUrl) {
  const loc = [].concat(n.jobLocation || []).map(l => {
    const a = l.address || {};
    return [a.addressLocality, a.addressRegion, typeof a.addressCountry === 'object' ? a.addressCountry.name : a.addressCountry].filter(Boolean).join(', ');
  }).filter(Boolean);
  const s = n.baseSalary?.value || {};
  const remote = String(n.jobLocationType || '').toUpperCase() === 'TELECOMMUTE';
  return {
    title: decodeEntities(n.title || ''), company: n.hiringOrganization?.name || '', url: n.url || pageUrl,
    description: n.description || '', location: loc.join('; '), postedAt: n.datePosted, validThrough: n.validThrough,
    remote: remote || undefined,
    remoteScope: [].concat(n.applicantLocationRequirements || []).map(x => x.name).join(', '),
    salary: s.minValue || s.value ? { min: s.minValue || s.value, max: s.maxValue || s.value, currency: n.baseSalary.currency, period: s.unitText } : null,
  };
}
