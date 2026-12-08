/* Коды ESCO для справочника профессий. Скачай «ESCO dataset — classification» (CSV, английский) с
   https://esco.ec.europa.eu/en/use-esco/download и укажи путь к occupations_en.csv:
     node tools/import-esco.mjs ~/Downloads/occupations_en.csv
   Скрипт сопоставляет наши профессии с ESCO по английскому названию (preferredLabel и altLabels)
   и записывает esco_uri и группу ISCO. Наши ключи и переводы не меняются. */
import { readFile } from 'node:fs/promises';
import { loadConfig } from '../src/config.js';
import { openDb, migrate } from '../src/db/index.js';
import { seedOccupations } from '../src/occupations/classify.js';
import { normTitle } from '../src/catalog/normalize.js';

const file = process.argv[2];
if (!file) { console.error('Нужен путь к occupations_en.csv'); process.exit(1); }
function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; } else if (c !== '\r') cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
const [head, ...rows] = parseCsv(await readFile(file, 'utf8'));
const col = n => head.indexOf(n);
const byLabel = new Map();
for (const r of rows) {
  const uri = r[col('conceptUri')], isco = r[col('iscoGroup')];
  for (const l of [r[col('preferredLabel')], ...String(r[col('altLabels')] || '').split('\n')]) if (l) byLabel.set(normTitle(l), { uri, isco });
}
const cfg = loadConfig();
const db = await openDb(cfg.databaseUrl);
await migrate(db); await seedOccupations(db);
let hit = 0;
for (const o of (await db.query('SELECT key, labels FROM occupations')).rows) {
  const m = (o.labels.en || []).map(l => byLabel.get(normTitle(l))).find(Boolean);
  if (m) { hit++; await db.query('UPDATE occupations SET esco_uri=$2, isco=COALESCE(isco, $3) WHERE key=$1', [o.key, m.uri, m.isco]); }
  else console.log('нет в ESCO:', o.key);
}
console.log(`Сопоставлено ${hit} профессий`);
await db.close();
