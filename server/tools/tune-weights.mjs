/* Подстройка весов оценки по реакциям за 30 дней. Без --apply только показывает предложение. */
import { loadConfig } from '../src/config.js';
import { openDb } from '../src/db/index.js';
import { tuneWeights } from '../src/match/tune.js';
const db = await openDb(loadConfig().databaseUrl);
console.log(await tuneWeights(db, { apply: process.argv.includes('--apply') }));
await db.close();
