// Сборка Блипа: склеивает зоны из src/ в один файл dist/index.html (его и публикуем как артефакт).
// Запуск: node build.mjs        Следить за правками: node build.mjs --watch
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, watch } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const SRC = join(ROOT, "src");

// Порядок важен: CSS ниже по списку перебивает CSS выше.
export const CSS = ["tokens", "shell", "ui", "radar", "game", "found", "job", "resume", "profile", "magic", "onboarding", "system", "adaptive"];

// JS склеивается в один блок { ... }: все файлы видят функции и переменные друг друга.
// Порядок важен только для кода, который выполняется сразу (state первым, main последним).
export const JS = [
  "state", "ui/faces", "data/jobs", "data/sheet-sync", "data/waves", "data/live",
  "ui/icons", "ui/sheets", "economy", "app",
  "radar/radar", "radar/radars", "radar/skins", "radar/tooltip", "radar/search-settings", "radar/schedule", "radar/scan",
  "found/found", "found/filters", "found/swipe",
  "job/job",
  "resume/resume", "resume/files", "resume/review",
  "profile/profile", "magic/magic", "onboarding", "game/games", "ui/mobile",
  "events", "main",
];

const read = (p) => readFileSync(join(SRC, p), "utf8");

export function build() {
  const css = CSS.map((f) => read(`css/${f}.css`)).join("");
  const js = JS.map((f) => read(`js/${f}.js`)).join("");
  const html = read("index.html")
    .replace("<!-- @CSS -->\n", () => css)
    .replace("<!-- @JS -->\n", () => js);
  mkdirSync(join(ROOT, "dist"), { recursive: true });
  writeFileSync(join(ROOT, "dist/index.html"), html);
  copyFileSync(join(ROOT, "data/jobs.json"), join(ROOT, "dist/jobs.json"));
  console.log(`dist/index.html собран: ${(html.length / 1024).toFixed(1)} КБ`);
  buildLegal();
}

// Документы для домена: src/legal/*.html оборачиваются в _layout.html, реквизиты берутся из details.json.
// Пустой реквизит показывается на странице жёлтой пометкой, пока его не заполнят.
const LEGAL_LABELS = {
  operator: "ФИО или название", operator_form: "самозанятая / ИП / ООО", inn: "ИНН", ogrn: "ОГРНИП или ОГРН",
  address: "адрес", email: "почта поддержки", domain: "домен", bot: "@бот", ai_provider: "какая нейросеть",
  hosting: "хостинг в РФ", edition: "дата редакции", age: "возраст",
};
export function buildLegal() {
  const dir = join(SRC, "legal"), out = join(ROOT, "dist/legal");
  const d = JSON.parse(read("legal/details.json"));
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const todo = (k) => `<mark class="todo">[${LEGAL_LABELS[k]}]</mark>`;
  const v = {};
  for (const k of Object.keys(LEGAL_LABELS)) v[k] = d[k] ? esc(d[k]) : todo(k);
  v.email_link = d.email ? `<a href="mailto:${esc(d.email)}">${esc(d.email)}</a>` : todo("email");
  const bot = String(d.bot || "").replace(/^@/, "");
  v.bot_link = bot ? `<a href="https://t.me/${esc(bot)}">@${esc(bot)}</a>` : todo("bot");
  v.bot = bot ? v.bot_link : todo("bot");
  v.domain = d.domain ? `<a href="https://${esc(d.domain)}">${esc(d.domain)}</a>` : todo("domain");
  v.operator_line = `© ${new Date().getFullYear()} ${v.operator_form} ${v.operator}, ИНН ${v.inn}`;
  const missing = ["operator", "operator_form", "inn", "address", "email", "domain", "bot", "ai_provider", "hosting"].filter((k) => !d[k]);
  v.draft = missing.length ? `<p class="draft">Черновик: не заполнены реквизиты (${missing.map((k) => LEGAL_LABELS[k]).join(", ")}). Перед публикацией покажите документы юристу.</p>` : "";
  const fill = (t) => t.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in v ? v[k] : m));
  const layout = read("legal/_layout.html");
  mkdirSync(out, { recursive: true });
  copyFileSync(join(dir, "legal.css"), join(out, "legal.css"));
  const pages = readdirSync(dir).filter((f) => f.endsWith(".html") && !f.startsWith("_"));
  for (const f of pages) {
    const src = read(`legal/${f}`);
    const head = src.match(/^<!-- title: (.*?) \| description: (.*?) -->\n/);
    if (!head) throw new Error(`src/legal/${f}: первая строка должна быть <!-- title: … | description: … -->`);
    const page = layout.replace("{{title}}", head[1]).replace("{{description}}", head[2]).replace("{{body}}", () => src.slice(head[0].length));
    const html = fill(page);
    if (/\{\{\w+\}\}/.test(html)) throw new Error(`src/legal/${f}: неизвестная подстановка ${html.match(/\{\{\w+\}\}/)[0]}`);
    writeFileSync(join(out, f), html);
  }
  console.log(`dist/legal: ${pages.length} страниц` + (missing.length ? `, не заполнено: ${missing.join(", ")}` : ""));
}

build();
if (process.argv.includes("--watch")) {
  let t;
  watch(SRC, { recursive: true }, () => { clearTimeout(t); t = setTimeout(build, 100); });
  watch(join(ROOT, "data"), () => { clearTimeout(t); t = setTimeout(build, 100); });
  console.log("Слежу за src/ и data/ …");
}
