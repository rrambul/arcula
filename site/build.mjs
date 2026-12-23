// Builds the landing page into site/dist: one template, one strings file per language.
// No dependencies: run `node site/build.mjs` (Node 22.18 or later, for the TypeScript import).
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { markTree, toSvgString } from "../apps/web/src/lib/brand/mark.ts";

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, "dist");
const template = readFileSync(join(here, "src/template.html"), "utf8");
const version = JSON.parse(readFileSync(join(here, "../apps/web/package.json"), "utf8")).version;

// The mark comes from the app's own geometry (docs/BRAND.md: never redraw it).
const mark = (size, idPrefix, body = "#15171C", accent = "#2D3AAE") =>
  toSvgString(markTree({ size, body, accent, idPrefix })).replace(
    "<svg ",
    '<svg aria-hidden="true" focusable="false" ',
  );
const tile = (() => {
  const inner = toSvgString(
    markTree({ size: 32, body: "#F7F6F3", accent: "#9AA3FF", idPrefix: "fav" }),
  )
    .replace(/^<svg[^>]*>/, "")
    .replace(/<\/svg>$/, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#15171C"/>${inner}</svg>`;
})();

const shared = {
  version,
  repo: "https://github.com/rrambul/arcula",
  markNav: mark(32, "mk-nav"),
  markBox: mark(48, "mk-box"),
  markFoot: mark(24, "mk-foot"),
};

function render(lang) {
  const strings = JSON.parse(readFileSync(join(here, `src/${lang}.json`), "utf8"));
  const values = { ...shared, ...strings };
  const out = template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`site/src/${lang}.json has no "${key}"`);
    return values[key];
  });
  const leftover = out.match(/\{\{\w+\}\}/);
  if (leftover) throw new Error(`unfilled ${leftover[0]} in ${lang}`);
  return out;
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, "pt"), { recursive: true });
cpSync(join(here, "assets"), join(dist, "assets"), { recursive: true });
writeFileSync(join(dist, "assets/favicon.svg"), tile);
writeFileSync(join(dist, "index.html"), render("en"));
writeFileSync(join(dist, "pt/index.html"), render("pt"));
writeFileSync(join(dist, ".nojekyll"), "");
console.log(`site/dist built for ${version}`);
