#!/usr/bin/env node
/** Measure buildPdfBlob output size for a fixed sample state. */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(__dirname, "..");
const docsRoot = path.join(repoRoot, "docs");
const chrome =
  process.env.CHROME_PATH ||
  (fs.existsSync("/usr/bin/google-chrome")
    ? "/usr/bin/google-chrome"
    : "/usr/local/bin/google-chrome");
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

const samplePhotos = [
  "photo-01-corridor.jpg",
  "photo-02-ceiling.jpg",
  "photo-03-door.jpg",
  "photo-04-window.jpg",
  "photo-05-floor.jpg",
];

async function buildSamplePdf(page, base, scenario) {
  const photoUrls = samplePhotos.map((f) => `${base}/samples/${f}`);
  return page.evaluate(
    async ({ base: origin, scenario: sc, photoUrls: urls }) => {
      const { buildPdfBlob } = await import("./js/pdf.js");
      const floor = `${origin}/samples/floorplan.jpg`;
      const photos = urls.map((url, i) => ({
        url,
        description: i === 0 ? "走廊近貨梯大堂。" : i === 2 ? "後段門洞尺寸需覆核。" : "",
        markerNum: i + 1,
        pin:
          sc === "marked"
            ? { x: 20 + i * 15, y: 30 + i * 10 }
            : undefined,
        pinSize: 18,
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
      const buf = await blob.arrayBuffer();
      return { bytes: buf.byteLength, pages: Math.ceil(photos.length / 2) };
    },
    { base, scenario, photoUrls },
  );
}

async function main() {
  const port = 8795;
  const server = serve(port);
  const base = `http://127.0.0.1:${port}`;
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: "new",
    args: ["--no-sandbox"],
  });
  const page = await browser.newPage();
  await page.goto(`${base}/index.html`, { waitUntil: "networkidle0" });
  const marked = await buildSamplePdf(page, base, "marked");
  const skip = await buildSamplePdf(page, base, "skip-plan");
  await browser.close();
  server.close();
  console.log(JSON.stringify({ marked, skip }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});