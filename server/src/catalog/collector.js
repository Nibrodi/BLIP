/* Сборщик: доски компаний по расписанию, удалённые доски раз в час, госслужбы по спросу радаров.
   Живёт в зарубежной зоне (SERVER_ROLE=collector), людей и резюме не видит. */
import { BOARDS, boardFromUrl } from './sources/boards.js';
import { FEEDS } from './sources/feeds.js';
import { GOV } from './sources/gov.js';
import { upsertJobs, closeMissing, sweep } from './store.js';
import { langsFor } from '../occupations/classify.js';

const MIN = 60e3, HOUR = 3600e3, DAY = 24 * HOUR;

export async function addBoard(db, platform, token, foundBy = 'user', company = null) {
  if (!BOARDS[platform] || !/^[\w.%-]{2,80}$/.test(token)) return false;
  const r = await db.query(`INSERT INTO boards(platform, token, found_by, company) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id`, [platform, token.toLowerCase(), foundBy, company]);
  return !!r.rows[0];
}
export async function addBoardsFromUrls(db, urls, foundBy) {
  let n = 0;
  for (const u of urls) { const b = boardFromUrl(u); if (b && await addBoard(db, b.platform, b.token, foundBy)) n++; }
  return n;
}

/* Когда проверять доску снова: часто меняется — каждый час, тихая — раз в сутки, пустая 60 дней — раз в неделю */
export function nextCheck(b, changed, now = Date.now(), cfg) {
  const lastChange = changed ? now : (b.last_change_at ? new Date(b.last_change_at).getTime() : 0);
  if (now - lastChange < 7 * DAY) return { status: 'active', at: now + cfg.collector.hotEveryMin * MIN };
  if (b.last_count === 0 && now - lastChange > 60 * DAY) return { status: 'quiet', at: now + 7 * DAY };
  return { status: 'active', at: now + cfg.collector.quietEveryHours * HOUR };
}

export async function tickBoards(db, cfg, { http, embedder, now = Date.now(), log = () => {} }) {
  const due = (await db.query(`SELECT * FROM boards WHERE status <> 'dead' AND next_at <= to_timestamp($1/1000.0) ORDER BY next_at LIMIT $2`, [now, cfg.collector.boardsPerTick])).rows;
  const stats = { boards: due.length, added: 0, updated: 0, closed: 0, errors: 0 };
  for (const b of due) {
    const def = BOARDS[b.platform];
    try {
      const r = await http.get(def.url(b.token), { etag: b.etag });
      if (r.notModified) {
        const n = nextCheck(b, false, now, cfg);
        await db.query('UPDATE boards SET next_at=to_timestamp($2/1000.0), status=$3, fails=0, last_ok_at=now() WHERE id=$1', [b.id, n.at, n.status]);
        continue;
      }
      const raws = def.parse(r.data, b.token).map(x => ({ ...x, source: b.platform, sourceRank: 1 }));
      const res = await upsertJobs(db, cfg, embedder, raws);
      const closed = await closeMissing(db, b.platform, b.token + ':', raws.map(x => x.sourceId));
      const changed = res.added > 0 || closed > 0;
      const n = nextCheck({ ...b, last_count: raws.length }, changed, now, cfg);
      await db.query(`UPDATE boards SET next_at=to_timestamp($2/1000.0), status=$3, fails=0, last_ok_at=now(), last_count=$4, etag=$5,
        last_change_at = CASE WHEN $6 THEN now() ELSE last_change_at END, company=COALESCE(company,$7) WHERE id=$1`,
      [b.id, n.at, n.status, raws.length, r.etag, changed, raws[0]?.company || null]);
      stats.added += res.added; stats.updated += res.updated; stats.closed += closed;
    } catch (e) {
      stats.errors++;
      if (e.status === 404 || e.status === 410) {
        /* три раза подряд «нет такой доски» — убираем из списка */
        await db.query(`UPDATE boards SET fails=fails+1, status=CASE WHEN fails+1 >= $2 THEN 'dead' ELSE status END, next_at=now()+interval '1 day' WHERE id=$1`, [b.id, cfg.collector.deadBoardAfter404]);
      } else if (e.status === 429) {
        await db.query('UPDATE boards SET next_at=now() + make_interval(secs => $2) WHERE id=$1', [b.id, Math.max(600, e.retryAfter || 3600)]);
      } else {
        await db.query("UPDATE boards SET fails=fails+1, next_at=now()+interval '2 hours' WHERE id=$1", [b.id]);
      }
      log('board', b.platform, b.token, e.message);
    }
  }
  return stats;
}

/* Полный поток (весь список за раз) — то, чего нет в ответе, закрыто. Постраничный — закрываем только по возрасту. */
export async function tickFeeds(db, cfg, { http, embedder, only = null, log = () => {} }) {
  const stats = {};
  for (const [id, f] of Object.entries(FEEDS)) {
    if (only && !only.includes(id)) continue;
    try {
      const raws = [];
      for (let p = 0; p < (f.pages || 1); p++) {
        const { data } = await http.get(f.url(p));
        const part = f.parse(data);
        raws.push(...part);
        if (part.length === 0) break;
      }
      const all = raws.map(x => ({ ...x, source: id, sourceRank: f.rank }));
      const res = await upsertJobs(db, cfg, embedder, all);
      const closed = !f.pages && all.length > 20 ? await closeMissing(db, id, '', all.map(x => x.sourceId)) : 0;
      stats[id] = { ...res, ids: undefined, closed };
    } catch (e) { stats[id] = { error: e.message }; log('feed', id, e.message); }
  }
  return stats;
}

/* Спрос радаров: какие профессии в каких странах кто-то ищет. Отсюда — запросы к госслужбам. */
export async function demand(db) {
  const r = await db.query(`SELECT DISTINCT c AS country, o AS occ FROM radars, unnest(countries) c, unnest(occupations) o
    WHERE state='active' AND c <> 'WW'`);
  return r.rows;
}

export async function tickGov(db, cfg, { http, embedder, now = Date.now(), log = () => {}, everyMin = 60 }) {
  const stats = { searched: 0, added: 0, skipped: 0 };
  const occs = new Map((await db.query('SELECT key, labels FROM occupations')).rows.map(o => [o.key, o.labels]));
  for (const { country, occ } of await demand(db)) {
    const g = GOV[country];
    if (!g || (g.needs && !cfg.collector.keys[g.needs])) { stats.skipped++; continue; }
    const k = `gov:${country}:${occ}`;
    const last = (await db.query('SELECT v FROM settings WHERE k=$1', [k])).rows[0]?.v?.at || 0;
    if (now - last < everyMin * MIN) continue;
    const labels = occs.get(occ) || {};
    const titles = [...new Set(langsFor([country]).filter(l => l !== 'en' || country === 'US' || country === 'GB').flatMap(l => labels[l] || []).concat(labels.en?.slice(0, 1) || []))];
    try {
      const raws = (await g.search({ titles }, http, cfg.collector.keys)).map(x => ({ ...x, source: g.id, sourceRank: g.rank, occupationHint: occ }));
      const res = await upsertJobs(db, cfg, embedder, raws);
      stats.searched++; stats.added += res.added;
      await db.query(`INSERT INTO settings(k, v) VALUES ($1,$2) ON CONFLICT (k) DO UPDATE SET v=EXCLUDED.v, updated_at=now()`, [k, JSON.stringify({ at: now, n: raws.length })]);
    } catch (e) { log('gov', country, occ, e.message); }
  }
  return stats;
}

export { sweep };
