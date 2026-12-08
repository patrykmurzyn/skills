#!/usr/bin/env node
// Record a Chrome trace while wheel-scrolling through a page or section and summarise frame costs.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir, platform } from "node:os";
import { join } from "node:path";

const HELP = `Usage: node scripts/scroll-trace.mjs --url URL [options]

Wheel-scrolls down through --selector (or the whole page) and back up while recording a
Chrome trace through CDP, then prints one JSON summary line and writes it to --out.

Read frameCost (main-thread BeginMainFrame per frame), not rafDelta: requestAnimationFrame
deltas are capped by vsync and hide 10-20 ms frames.

Options:
  --url URL          Page to profile (start the dev server first).
  --selector SEL     Section to scroll through (default: whole page, top to bottom).
  --label NAME       Name for the output files (default "run").
  --out DIR          Folder for <label>.json (and <label>.trace.json with --keep). Default ./perf.
  --cpu N            CPU throttling factor (default 4; also try 6).
  --dpr N            Device pixel ratio (default 2).
  --viewport WxH     Default 1440x900.
  --hz N             Wheel event cadence (default 60; 120 imitates a fast trackpad).
  --seconds S        Duration of each direction (default 2.6).
  --uncapped         Disable vsync and the frame-rate limit to expose real per-frame cost.
  --pointer away     Keep the cursor in a corner instead of the centre (hover effects off).
  --keep             Also write the raw trace (open it in DevTools Performance).
  -h, --help         Show this help.

Examples:
  node scripts/scroll-trace.mjs --url http://localhost:4321/ --selector "#carousel" --label carousel-before --cpu 6
  node scripts/scroll-trace.mjs --url http://localhost:4321/ --label page-uncapped --uncapped

Exit codes: 0 summary written, 1 page errors during the run (still summarised), 2 bad arguments.`;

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

const argv = process.argv.slice(2);
if (!argv.length || argv.includes("-h") || argv.includes("--help")) { console.log(HELP); process.exit(argv.length ? 0 : 2); }
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i < 0 ? d : argv[i + 1]; };
const flag = (k) => argv.includes(`--${k}`);
const url = opt("url");
if (!url) { console.error("Error: --url is required. Run with --help."); process.exit(2); }
const label = opt("label", "run"), outDir = opt("out", "perf");
const cpu = Number(opt("cpu", 4)), dpr = Number(opt("dpr", 2)), hz = Number(opt("hz", 60));
const [w, h] = opt("viewport", "1440x900").split("x").map(Number);
const sel = opt("selector");
mkdirSync(outDir, { recursive: true });

const args = ["--ignore-gpu-blocklist", "--enable-gpu"];
if (platform() === "darwin") args.push("--use-angle=metal");
if (flag("uncapped")) args.push("--disable-gpu-vsync", "--disable-frame-rate-limit");
const { chromium } = loadPlaywright();
const browser = await chromium.launch({ channel: "chromium", args });
const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
await page.goto(url, { waitUntil: "load" });
await page.waitForTimeout(2500);

const { start, dist } = await page.evaluate(([s, vh]) => {
  if (!s) return { start: 0, dist: document.documentElement.scrollHeight - vh };
  const el = document.querySelector(s);
  if (!el) return { start: -1, dist: 0 };
  const top = el.getBoundingClientRect().top + scrollY;
  return { start: Math.max(0, top - vh * 0.7), dist: el.offsetHeight + vh * 0.9 };
}, [sel, h]);
if (start < 0) { console.error(`Error: selector not found: ${sel}`); await browser.close(); process.exit(2); }
await page.evaluate((y) => window.scrollTo(0, y), start);
await page.waitForTimeout(1500);
const away = opt("pointer") === "away";
const mx = away ? 4 : w / 2, my = away ? 4 : h / 2;
await page.mouse.move(mx, my);

const cdp = await ctx.newCDPSession(page);
if (cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
await page.evaluate(() => { window.__ft = []; let last = performance.now(); const f = (n) => { window.__ft.push(n - last); last = n; window.__raf = requestAnimationFrame(f); }; window.__raf = requestAnimationFrame(f); });
await cdp.send("Tracing.start", { transferMode: "ReturnAsStream", traceConfig: {
  includedCategories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "disabled-by-default-devtools.timeline.frame", "benchmark", "toplevel", "viz", "gpu"],
  recordMode: "recordAsMuchAsPossible" } });
await page.waitForTimeout(200);

const steps = Math.round((Number(opt("seconds", 2.6)) * 1000) / (1000 / hz));
for (const sign of [1, -1]) {
  const base = Date.now();
  for (let i = 0; i < steps; i++) {
    cdp.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: mx, y: my, deltaX: 0, deltaY: (sign * dist) / steps }).catch(() => {});
    const wait = base + (i + 1) * (1000 / hz) - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  }
  await page.waitForTimeout(700);
}

const done = new Promise((r) => cdp.once("Tracing.tracingComplete", r));
await cdp.send("Tracing.end");
const { stream } = await done;
// Parse the trace as it streams: a whole-page uncapped trace exceeds V8's maximum string length.
// Chrome writes one event per line; keep only the fields the summary needs.
const keepPath = flag("keep") ? join(outDir, `${label}.trace.json`) : null;
if (keepPath) writeFileSync(keepPath, "");
const events = [];
const take = (raw) => {
  let line = raw.trim();
  if (line.startsWith('{"traceEvents":[')) line = line.slice(16);
  if (line.endsWith(",")) line = line.slice(0, -1);
  if (line.endsWith("]}")) line = line.slice(0, -2);
  if (!line.startsWith("{")) return;
  try {
    const e = JSON.parse(line);
    if (e.ph === "M" || e.ph === "X") events.push({ ph: e.ph, name: e.name, pid: e.pid, tid: e.tid, dur: e.dur, args: e.ph === "M" ? e.args : undefined });
  } catch { /* partial or non-event line */ }
};
let carry = "";
for (;;) {
  const c = await cdp.send("IO.read", { handle: stream });
  const text = c.base64Encoded ? Buffer.from(c.data, "base64").toString() : c.data;
  if (keepPath) appendFileSync(keepPath, text);
  const lines = (carry + text).split("\n");
  carry = lines.pop();
  for (const l of lines) take(l);
  if (c.eof) break;
}
take(carry);
await cdp.send("IO.close", { handle: stream });
const ft = await page.evaluate(() => { cancelAnimationFrame(window.__raf); return window.__ft.slice(2); });
const nodes = await page.evaluate((s) => (s ? document.querySelector(s) : document).querySelectorAll("*").length, sel);
await browser.close();

if (!events.length) { console.error("Error: the trace had no parsable events. Re-run with --keep and open the file in DevTools."); process.exit(1); }
const threads = new Map(), procs = new Map();
for (const e of events) if (e.ph === "M") { if (e.name === "thread_name") threads.set(`${e.pid}:${e.tid}`, e.args.name); if (e.name === "process_name") procs.set(e.pid, e.args.name); }
const counts = new Map();
for (const e of events) { const k = `${e.pid}:${e.tid}`; if (threads.get(k) === "CrRendererMain") counts.set(k, (counts.get(k) ?? 0) + 1); }
const mainKey = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
const main = events.filter((e) => `${e.pid}:${e.tid}` === mainKey && e.ph === "X" && e.dur);
const r1 = (x) => Math.round(x * 10) / 10;
const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return r1(s[Math.min(s.length - 1, Math.floor(s.length * p))]); };
const ms = (names) => r1(main.filter((e) => names.includes(e.name)).reduce((a, e) => a + e.dur, 0) / 1000);
const n = (name) => main.filter((e) => e.name === name).length;
const bmf = main.filter((e) => e.name === "ProxyMain::BeginMainFrame").map((e) => e.dur / 1000);
const gpuPids = new Set([...procs].filter(([, v]) => /GPU/i.test(v)).map(([k]) => k));
const gpuMs = events.filter((e) => gpuPids.has(e.pid) && e.ph === "X" && e.dur && e.name === "ThreadControllerImpl::RunTask"
  && /CrGpuMain|VizCompositorThread/.test(threads.get(`${e.pid}:${e.tid}`) ?? "")).reduce((a, e) => a + e.dur, 0) / 1000;
const budget = 1000 / 60;

const summary = {
  label, url, selector: sel ?? "page", cpu, dpr, hz, uncapped: flag("uncapped"),
  frameCost: { frames: bmf.length, p50: pct(bmf, 0.5), p95: pct(bmf, 0.95), p99: pct(bmf, 0.99), max: r1(Math.max(0, ...bmf)), over8_3ms: bmf.filter((d) => d > 8.33).length, over16_7ms: bmf.filter((d) => d > budget).length },
  rafDelta: { p50: pct(ft, 0.5), p95: pct(ft, 0.95), max: r1(Math.max(0, ...ft)), droppedAt60: ft.reduce((a, d) => a + Math.max(0, Math.round(d / budget) - 1), 0) },
  mainMs: { script: ms(["FunctionCall", "FireAnimationFrame", "EvaluateScript", "TimerFire", "EventDispatch"]), style: ms(["UpdateLayoutTree"]), layout: ms(["Layout"]), prePaint: ms(["PrePaint"]), paint: ms(["Paint"]), layerize: ms(["Layerize", "UpdateLayer"]), decode: ms(["Decode Image", "ImageDecodeTask"]) },
  counts: { styleRecalcs: n("UpdateLayoutTree"), layouts: n("Layout"), paints: n("Paint"), longTasks: main.filter((e) => e.name === "ThreadControllerImpl::RunTask" && e.dur > 50000).length, domNodes: nodes },
  gpuMsPerFrame: r1(gpuMs / Math.max(1, bmf.length)),
  errors,
};
writeFileSync(join(outDir, `${label}.json`), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary));
process.exit(errors.length ? 1 : 0);
