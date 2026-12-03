#!/usr/bin/env node
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(__dirname, "..");
const docsRoot = path.join(repoRoot, "docs");
const chrome = process.env.CHROME_PATH || "/usr/local/bin/google-chrome";
const artifacts = "/opt/cursor/artifacts";
const puppeteer = createRequire(import.meta.url)("puppeteer-core");

function serve(port) {
  return http
    .createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split("?")[0]);
      if (rel === "/" || rel === "") rel = "/index.html";
      let file = null;
      if (rel.startsWith("/samples/")) {
        file = path.join(repoRoot, "samples", rel.slice("/samples/".length));
      } else {
        file = path.join(docsRoot, rel.replace(/^\//, ""));
      }
      if (!file || !file.startsWith(repoRoot) || !fs.existsSync(file)) {
        res.writeHead(404);
        res.end();
        return;
      }
      const mime = {
        ".html": "text/html; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".jpg": "image/jpeg",
      };
      res.writeHead(200, {
        "Content-Type": mime[path.extname(file)] || "application/octet-stream",
      });
      fs.createReadStream(file).pipe(res);
    })
    .listen(port);
}

async function main() {
  fs.mkdirSync(artifacts, { recursive: true });
  const port = 8789;
  const server = serve(port);
  const base = `http://127.0.0.1:${port}/index.html`;
  const floor = path.join(repoRoot, "samples", "floorplan.jpg");
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: "new",
    args: ["--no-sandbox"],
  });

  const widths = [320, 360, 390, 430, 1280];
  const compare = [320, 390];
  const results = { empty: [], selected: [], sizeCompare: [] };

  for (const w of widths) {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: 844 });
    await page.goto(base, { waitUntil: "networkidle0" });
    await page.type("#name", "測試");
    await page.click('[data-action="project-next"]');
    await page.click('[data-action="has-plan-yes"]');

    const empty = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      preview: !!document.querySelector(".plan-viewport"),
      badge: document.querySelector(".preview-badge")?.textContent?.trim(),
      footer: !!document.querySelector('[data-action="floorplan-next"]'),
    }));
    await page.screenshot({
      path: path.join(artifacts, `floorplan-upload-empty-${w}.png`),
    });
    results.empty.push({ width: w, ...empty });

    const [fc] = await Promise.all([
      page.waitForFileChooser(),
      page.click('[data-action="pick-floorplan"]'),
    ]);
    await fc.accept([floor]);

    const selected = await page.evaluate(() => {
      const box = (el) => {
        if (!el) return null;
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return {
          w: r.width,
          h: r.height,
          aspect: cs.aspectRatio,
          radius: cs.borderRadius,
        };
      };
      return {
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        uploadViewport: box(document.querySelector(".plan-viewport--static")),
        chip: !!document.querySelector(".file-chip"),
        privacy: !!document.querySelector(".privacy"),
        footerH: document
          .querySelector('[data-action="floorplan-next"]')
          ?.getBoundingClientRect().height,
        badge: document.querySelector(".preview-badge")?.textContent?.trim(),
      };
    });
    await page.screenshot({
      path: path.join(artifacts, `floorplan-upload-selected-${w}.png`),
    });
    results.selected.push({ width: w, ...selected });

    if (compare.includes(w)) {
      await page.click('[data-action="floorplan-next"]');
      await page.waitForSelector('[data-input="photos"]');
      await page.click('[data-action="back-floorplan-upload"]');
      const [fc2] = await Promise.all([
        page.waitForFileChooser(),
        page.click('[data-action="pick-floorplan"]'),
      ]);
      await fc2.accept([floor]);
      const uploadBox = await page.evaluate(() => {
        const el = document.querySelector(".plan-viewport--static");
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { w: r.width, h: r.height, aspect: cs.aspectRatio };
      });
      await page.click('[data-action="floorplan-next"]');
      const photos = [path.join(repoRoot, "samples", "photo-01-corridor.jpg")];
      const [fc3] = await Promise.all([
        page.waitForFileChooser(),
        page.click('[data-action="pick-photos"]'),
      ]);
      await fc3.accept(photos);
      await page.click('[data-action="photos-next"]');
      await page.click('[data-action="walk-yes"]');
      const markBox = await page.evaluate(() => {
        const el = document.querySelector("[data-plan-viewport]");
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { w: r.width, h: r.height, aspect: cs.aspectRatio };
      });
      results.sizeCompare.push({
        width: w,
        upload: uploadBox,
        mark: markBox,
        match:
          Math.abs(uploadBox.w - markBox.w) < 1 &&
          Math.abs(uploadBox.h - markBox.h) < 1,
      });
    }
    await page.close();
  }

  await browser.close();
  server.close();

  const ok =
    results.empty.every((r) => !r.overflow && !r.preview && r.badge?.includes("PREVIEW")) &&
    results.selected.every((r) => !r.overflow && r.uploadViewport?.aspect === "4 / 3") &&
    results.sizeCompare.every((r) => r.match);

  console.log(JSON.stringify({ ok, ...results, webkit: "PARTIAL" }, null, 2));
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});