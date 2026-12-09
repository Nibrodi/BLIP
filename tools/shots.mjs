// Сверка скриншотами: снимает одни и те же экраны у двух сборок и показывает, какие поменялись.
// Запуск: node tools/shots.mjs --base <старый index.html> [--new dist/index.html] --part <часть> [--out <папка>]
//   --base  то, что сейчас на сайте (обычно /mnt/project-files/radar/index.html)
//   --part  часть, которую ты правил: radar, found, job, magic, profile, resume (можно через запятую)
// Итог: отчёт report.html в папке --out, список изменившихся экранов и код выхода 1,
// если поменялись экраны чужих частей. Тогда правку на основной Блип без Катерины не выпускаем.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from "node:fs";
import { dirname, join, resolve, basename } from "node:path";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "..");
const BASE = arg("base"), NEW = arg("new", join(ROOT, "dist/index.html"));
const PARTS = (arg("part", "") || "").split(",").map((s) => s.trim()).filter(Boolean);
const OUT = arg("out", "/tmp/shots-" + Date.now());
if (!BASE || !existsSync(BASE)) { console.error("Нужен --base: путь к index.html, который сейчас на сайте"); process.exit(2); }

// экраны: часть, имя, вкладка, действие
const SCREENS = [
  ["radar", "радар", "radar", null],
  ["radar", "расписание", "radar", "[data-sheet=schedule]"],
  ["radar", "должности", "radar", "[data-sheet=roles]"],
  ["radar", "страны", "radar", "[data-sheet=countries]"],
  ["radar", "новый радар", "radar", "[data-newradar], .rtab.add"],
  ["found", "найдено", "found", null],
  ["found", "фильтры", "found", "@phone [data-sheet=filters]"],
  ["found", "свайпы", "found", "[data-lay=swipe]"],
  ["job", "вакансия", "found", "[data-open]"],
  ["magic", "магия", "magic", null],
  ["magic", "магия ниже", "magic", "@scroll section.mcard.zod"],
  ["profile", "профиль", "radar", "#meBtn"],
  ["profile", "монетки", "radar", "#coinsBtn"],
  ["resume", "резюме", "radar", "[data-sheet=resume]"],
];
const VIEWS = [["компьютер", { viewport: { width: 1440, height: 900 } }], ["телефон", devices["iPhone 13"]]];

// одинаковые часы, случайность и без анимаций: иначе каждый снимок разный
const FREEZE = () => {
  const T = Date.parse("2026-12-09T09:00:00+03:00"), _D = Date;
  class D extends _D { constructor(...a) { super(...(a.length ? a : [T])); } static now() { return T; } }
  globalThis.Date = D;
  let s = 42; Math.random = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
const CALM = "*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important;caret-color:transparent!important}.toast,.uni{display:none!important}";

function serve(file, port) {
  const dir = dirname(file), name = basename(file);
  return createServer((q, r) => {
    let p = decodeURIComponent(q.url.split("?")[0]); if (p === "/") p = "/" + name;
    const f = p === "/index.html" ? file : join(dir, p);
    let d; try { d = readFileSync(existsSync(f) ? f : join(ROOT, "dist", p)); } catch { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { "content-type": f.endsWith(".json") ? "application/json" : "text/html; charset=utf-8" }); r.end(d);
  }).listen(port);
}

async function shoot(browser, port, tag) {
  const out = {};
  for (const [vname, vopt] of VIEWS) for (const [part, name, tab, act] of SCREENS) {
    const phone = vname === "телефон";
    if (act && act.startsWith("@phone") && !phone) continue;
    const ctx = await browser.newContext(vopt), pg = await ctx.newPage();
    await pg.addInitScript(FREEZE);
    await pg.addInitScript((t) => { if (!sessionStorage.x) { localStorage.clear(); localStorage.setItem("jr-ui", JSON.stringify({ tab: t })); sessionStorage.x = 1; } }, tab);
    await pg.goto(`http://localhost:${port}/index.html`); await pg.waitForTimeout(1200);
    if (act) {
      const a = act.replace(/^@\w+ /, "");
      if (act.startsWith("@scroll")) await pg.locator(a).first().scrollIntoViewIfNeeded().catch(() => {});
      else await pg.locator(a).first().click({ timeout: 3000 }).catch(() => {});
      await pg.waitForTimeout(700);
    }
    await pg.addStyleTag({ content: CALM }); await pg.waitForTimeout(150);
    const f = join(OUT, `${tag}-${vname}-${name}.png`.replace(/\s+/g, "_"));
    await pg.screenshot({ path: f });
    out[`${vname} · ${name}`] = { part, f };
    await ctx.close();
  }
  return out;
}

async function diff(browser, a, b) {
  const pg = await browser.newPage();
  const r = await pg.evaluate(async ([x, y]) => {
    const load = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = s; });
    const [A, B] = await Promise.all([load(x), load(y)]);
    if (A.width !== B.width || A.height !== B.height) return 1;
    const c = document.createElement("canvas"); c.width = A.width; c.height = A.height; const g = c.getContext("2d");
    g.drawImage(A, 0, 0); const da = g.getImageData(0, 0, c.width, c.height).data;
    g.clearRect(0, 0, c.width, c.height); g.drawImage(B, 0, 0); const db = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let k = 0; k < da.length; k += 4) if (Math.abs(da[k] - db[k]) + Math.abs(da[k + 1] - db[k + 1]) + Math.abs(da[k + 2] - db[k + 2]) > 60) n++;
    return n / (c.width * c.height);
  }, [a, b].map((f) => "data:image/png;base64," + readFileSync(f).toString("base64")));
  await pg.close(); return r;
}

mkdirSync(OUT, { recursive: true });
const s1 = serve(resolve(BASE), 8391), s2 = serve(resolve(NEW), 8392);
const browser = await chromium.launch();
const before = await shoot(browser, 8391, "было"), after = await shoot(browser, 8392, "стало");
const rows = [];
for (const k of Object.keys(after)) {
  const r = await diff(browser, before[k].f, after[k].f);
  if (r > 0.002) rows.push({ screen: k, part: after[k].part, changed: +(r * 100).toFixed(1), was: basename(before[k].f), now: basename(after[k].f) });
}
await browser.close(); s1.close(); s2.close();

const outside = PARTS.length ? rows.filter((x) => !PARTS.includes(x.part)) : rows;
writeFileSync(join(OUT, "report.html"), `<!doctype html><meta charset="utf-8"><title>Сверка</title><style>body{font:14px system-ui;background:#111;color:#eee;margin:24px}h2{margin:32px 0 8px}.p{display:flex;gap:12px}.p img{max-width:48vw;border:1px solid #333}.o{color:#ff8a8a}</style>
<h1>Сверка: ${rows.length ? rows.length + " экранов поменялось" : "ничего не поменялось"}</h1><p>Правили: ${PARTS.join(", ") || "не указано"}</p>
${rows.map((x) => `<h2 class="${PARTS.includes(x.part) ? "" : "o"}">${x.screen} (${x.part}), ${x.changed}%</h2><div class="p"><img src="${x.was}"><img src="${x.now}"></div>`).join("")}`);
console.log(JSON.stringify({ report: join(OUT, "report.html"), changed: rows.map((x) => `${x.screen} [${x.part}] ${x.changed}%`), outside: outside.map((x) => x.screen) }, null, 1));
process.exit(outside.length ? 1 : 0);
