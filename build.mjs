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
  // картинки скинов: src/img → dist/img (публикуются файлами img/sk-*.webp рядом с index.html)
  mkdirSync(join(ROOT, "dist/img"), { recursive: true });
  for (const f of readdirSync(join(SRC, "img"))) copyFileSync(join(SRC, "img", f), join(ROOT, "dist/img", f));
  console.log(`dist/index.html собран: ${(html.length / 1024).toFixed(1)} КБ`);
}

build();
if (process.argv.includes("--watch")) {
  let t;
  watch(SRC, { recursive: true }, () => { clearTimeout(t); t = setTimeout(build, 100); });
  watch(join(ROOT, "data"), () => { clearTimeout(t); t = setTimeout(build, 100); });
  console.log("Слежу за src/ и data/ …");
}
