#!/usr/bin/env node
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
const artifacts = "/opt/cursor/artifacts";
const puppeteer = createRequire(import.meta.url)("puppeteer-core");

const EXPECTED_CELLS = {
  320: { w: 127, h: 95.3, tol: 2.5 },
  390: { w: 162, h: 121.5, tol: 3 },
  430: { w: 182, h: 136.5, tol: 3 },
};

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
  path.join(repoRoot, "samples", "photo-01-corridor.jpg"),
  path.join(repoRoot, "samples", "photo-02-ceiling.jpg"),
  path.join(repoRoot, "samples", "photo-03-door.jpg"),
  path.join(repoRoot, "samples", "photo-04-window.jpg"),
  path.join(repoRoot, "samples", "photo-05-floor.jpg"),
];
const floor = path.join(repoRoot, "samples", "floorplan.jpg");
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function startProject(page) {
  await page.goto(base, { waitUntil: "networkidle0" });
  await page.evaluate(() => {
    const n = document.querySelector("#name");
    const d = document.querySelector("#date");
    n.value = "測試項目";
    n.dispatchEvent(new Event("input", { bubbles: true }));
    if (d && !d.value) {
      d.value = "2025-12-02";
      d.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await page.click('[data-action="project-next"]');
}

async function uploadFloorplan(page) {
  await page.click('[data-action="has-plan-yes"]');
  const [fc] = await Promise.all([
    page.waitForFileChooser(),
    page.click('[data-action="pick-floorplan"]'),
  ]);
  await fc.accept([floor]);
  await page.click('[data-action="floorplan-next"]');
}

async function uploadPhotos(page, files) {
  const [fc] = await Promise.all([
    page.waitForFileChooser(),
    page.click('[data-action="pick-photos"]'),
  ]);
  await fc.accept(files);
  await page.click('[data-action="photos-next"]');
}

async function walkAllWithPins(page, descriptions = []) {
  await page.click('[data-action="walk-yes"]');
  const count = descriptions.length || 5;
  for (let i = 0; i < count; i++) {
    await page.waitForSelector("[data-plan-viewport] .plan-raster");
    await page.click("[data-plan-viewport] .plan-raster");
    const desc = descriptions[i];
    if (desc) {
      await page.evaluate((text) => {
        const el = document.querySelector('[data-field="description"]');
        if (el) {
          el.value = text;
          el.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }, desc);
    }
    await page.click('[data-action="photo-next-mark"]');
  }
  await page.waitForSelector(".entry-list");
}

async function skipToList(page) {
  await page.click('[data-action="walk-no"]');
  await page.waitForSelector(".list-head, .app-main--list");
}

async function swipeRemoveEntry(page, index = 0) {
  await page.evaluate((idx) => {
    const entry = document.querySelectorAll(".entry")[idx];
    const row = entry?.querySelector(".entry-row");
    if (!row) return;
    const r = row.getBoundingClientRect();
    const x0 = r.left + r.width * 0.6;
    const y = r.top + r.height * 0.5;
    const fire = (type, x) => {
      row.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          clientX: x,
          clientY: y,
          pointerId: 1,
          pointerType: "touch",
          isPrimary: true,
        }),
      );
    };
    fire("pointerdown", x0);
    fire("pointermove", x0 - 90);
    fire("pointerup", x0 - 90);
  }, index);
  await delay(150);
}

async function dragReorder(page, from = 1, toY) {
  const handle = await page.$$('.entry .handle');
  const h = handle[from];
  if (!h) return;
  const box = await h.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, toY, { steps: 12 });
  await page.mouse.up();
  await delay(200);
}

function assertSwipeActionHiddenAtRest(page) {
  return page.evaluate(() => {
    const actions = [...document.querySelectorAll(".entry:not(.is-swiping) .swipe-action")];
    if (!actions.length) return { count: 0, allHidden: true, details: [] };
    const details = actions.map((el) => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const row = el.closest(".entry")?.querySelector(".entry-row");
      const rowR = row?.getBoundingClientRect();
      const visibleBox = r.width > 0.5 && r.height > 0.5;
      const intersectsRow =
        visibleBox &&
        rowR &&
        !(r.right < rowR.left + 1 || r.left > rowR.right - 1 || r.bottom < rowR.top + 1 || r.top > rowR.bottom - 1);
      return {
        display: cs.display,
        visibility: cs.visibility,
        w: r.width,
        h: r.height,
        hidden: cs.display === "none" || !visibleBox,
        intersectsRowContent: !!intersectsRow,
      };
    });
    const allHidden = details.every((d) => d.hidden && !d.intersectsRowContent);
    return { count: actions.length, allHidden, details };
  });
}

function measureUndoContrast(page) {
  return page.evaluate(() => {
    const el = document.querySelector(".undo-action");
    if (!el) return null;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      color: cs.color,
      background: cs.backgroundColor,
      fontWeight: cs.fontWeight,
      minH: r.height,
      minW: r.width,
    };
  });
}

function measureList(page) {
  return page.evaluate(() => {
    const overflowX = document.documentElement.scrollWidth > window.innerWidth + 1;
    const badge = document.querySelector(".preview-badge")?.textContent?.trim();
    const count = document.querySelector(".list-count")?.textContent?.trim() || "";
    const instr = document.querySelector(".list-instr")?.textContent?.trim() || "";
    const privacy = document.querySelector(".list-head .privacy")?.textContent?.trim() || "";
    const exportBtn = document.querySelector('[data-action="export-pdf"]');
    const backBtn = document.querySelector('[data-action="list-back"]');
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { w: r.width, h: r.height };
    };
    const firstPhoto = document.querySelector(".entry .cell-photo img");
    const photoCell = document.querySelector(".entry .cell-photo");
    const planCell = document.querySelector(".entry .cell-plan");
    const photoOnly = !!document.querySelector(".entry.is-photo-only");
    const emptyPlanFrame = photoOnly
      ? !!document.querySelector(".entry .cell-plan")
      : false;
    const descPlaceholder = [...document.querySelectorAll(".entry-desc")].some((el) =>
      /沒有說明/.test(el.textContent),
    );
    const entries = document.querySelectorAll(".entry").length;
    const undo = {
      bar: !!document.querySelector(".undo-bar"),
      msg: document.querySelector(".undo-msg")?.textContent?.trim(),
      btn: box(document.querySelector(".undo-action")),
    };
    const cs = photoCell ? getComputedStyle(photoCell) : null;
    return {
      overflowX,
      badge,
      count,
      instr,
      privacy,
      exportDisabled:
        exportBtn?.hasAttribute("disabled") || exportBtn?.classList.contains("is-disabled"),
      backH: backBtn?.getBoundingClientRect().height,
      exportH: exportBtn?.getBoundingClientRect().height,
      handleH: document.querySelector(".handle")?.getBoundingClientRect().height,
      photoCell: photoCell ? box(photoCell) : null,
      photoImg: firstPhoto ? box(firstPhoto) : null,
      planCell: planCell ? box(planCell) : null,
      photoOnly,
      emptyPlanFrame,
      descPlaceholder,
      entries,
      undo,
      aspectRatio: cs?.aspectRatio,
    };
  });
}

const port = 8791;
let base = "";

async function main() {
  fs.mkdirSync(artifacts, { recursive: true });
  const server = serve(port);
  base = `http://127.0.0.1:${port}/index.html`;
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: "new",
    args: ["--no-sandbox"],
  });

  const widths = [320, 360, 390, 430, 1280];
  const report = { chrome, scenarios: {}, cellCompare: {}, cautions: [] };

  /* --- Default with plan + walk (mixed descriptions) --- */
  {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844 });
    await startProject(page);
    await uploadFloorplan(page);
    await uploadPhotos(page, samplePhotos);
    await walkAllWithPins(page, [
      "走廊近貨梯大堂。",
      "",
      "後段門洞尺寸需覆核。",
      "",
      "",
    ]);
    const m390 = await measureList(page);
    const swipeAtRest390 = await assertSwipeActionHiddenAtRest(page);
    await page.screenshot({
      path: path.join(artifacts, "review-list-default-390.png"),
    });
    report.scenarios.default390 = { ...m390, swipeAtRest: swipeAtRest390 };

    for (const w of widths) {
      if (w === 390) continue;
      await page.setViewport({ width: w, height: w === 1280 ? 900 : 844 });
      await delay(80);
      const m = await measureList(page);
      const swipeAtRest = await assertSwipeActionHiddenAtRest(page);
      report.scenarios[`default-${w}`] = { ...m, swipeAtRest };
      await page.screenshot({
        path: path.join(artifacts, `review-list-default-${w}.png`),
      });
      if (EXPECTED_CELLS[w] && m.photoCell) {
        const exp = EXPECTED_CELLS[w];
        const dw = Math.abs(m.photoCell.w - exp.w);
        const dh = Math.abs(m.photoCell.h - exp.h);
        report.cellCompare[w] = {
          expected: exp,
          actual: m.photoCell,
          deltaW: dw,
          deltaH: dh,
          pass: dw <= exp.tol && dh <= exp.tol,
        };
      }
    }

    /* reorder at 390 */
    const firstCount = await page.$eval(".list-count", (el) => el.textContent);
    const entry0 = await page.$eval('.entry[data-index="0"] img', (el) => el.src.slice(-20));
    await dragReorder(page, 2, 200);
    const entry0After = await page.$eval('.entry[data-index="0"] img', (el) => el.src.slice(-20));
    report.scenarios.reorder = { moved: entry0 !== entry0After, firstCount };
    await page.screenshot({
      path: path.join(artifacts, "review-list-reorder-390.png"),
    });

    /* remove + undo */
    await swipeRemoveEntry(page, 1);
    let afterRemove = await measureList(page);
    const undoContrast = await measureUndoContrast(page);
    report.scenarios.undoContrast390 = undoContrast;
    await page.screenshot({
      path: path.join(artifacts, "review-list-removed-390.png"),
    });
    await page.click('[data-action="list-undo"]');
    let afterUndo = await measureList(page);
    await page.screenshot({
      path: path.join(artifacts, "review-list-undo-390.png"),
    });
    report.scenarios.removeUndo = {
      afterRemove,
      afterUndo,
      restored: afterUndo.entries === afterRemove.entries + 1,
    };
    await page.close();
  }

  /* --- No plan (16:9 photo-only) --- */
  {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844 });
    await startProject(page);
    await page.click('[data-action="has-plan-no"]');
    await uploadPhotos(page, samplePhotos.slice(0, 4));
    await skipToList(page);
    const m = await measureList(page);
    const swipeNoPlan390 = await assertSwipeActionHiddenAtRest(page);
    report.scenarios.noPlan390 = { ...m, swipeAtRest: swipeNoPlan390 };
    await page.screenshot({
      path: path.join(artifacts, "review-list-no-plan-390.png"),
    });
    await page.setViewport({ width: 320, height: 568 });
    await delay(80);
    const m320 = await measureList(page);
    const swipeNoPlan320 = await assertSwipeActionHiddenAtRest(page);
    report.scenarios.noPlan320 = { ...m320, swipeAtRest: swipeNoPlan320 };
    await page.screenshot({
      path: path.join(artifacts, "review-list-no-plan-320.png"),
    });
    await page.close();
  }

  /* --- Empty (remove last photo) --- */
  {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844 });
    await startProject(page);
    await page.click('[data-action="has-plan-no"]');
    await uploadPhotos(page, [samplePhotos[0]]);
    await skipToList(page);
    await swipeRemoveEntry(page, 0);
    const m = await measureList(page);
    report.scenarios.empty390 = m;
    await page.screenshot({
      path: path.join(artifacts, "review-list-empty-390.png"),
    });
    await page.close();
  }

  /* --- Skip with plan (unpinned) --- */
  {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844 });
    await startProject(page);
    await uploadFloorplan(page);
    await uploadPhotos(page, samplePhotos.slice(0, 3));
    await skipToList(page);
    const pins = await page.$$eval(".entry .pin", (els) => els.length);
    report.scenarios.skipUnpinned = { pinCount: pins };
    await page.screenshot({
      path: path.join(artifacts, "review-list-skip-plan-390.png"),
    });
    await page.close();
  }

  const minTap = (m) =>
    Math.min(
      m.backH ?? 999,
      m.exportH ?? 999,
      m.handleH ?? 999,
      m.undo?.btn?.h ?? 999,
    );
  for (const [k, v] of Object.entries(report.scenarios)) {
    if (v?.backH != null && minTap(v) < 44) {
      report.cautions.push(`${k}: tap target below 44px (${minTap(v).toFixed(1)}px)`);
    }
    if (v?.overflowX) report.cautions.push(`${k}: horizontal overflow`);
    if (v?.swipeAtRest && !v.swipeAtRest.allHidden) {
      report.cautions.push(`${k}: swipe-action visible at rest`);
    }
  }
  const uc = report.scenarios.undoContrast390;
  if (uc) {
    const badBg =
      uc.background &&
      /rgb\(255,\s*255,\s*255\)|rgb\(240,\s*240,\s*240\)/i.test(uc.background);
    const lightText = uc.color && /rgb\(2(4[0-9]|5[0-5])/.test(uc.color);
    if (badBg) report.cautions.push("undo-action: light button background on ink bar");
    if (!lightText) report.cautions.push("undo-action: text not paper-raised on ink bar");
    if (uc.minH && uc.minH < 44) report.cautions.push("undo-action height below 44px");
  }
  for (const [w, c] of Object.entries(report.cellCompare)) {
    if (!c.pass) report.cautions.push(`cell size ${w}: wΔ${c.deltaW.toFixed(1)} hΔ${c.deltaH.toFixed(1)}`);
  }

  const swipeOk = (s) => !s?.swipeAtRest || s.swipeAtRest.allHidden;
  report.pass =
    report.scenarios.empty390?.exportDisabled &&
    report.scenarios.empty390?.count?.includes("沒有相片可匯出") &&
    report.scenarios.noPlan390?.photoOnly &&
    !report.scenarios.noPlan390?.emptyPlanFrame &&
    !report.scenarios.default390?.descPlaceholder &&
    report.scenarios.default390?.badge?.includes("PREVIEW") &&
    swipeOk(report.scenarios.default390) &&
    swipeOk(report.scenarios["default-320"]) &&
    swipeOk(report.scenarios.noPlan390) &&
    swipeOk(report.scenarios.noPlan320) &&
    report.cautions.length === 0;

  fs.writeFileSync(
    path.join(artifacts, "review-list-v5-metrics.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify({ pass: report.pass, cautions: report.cautions, cellCompare: report.cellCompare }, null, 2));

  await browser.close();
  server.close();
  process.exit(report.pass ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});