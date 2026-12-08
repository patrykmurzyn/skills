#!/usr/bin/env node
// Capture a hero over time, across scroll positions or across pointer extremes, plus a contact sheet.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir, platform } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const HELP = `Usage: node scripts/frames.mjs --url URL --out DIR [mode] [options]

Modes (pick one; default --sequence):
  --sequence            Frames over time at one pose: --count N every --interval MS.
  --scroll LIST         One frame per scroll position. Values are fractions of the
                        --track element's scrollable distance (0..1) or px ("1200px").
  --pointer LIST        One frame per pointer position, fractions of the viewport
                        ("0,0.5;1,0.5;0.5,0;0.5,1"). Use it to sweep parallax extremes.

Options:
  --url URL             Page to capture.
  --out DIR             Output folder (created). Always writes DIR/sheet.png.
  --viewport WxH        Default 1440x900.
  --dpr N               Default 2 (the hero is judged at retina density).
  --track SEL           Element whose scroll range --scroll fractions refer to (default: the page).
  --at VALUE            Scroll position for --sequence/--pointer, same units as --scroll.
  --clip SEL            Crop every frame to this element's box (e.g. the canvas or sphere).
  --count N             Frames for --sequence (default 20).
  --interval MS         Spacing for --sequence (default 350).
  --settle MS           Wait after each scroll/pointer move (default 900).
  --query STR           Extra query string appended to --url (e.g. "debug&heroedges").
  -h, --help            Show this help.

Examples:
  node scripts/frames.mjs --url http://localhost:4321/ --out run/shots/seq-forest --at 0.1 --track "#hero"
  node scripts/frames.mjs --url http://localhost:4321/ --out run/shots/scroll --scroll 0,0.1,0.25,0.5,0.75,1 --track "#hero"
  node scripts/frames.mjs --url http://localhost:4321/ --out run/shots/edges --pointer "0,0.5;1,0.5;0.5,0;0.5,1" --query "debug"

Exit codes: 0 captured, 1 page errors (listed on stderr), 2 bad arguments.`;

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
const url0 = opt("url"), out = opt("out");
if (!url0 || !out) { console.error("Error: --url and --out are required. Run with --help."); process.exit(2); }
const q = opt("query", "");
const url = q ? `${url0}${url0.includes("?") ? "&" : "?"}${q}` : url0;
const [w, h] = opt("viewport", "1440x900").split("x").map(Number);
const dpr = Number(opt("dpr", 2));
const settle = Number(opt("settle", 900));
const track = opt("track");
const clipSel = opt("clip");
mkdirSync(out, { recursive: true });

const { chromium } = loadPlaywright();
const browser = await chromium.launch({ channel: "chromium", args: gpuArgs() });
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.goto(url, { waitUntil: "load" });
await page.waitForTimeout(1500);

async function scrollTo(value) {
  if (value == null) return;
  await page.evaluate(([v, t]) => {
    let y;
    if (String(v).endsWith("px")) y = parseFloat(v);
    else {
      const f = Number(v);
      if (t) { const el = document.querySelector(t); const top = el.getBoundingClientRect().top + scrollY; y = top + f * Math.max(0, el.offsetHeight - innerHeight); }
      else y = f * (document.documentElement.scrollHeight - innerHeight);
    }
    window.scrollTo(0, y);
  }, [value, track]);
  await page.waitForTimeout(settle);
}
async function shot(name) {
  const f = join(out, `${name}.png`);
  if (clipSel) { const el = await page.$(clipSel); if (el) { await el.screenshot({ path: f }); return f; } }
  await page.screenshot({ path: f });
  return f;
}

const files = [];
if (opt("scroll")) {
  for (const v of opt("scroll").split(",")) { await scrollTo(v); files.push(await shot(`scroll-${v.replace(/[^0-9a-z.]/gi, "")}`)); }
} else if (opt("pointer")) {
  await scrollTo(opt("at"));
  for (const p of opt("pointer").split(";")) {
    const [fx, fy] = p.split(",").map(Number);
    await page.mouse.move(fx * (w - 1), fy * (h - 1), { steps: 12 });
    await page.waitForTimeout(settle);
    files.push(await shot(`pointer-${fx}-${fy}`));
  }
} else {
  await scrollTo(opt("at"));
  const count = Number(opt("count", 20)), interval = Number(opt("interval", 350));
  for (let i = 0; i < count; i++) {
    const t0 = Date.now();
    files.push(await shot(`seq-${String(i).padStart(2, "0")}`));
    const rest = interval - (Date.now() - t0);
    if (rest > 0) await page.waitForTimeout(rest);
  }
}

const html = join(out, ".sheet.html");
writeFileSync(html, `<body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(5,1fr);gap:6px;padding:6px">${
  files.map((f) => `<figure style="margin:0"><img src="${pathToFileURL(resolve(f))}" style="width:100%;display:block"><figcaption style="color:#ccc;font:11px monospace">${f.split("/").pop()}</figcaption></figure>`).join("")}</body>`);
const sp = await browser.newPage({ viewport: { width: 1800, height: 100 } });
await sp.goto(pathToFileURL(resolve(html)).href);
await sp.waitForTimeout(500);
await sp.screenshot({ path: join(out, "sheet.png"), fullPage: true });
await browser.close();

console.log(`${files.length} frames + sheet.png in ${out}`);
if (errors.length) { console.error(`Page errors (${errors.length}):\n${errors.slice(0, 10).join("\n")}`); process.exit(1); }
