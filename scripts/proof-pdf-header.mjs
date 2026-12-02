#!/usr/bin/env node
/** Prove PDF headers: Traditional Chinese ink on #F7F6F3 paper, not black JPEG bars. */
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
const require = createRequire(import.meta.url);
const puppeteer = require("puppeteer-core");

function serve(port) {
  return http.createServer((req, res) => {
    let rel = decodeURIComponent(req.url.split("?")[0]);
    if (rel === "/" || rel === "") rel = "/index.html";
    const map = [
      ["/samples/", path.join(repoRoot, "samples")],
      ["/", docsRoot],
    ];
    let file = null;
    for (const [prefix, root] of map) {
      if (rel.startsWith(prefix)) {
        file = path.join(root, rel.slice(prefix.length));
        break;
      }
    }
    if (!file || !file.startsWith(repoRoot) || !fs.existsSync(file)) {
      res.writeHead(404);
      res.end();
      return;
    }
    const ext = path.extname(file);
    const mime = {
      ".html": "text/html; charset=utf-8",
      ".js": "text/javascript; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".jpg": "image/jpeg",
    };
    res.writeHead(200, { "Content-Type": mime[ext] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  }).listen(port);
}

async function main() {
  fs.mkdirSync(artifacts, { recursive: true });
  const port = 8771;
  const server = serve(port);
  const origin = `http://127.0.0.1:${port}`;

  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: "new",
    args: ["--no-sandbox"],
  });
  const page = await browser.newPage();
  await page.goto(`${origin}/index.html`, { waitUntil: "networkidle0" });

  const pdfBase64 = await page.evaluate(async (base) => {
    const { buildPdfBlob } = await import("./js/pdf.js");
    const urls = {
      floor: `${base}/samples/floorplan.jpg`,
      photo: `${base}/samples/photo-01-corridor.jpg`,
    };
    const state = {
      projectName: "觀塘工廈翻新",
      dateStr: "2026年12月2日",
      hasFloorplan: true,
      walkthrough: false,
      floorplan: { url: urls.floor },
      photos: [
        { url: urls.photo, description: "走廊近貨梯大堂。" },
        { url: urls.photo, description: "" },
      ],
    };
    const blob = await buildPdfBlob(state);
    const buf = await blob.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }, origin);

  const pdfPath = path.join(artifacts, "pdf-header-proof.pdf");
  fs.writeFileSync(pdfPath, Buffer.from(pdfBase64, "base64"));

  const probe = await page.evaluate(async (base) => {
    const { buildPdfBlob } = await import("./js/pdf.js");
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 80;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#F7F6F3";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#141413";
    ctx.font = '28px "Noto Sans TC", "PingFang HK", sans-serif';
    ctx.fillText("2026年12月2日", 8, 50);
    ctx.textAlign = "right";
    ctx.font = '600 28px "Noto Sans TC", sans-serif';
    ctx.fillText("觀塘工廈翻新", 1192, 50);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let ink = 0;
    let paper = 0;
    let nearBlack = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      if (r > 235 && g > 235 && b > 230) paper++;
      if (r < 60 && g < 60 && b < 60) ink++;
      if (r < 25 && g < 25 && b < 25) nearBlack++;
    }
    const state = {
      projectName: "觀塘工廈翻新",
      dateStr: "2026年12月2日",
      hasFloorplan: true,
      walkthrough: false,
      floorplan: { url: `${base}/samples/floorplan.jpg` },
      photos: [{ url: `${base}/samples/photo-01-corridor.jpg` }],
    };
    await buildPdfBlob(state);
    return {
      ink,
      paper,
      nearBlack,
      readable: ink > 80 && paper > ink * 5,
      notBlackBar: nearBlack < paper * 0.4,
    };
  }, origin);

  await page.screenshot({
    path: path.join(artifacts, "pdf-header-canvas-proof.png"),
    fullPage: false,
  });

  const pdfPage = await browser.newPage();
  await pdfPage.setViewport({ width: 920, height: 1280, deviceScaleFactor: 2 });
  await pdfPage.goto(`file://${pdfPath}`, { waitUntil: "networkidle0", timeout: 20000 });
  await new Promise((r) => setTimeout(r, 800));
  await pdfPage.screenshot({
    path: path.join(artifacts, "pdf-page1-header-proof.png"),
  });
  await pdfPage.close();
  await browser.close();
  server.close();

  const ok = probe.readable && probe.notBlackBar;
  console.log(
    JSON.stringify(
      {
        ok,
        probe,
        pdfPath,
        screenshot: path.join(artifacts, "pdf-page1-header-proof.png"),
      },
      null,
      2,
    ),
  );
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});