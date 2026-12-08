/* Список досок компаний из открытого архива Common Crawl: все адреса вида boards.greenhouse.io/<компания>,
   jobs.lever.co/<компания> и т. п. за последний обход. Бесплатно, десятки тысяч досок.
     node tools/boards-from-commoncrawl.mjs            — взять последний обход
     node tools/boards-from-commoncrawl.mjs CC-MAIN-2026-47
   Пишет новые доски в таблицу boards (found_by='crawl'). Сборщик проверит каждую и уберёт мёртвые сам. */
import { loadConfig } from '../src/config.js';
import { openDb, migrate } from '../src/db/index.js';
import { boardFromUrl } from '../src/catalog/sources/boards.js';
import { addBoard } from '../src/catalog/collector.js';

const PATTERNS = ['boards.greenhouse.io/*', 'job-boards.greenhouse.io/*', 'jobs.lever.co/*', 'jobs.ashbyhq.com/*', 'apply.workable.com/*', 'jobs.smartrecruiters.com/*', '*.recruitee.com/*'];
const cfg = loadConfig();
const UA = { 'user-agent': cfg.collector.userAgent };
let crawl = process.argv[2];
if (!crawl) crawl = (await (await fetch('https://index.commoncrawl.org/collinfo.json', { headers: UA })).json())[0].id;
const db = await openDb(cfg.databaseUrl);
await migrate(db);
let added = 0, seen = 0;
for (const p of PATTERNS) {
  for (let page = 0; page < 50; page++) {
    const url = `https://index.commoncrawl.org/${crawl}-index?url=${encodeURIComponent(p)}&output=json&fl=url&page=${page}`;
    const r = await fetch(url, { headers: UA });
    if (r.status === 404 || r.status === 400) break;
    if (!r.ok) { console.log(p, page, r.status); await new Promise(s => setTimeout(s, 5000)); continue; }
    const lines = (await r.text()).trim().split('\n').filter(Boolean);
    if (!lines.length) break;
    const tokens = new Map();
    for (const l of lines) { try { const b = boardFromUrl(JSON.parse(l).url); if (b) tokens.set(`${b.platform}:${b.token}`, b); } catch { /* строка не JSON */ } }
    for (const b of tokens.values()) { seen++; if (await addBoard(db, b.platform, b.token, 'crawl')) added++; }
    await new Promise(s => setTimeout(s, 1500)); /* вежливо к архиву */
  }
  console.log(p, `досок всего ${seen}, новых ${added}`);
}
await db.close();
