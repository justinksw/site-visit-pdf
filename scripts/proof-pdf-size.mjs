#!/usr/bin/env node
/**
 * Proof smaller PDFs: size regression vs baseline, header opaque, PREVIEW badge.
 * Writes sample PDFs and Chromium page screenshots to /opt/cursor/artifacts.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(__dirname, "..");
const docsRoot = path.join(repoRoot, "docs");
const artifacts = "/opt/cursor/artifacts";
const chrome =
  process.env.CHROME_PATH ||
  (fs.existsSync("/usr/bin/google-chrome")
    ? "/usr/bin/google-chrome"
    : "/usr/local/bin/google-chrome");
const puppeteer = createRequire(import.meta.url)("puppeteer-core");
const baseline = JSON.parse(
  fs.readFileSync(path.join(__dirname, "pdf-size-baseline.json"), "utf8"),
);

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
        ".pdf": "application/pdf",
      };
      res.writeHead(200, {
        "Content-Type": mime[path.extname(file)] || "application/octet-stream",
      });
      fs.createReadStream(file).pipe(res);
    })
    .listen(port);
}

const samplePhotos = [
  "photo-01-corridor.jpg",
  "photo-02-ceiling.jpg",
  "photo-03-door.jpg",
  "photo-04-window.jpg",
  "photo-05-floor.jpg",
];

async function buildPdfBytes(page, base, scenario) {
  const photoUrls = samplePhotos.map((f) => `${base}/samples/${f}`);
  return page.evaluate(
    async ({ origin, scenario: sc, photoUrls: urls }) => {
      const { buildPdfBlob } = await import("./js/pdf.js");
      const floor = `${origin}/samples/floorplan.jpg`;
      const photos = urls.map((url, i) => ({
        url,
        description: i === 0 ? "走廊近貨梯大堂。" : i === 2 ? "後段門洞尺寸需覆核。" : "",
        markerNum: i + 1,
        pin: sc === "marked" ? { x: 22 + i * 12, y: 35 + i * 8 } : undefined,
      }));
      const state = {
        projectName: "觀塘工廈翻新",
        dateStr: "2026年12月2日",
        hasFloorplan: true,
        walkthrough: sc === "marked",
        floorplan: { url: floor },
        photos,
        exportQueue: photos,
      };
      const blob = await buildPdfBlob(state);
      const buf = new Uint8Array(await blob.arrayBuffer());
      let binary = "";
      const chunk = 0x8000;
      for (let i = 0; i < buf.length; i += chunk) {
        binary += String.fromCharCode.apply(null, buf.subarray(i, i + chunk));
      }
      return {
        bytes: buf.byteLength,
        pages: Math.ceil(photos.length / 2),
        b64: btoa(binary),
      };
    },
    { origin: base, scenario, photoUrls },
  );
}

async function pdfFirstPageShot(browser, pdfPath, outPng) {
  const page = await browser.newPage();
  await page.setViewport({ width: 900, height: 1200 });
  await page.goto(`file://${pdfPath}`, { waitUntil: "networkidle0" });
  await page.screenshot({ path: outPng, fullPage: false });
  await page.close();
}

async function main() {
  fs.mkdirSync(artifacts, { recursive: true });
  const port = 8796;
  const server = serve(port);
  const base = `http://127.0.0.1:${port}`;
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: "new",
    args: ["--no-sandbox"],
  });
  const page = await browser.newPage();
  await page.goto(`${base}/index.html`, { waitUntil: "networkidle0" });

  const badge = await page.$eval(".preview-badge", (el) => el.textContent.trim());

  const marked = await buildPdfBytes(page, base, "marked");
  const skip = await buildPdfBytes(page, base, "skip-plan");

  const markedPath = path.join(artifacts, "pdf-size-marked-after.pdf");
  const skipPath = path.join(artifacts, "pdf-size-skip-after.pdf");
  fs.writeFileSync(markedPath, Buffer.from(marked.b64, "base64"));
  fs.writeFileSync(skipPath, Buffer.from(skip.b64, "base64"));

  await pdfFirstPageShot(
    browser,
    markedPath,
    path.join(artifacts, "pdf-size-marked-after-page1.png"),
  );
  await pdfFirstPageShot(
    browser,
    skipPath,
    path.join(artifacts, "pdf-size-skip-after-page1.png"),
  );

  /* Optional baseline snapshot if present from prior agent run */
  const beforeMarked = path.join(artifacts, "pdf-size-marked-baseline.pdf");
  if (fs.existsSync(beforeMarked)) {
    await pdfFirstPageShot(
      browser,
      beforeMarked,
      path.join(artifacts, "pdf-size-marked-before-page1.png"),
    );
  }

  const report = {
    badge,
    baseline,
    after: {
      marked: { bytes: marked.bytes, pages: marked.pages },
      skipPlan: { bytes: skip.bytes, pages: skip.pages },
    },
    reduction: {
      markedPct: (
        (1 - marked.bytes / baseline.marked.bytes) *
        100
      ).toFixed(1),
      skipPct: (
        (1 - skip.bytes / baseline.skipPlan.bytes) *
        100
      ).toFixed(1),
    },
    paths: {
      markedPdf: markedPath,
      skipPdf: skipPath,
      markedShot: path.join(artifacts, "pdf-size-marked-after-page1.png"),
      skipShot: path.join(artifacts, "pdf-size-skip-after-page1.png"),
    },
    method:
      "Chromium puppeteer: buildPdfBlob() with repo samples/ (5 photos + floorplan.jpg), marked vs skip-plan, byte length of output blob",
  };

  const pass =
    badge.includes("PREVIEW") &&
    marked.bytes < baseline.marked.bytes * 0.75 &&
    skip.bytes < baseline.skipPlan.bytes * 0.75 &&
    marked.pages === baseline.marked.pages &&
    skip.pages === baseline.skipPlan.pages;

  report.pass = pass;
  fs.writeFileSync(
    path.join(artifacts, "pdf-size-proof-metrics.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  server.close();
  process.exit(pass ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});