#!/usr/bin/env node
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const docsRoot = path.join(__dirname, "..", "docs");
const chrome = process.env.CHROME_PATH || "/usr/local/bin/google-chrome";
const artifacts = "/opt/cursor/artifacts";
const puppeteer = createRequire(import.meta.url)("puppeteer-core");

function serve(port) {
  return http
    .createServer((req, res) => {
      let p = req.url.split("?")[0];
      if (p === "/") p = "/index.html";
      const file = path.join(docsRoot, p.replace(/^\//, ""));
      if (!file.startsWith(docsRoot) || !fs.existsSync(file)) {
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

async function goToMark(page, samplesRoot) {
  await page.type("#name", "測試");
  await page.click('[data-action="project-next"]');
  await page.click('[data-action="has-plan-yes"]');
  const [fc] = await Promise.all([
    page.waitForFileChooser(),
    page.click('[data-action="pick-floorplan"]'),
  ]);
  await fc.accept([path.join(samplesRoot, "floorplan.jpg")]);
  await page.click('[data-action="floorplan-next"]');
  const photos = ["photo-01-corridor.jpg", "photo-02-ceiling.jpg"].map((f) =>
    path.join(samplesRoot, f),
  );
  const [fc2] = await Promise.all([
    page.waitForFileChooser(),
    page.click('[data-action="pick-photos"]'),
  ]);
  await fc2.accept(photos);
  await page.click('[data-action="photos-next"]');
  await page.click('[data-action="walk-yes"]');
}

async function metrics(page) {
  return page.evaluate(() => {
    const img = document.querySelector(".mark-photo");
    const cs = img ? getComputedStyle(img) : null;
    const rect = img?.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      markMaxHeight: cs?.maxHeight,
      markHeight: rect?.height,
      markAspect: cs?.aspectRatio,
      badge: !!document.querySelector(".preview-badge"),
      lightbox: !!document.querySelector(".photo-lightbox"),
      closeH: document.querySelector(".photo-lightbox__close")?.getBoundingClientRect()
        ?.height,
    };
  });
}

async function main() {
  fs.mkdirSync(artifacts, { recursive: true });
  const port = 8788;
  const server = serve(port);
  const base = `http://127.0.0.1:${port}/`;
  const samples = path.join(__dirname, "..", "samples");

  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: "new",
    args: ["--no-sandbox"],
  });

  const widths = [320, 360, 390, 430, 1280];
  const closedShots = [];
  const openShots = [];

  for (const w of widths) {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: 844, deviceScaleFactor: 1 });
    await page.goto(base, { waitUntil: "networkidle0" });
    await goToMark(page, samples);
    const closed = await metrics(page);
    const closedPath = path.join(artifacts, `mark-lightbox-closed-${w}.png`);
    await page.screenshot({ path: closedPath, fullPage: false });
    closedShots.push({ width: w, ...closed, shot: closedPath });

    await page.click('[data-action="open-photo-lightbox"]');
    await page.waitForSelector(".photo-lightbox__img");
    const open = await metrics(page);
    const openPath = path.join(artifacts, `mark-lightbox-open-${w}.png`);
    await page.screenshot({ path: openPath, fullPage: false });
    openShots.push({ width: w, ...open, shot: openPath });

    await page.click('[data-action="close-photo-lightbox"]');
    await page.close();
  }

  await browser.close();
  server.close();

  const ok = [...closedShots, ...openShots].every(
    (r) => !r.overflow && r.markMaxHeight === "150px" && r.markAspect === "4 / 3",
  ) && openShots.every((r) => (r.closeH ?? 0) >= 43.5);

  console.log(
    JSON.stringify({ ok, closedShots, openShots, webkit: "PARTIAL" }, null, 2),
  );
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});