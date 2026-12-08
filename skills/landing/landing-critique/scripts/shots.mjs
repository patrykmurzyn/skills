#!/usr/bin/env node
// Screenshot a running page per viewport and per section, and report what breaks.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir, platform } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const HELP = `Usage: node scripts/shots.mjs --url URL --out DIR [options]

Captures the first fold, every section and viewport-by-viewport scroll frames at each
viewport, then writes DIR/report.json (console errors, failed requests, horizontal
overflow, page length in viewports) and prints a one-line summary per viewport.

Options:
  --url URL             Page to capture (start the dev server first).
  --out DIR             Output folder (created).
  --viewports LIST      Comma list of presets or WxH: desktop=1440x900, laptop=1280x720,
                        tablet=820x1180, mobile=390x844. Default: desktop,mobile.
  --dpr N               Device pixel ratio (default 1; use 2 for close-ups).
  --sections SEL|auto|none
                        CSS selectors (comma list) or "auto" = every section[id] (default).
  --scroll-frames       Also save one frame per viewport height while scrolling down.
  --reduced             Emulate prefers-reduced-motion: reduce.
  --wait MS             Settle time after load and after each scroll (default 1200).
  --sheet               Also write DIR/sheet-<viewport>.png, a contact sheet of the shots.
  -h, --help            Show this help.

Examples:
  node scripts/shots.mjs --url http://localhost:4321/ --out run/shots/round-1
  node scripts/shots.mjs --url http://localhost:4321/ --out run/shots/mobile --viewports mobile --reduced --sheet

Exit codes: 0 captured, 1 page errors or failed requests found (see report.json), 2 bad arguments.
Playwright is installed once into ~/.cache/landing-skills (override with LANDING_TOOLS_DIR).`;

const PW_VERSION = "1.65.1";
function loadPlaywright() {
  const base = process.env.LANDING_TOOLS_DIR ||
    join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "landing-skills", `playwright-${PW_VERSION}`);
  if (!existsSync(join(base, "node_modules", "playwright"))) {
    mkdirSync(base, { recursive: true });
    console.error(`Installing playwright@${PW_VERSION} into ${base} (one time)...`);
    execFileSync("npm", ["install", "--silent", "--no-audit", "--no-fund", "--prefix", base, `playwright@${PW_VERSION}`], { stdio: ["ignore", "ignore", "inherit"] });
    execFileSync(join(base, "node_modules", ".bin", "playwright"), ["install", "chromium"], { stdio: ["ignore", "ignore", "inherit"] });
  }
  return createRequire(join(base, "package.json"))("playwright");
}
function gpuArgs() {
  const a = ["--ignore-gpu-blocklist", "--enable-gpu"];
  if (platform() === "darwin") a.push("--use-angle=metal");
  return a;
}

const argv = process.argv.slice(2);
if (!argv.length || argv.includes("-h") || argv.includes("--help")) { console.log(HELP); process.exit(argv.length ? 0 : 2); }
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i < 0 ? d : argv[i + 1]; };
const flag = (k) => argv.includes(`--${k}`);
const url = opt("url");
const out = opt("out");
if (!url || !out) { console.error("Error: --url and --out are required. Run with --help."); process.exit(2); }
const PRESETS = { desktop: [1440, 900], laptop: [1280, 720], tablet: [820, 1180], mobile: [390, 844] };
const viewports = opt("viewports", "desktop,mobile").split(",").map((v) => {
  const m = PRESETS[v] ?? v.match(/^(\d+)x(\d+)$/)?.slice(1).map(Number);
  if (!m) { console.error(`Error: unknown viewport '${v}'. Use a preset or WxH.`); process.exit(2); }
  return { name: PRESETS[v] ? v : v, w: m[0], h: m[1] };
});
const dpr = Number(opt("dpr", 1));
const wait = Number(opt("wait", 1200));
const sectionsOpt = opt("sections", "auto");
mkdirSync(out, { recursive: true });

const { chromium } = loadPlaywright();
const browser = await chromium.launch({ channel: "chromium", args: gpuArgs() });
const report = { url, viewports: [] };
let bad = false;

for (const vp of viewports) {
  const ctx = await browser.newContext({
    viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: dpr,
    isMobile: vp.w < 600, hasTouch: vp.w < 600,
    reducedMotion: flag("reduced") ? "reduce" : "no-preference",
  });
  const page = await ctx.newPage();
  const issues = { consoleErrors: [], pageErrors: [], failedRequests: [] };
  page.on("console", (m) => { if (m.type() === "error") issues.consoleErrors.push(m.text().slice(0, 300)); });
  page.on("pageerror", (e) => issues.pageErrors.push(String(e).slice(0, 300)));
  page.on("requestfailed", (r) => issues.failedRequests.push(`${r.failure()?.errorText} ${r.url()}`));
  page.on("response", (r) => { if (r.status() >= 400) issues.failedRequests.push(`${r.status()} ${r.url()}`); });

  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(wait);
  const files = [];
  const shot = async (name) => { const f = join(out, `${vp.name}-${name}.png`); await page.screenshot({ path: f }); files.push(f); };
  await shot("00-fold");

  const sels = sectionsOpt === "none" ? [] : sectionsOpt === "auto"
    ? await page.$$eval("section[id]", (els) => els.map((e) => `#${CSS.escape(e.id)}`))
    : sectionsOpt.split(",");
  let i = 1;
  for (const sel of sels) {
    const found = await page.evaluate((s) => {
      const el = document.querySelector(s); if (!el) return false;
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY); return true;
    }, sel);
    if (!found) { issues.consoleErrors.push(`shots: selector not found ${sel}`); continue; }
    await page.waitForTimeout(wait);
    await shot(`${String(i++).padStart(2, "0")}-${sel.replace(/[^a-z0-9-]+/gi, "")}`);
  }

  if (flag("scroll-frames")) {
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0, n = 0; y < total; y += vp.h, n++) {
      await page.evaluate((yy) => window.scrollTo(0, yy), y);
      await page.waitForTimeout(Math.min(wait, 600));
      await shot(`scroll-${String(n).padStart(3, "0")}`);
    }
  }

  const metrics = await page.evaluate(() => ({
    pageHeightViewports: Math.round((document.documentElement.scrollHeight / innerHeight) * 10) / 10,
    horizontalOverflowPx: Math.max(0, document.documentElement.scrollWidth - innerWidth),
    images: performance.getEntriesByType("resource").filter((r) => r.initiatorType === "img" || /\.(png|jpe?g|webp|avif|svg)(\?|$)/.test(r.name)).length,
    transferKB: Math.round(performance.getEntriesByType("resource").reduce((a, r) => a + (r.transferSize || 0), 0) / 1024),
  }));
  await ctx.close();

  if (flag("sheet") && files.length) {
    const html = join(out, `.sheet-${vp.name}.html`);
    writeFileSync(html, `<body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:8px">${
      files.map((f) => `<figure style="margin:0"><img src="${pathToFileURL(resolve(f))}" style="width:100%;display:block"><figcaption style="color:#ccc;font:12px monospace">${f.split("/").pop()}</figcaption></figure>`).join("")}</body>`);
    const sp = await browser.newPage({ viewport: { width: 1600, height: 100 } });
    await sp.goto(pathToFileURL(resolve(html)).href);
    await sp.waitForTimeout(500);
    await sp.screenshot({ path: join(out, `sheet-${vp.name}.png`), fullPage: true });
    await sp.close();
  }

  const vpReport = { viewport: `${vp.name} ${vp.w}x${vp.h}@${dpr}`, ...metrics, ...issues, files: files.length };
  report.viewports.push(vpReport);
  if (issues.pageErrors.length || issues.consoleErrors.length || issues.failedRequests.length || metrics.horizontalOverflowPx) bad = true;
  console.log(`${vpReport.viewport}: ${files.length} shots, ${metrics.pageHeightViewports} viewports tall, overflow ${metrics.horizontalOverflowPx}px, ` +
    `${issues.consoleErrors.length} console errors, ${issues.pageErrors.length} page errors, ${issues.failedRequests.length} failed requests`);
}
await browser.close();
writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2));
process.exit(bad ? 1 : 0);
