#!/usr/bin/env node
/**
 * Chromium checks for 現場紀錄 PREVIEW (widths + PDF smoke).
 * Run from repo root: node scripts/verify-preview.mjs
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const docsRoot = path.join(__dirname, "..", "docs");
const chrome =
  process.env.CHROME_PATH || "/usr/local/bin/google-chrome";

async function installPuppeteer() {
  const require = createRequire(import.meta.url);
  try {
    return require("puppeteer-core");
  } catch {
    const { execSync } = await import("node:child_process");
    execSync("npm install --no-save puppeteer-core@22", {
      cwd: path.join(__dirname, ".."),
      stdio: "inherit",
    });
    return require("puppeteer-core");
  }
}

function serveDocs(port) {
  const mime = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
  };
  return http.createServer((req, res) => {
    let p = req.url.split("?")[0];
    if (p === "/") p = "/index.html";
    const file = path.join(docsRoot, p.replace(/^\//, ""));
    if (!file.startsWith(docsRoot) || !fs.existsSync(file)) {
      res.writeHead(404);
      res.end();
      return;
    }
    const ext = path.extname(file);
    res.writeHead(200, { "Content-Type": mime[ext] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  }).listen(port);
}

const widths = [320, 360, 390, 430, 1280];

async function main() {
  const puppeteer = await installPuppeteer();
  const port = 8877;
  const server = serveDocs(port);
  const base = `http://127.0.0.1:${port}/`;

  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: "new",
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  const results = { widths: [], pdf: null, taps: null };

  try {
    for (const w of widths) {
      const page = await browser.newPage();
      await page.setViewport({
        width: w,
        height: w >= 800 ? 900 : 844,
        deviceScaleFactor: 1,
      });
      await page.goto(base, { waitUntil: "networkidle0" });
      const metrics = await page.evaluate(() => {
        const app = document.querySelector(".app");
        const overflowX =
          document.documentElement.scrollWidth > window.innerWidth + 1;
        const btns = [...document.querySelectorAll(".btn, .ctrl-btn, .choice")];
        const tapOk = btns.every((b) => {
          const r = b.getBoundingClientRect();
          return r.height >= 43.5 && r.width >= 43.5;
        });
        return {
          overflowX,
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
          previewBadge: !!document.querySelector(".preview-badge"),
          tapOk,
          appH: app?.getBoundingClientRect().height,
        };
      });
      results.widths.push({ width: w, ...metrics });
      await page.close();
    }

    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844 });
    await page.goto(base, { waitUntil: "networkidle0" });
    page.on("pageerror", (e) => console.error("pageerror", e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") console.error("console", msg.text());
    });
    await page.type("#name", "測試項目");
    await page.click('[data-action="project-next"]');
    await page.click('[data-action="has-plan-yes"]');
  const floorPath = path.join(__dirname, "..", "samples", "floorplan.jpg");
  let [chooser] = await Promise.all([
    page.waitForFileChooser(),
    page.click('[data-action="pick-floorplan"]'),
  ]);
  await chooser.accept([floorPath]);
    await page.waitForFunction(() => document.querySelector('[data-action="floorplan-next"]:not([disabled])'));
    await page.click('[data-action="floorplan-next"]');
    const photoPaths = [
      "photo-01-corridor.jpg",
      "photo-02-ceiling.jpg",
      "photo-03-door.jpg",
      "photo-04-window.jpg",
      "photo-05-floor.jpg",
    ].map((f) => path.join(__dirname, "..", "samples", f));
    [chooser] = await Promise.all([
      page.waitForFileChooser(),
      page.click('[data-action="pick-photos"]'),
    ]);
    await chooser.accept(photoPaths);
    await page.waitForFunction(() => document.querySelector('[data-action="photos-next"]:not([disabled])'));
    await page.click('[data-action="photos-next"]');
    await page.click('[data-action="walk-no"]');
    await page.click('[data-action="export-pdf"]');
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "已下載 PDF",
      { timeout: 30000 },
    );

    const pdfMeta = await page.evaluate(() => {
      const h = document.querySelector("h1")?.textContent;
      return { done: h === "已下載 PDF" };
    });
    results.pdf = { skipExportOk: pdfMeta.done };

    const taps = await page.evaluate(() => {
      const btns = [...document.querySelectorAll(".btn, .ctrl-btn, .choice")];
      return btns.every((b) => b.getBoundingClientRect().height >= 43.5);
    });
    results.taps = taps;
    await page.close();
  } finally {
    await browser.close();
    server.close();
  }

  const allOk = results.widths.every((r) => !r.overflowX && r.previewBadge) && results.pdf?.skipExportOk;
  console.log(JSON.stringify({ ok: allOk, ...results }, null, 2));
  process.exit(allOk ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});