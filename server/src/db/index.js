/* Доступ к базе. В проде PostgreSQL через pg, в тестах тот же SQL в PGlite (Postgres в WebAssembly).
   Наружу два метода: query(sql, params) и tx(fn) — транзакция, внутри которой тот же query. */
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
export const MIGRATIONS = path.join(here, '../../db/migrations');

export async function openDb(url) {
  if (!url || url.startsWith('pglite:')) {
    const { PGlite } = await import('@electric-sql/pglite');
    const dir = url ? url.slice('pglite:'.length) : '';
    const lite = dir ? new PGlite(dir) : new PGlite();
    await lite.waitReady;
    let chain = Promise.resolve();
    /* PGlite однопоточный: транзакции выстраиваем в очередь, как это сделал бы пул из одного соединения */
    const serial = fn => { const r = chain.then(fn, fn); chain = r.catch(() => {}); return r; };
    const wrap = q => ({ query: (sql, params) => q.query(sql, params) });
    return {
      kind: 'pglite',
      query: (sql, params) => serial(() => lite.query(sql, params)),
      tx: fn => serial(() => lite.transaction(t => fn(wrap(t)))),
      close: () => lite.close(),
    };
  }
  const pg = (await import('pg')).default;
  pg.types.setTypeParser(20, v => Number(v)); /* bigint → number: суммы монет помещаются */
  const pool = new pg.Pool({ connectionString: url, max: Number(process.env.PG_POOL || 10) });
  return {
    kind: 'pg',
    query: (sql, params) => pool.query(sql, params),
    async tx(fn) {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        const r = await fn({ query: (s, p) => c.query(s, p) });
        await c.query('COMMIT');
        return r;
      } catch (e) {
        await c.query('ROLLBACK').catch(() => {});
        throw e;
      } finally { c.release(); }
    },
    close: () => pool.end(),
  };
}

export async function migrate(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, at timestamptz NOT NULL DEFAULT now())`);
  const done = new Set((await db.query('SELECT name FROM schema_migrations')).rows.map(r => r.name));
  const files = (await readdir(MIGRATIONS)).filter(f => f.endsWith('.sql')).sort();
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = await readFile(path.join(MIGRATIONS, f), 'utf8');
    await db.tx(async t => {
      if (db.kind === 'pglite') { for (const s of splitSql(sql)) await t.query(s); }
      else await t.query(sql);
      await t.query('INSERT INTO schema_migrations(name) VALUES ($1)', [f]);
    });
  }
}

/* PGlite.query принимает одну команду: режем файл миграции по «;» в конце строки, вне $$-блоков */
function splitSql(sql) {
  const out = []; let cur = ''; let inDollar = false;
  for (const line of sql.split('\n')) {
    if (/^\s*--/.test(line)) continue;
    const n = (line.match(/\$\$/g) || []).length;
    if (n % 2) inDollar = !inDollar;
    cur += line + '\n';
    if (!inDollar && /;\s*$/.test(line)) { if (cur.trim()) out.push(cur.trim()); cur = ''; }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
