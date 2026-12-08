/* Применить миграции к базе из DATABASE_URL и заполнить справочник профессий. */
import { loadConfig } from '../src/config.js';
import { openDb, migrate } from '../src/db/index.js';
import { seedOccupations } from '../src/occupations/classify.js';
const cfg = loadConfig();
const db = await openDb(cfg.databaseUrl);
await migrate(db);
await seedOccupations(db);
console.log('Миграции применены');
await db.close();
