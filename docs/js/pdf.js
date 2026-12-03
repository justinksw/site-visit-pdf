/** Client-side A4 PDF for 現場紀錄 — v3 layout (mm). */

const PAGE_W = 210;
const PAGE_H = 297;
const PAD = { t: 12, r: 14, b: 10, l: 14 };
const ROW_GAP = 5;
const BLOCK_GAP = 3;
const PIN_MM = 5.2;
const PAPER = [247, 246, 243];
const PAPER_HEX = "#F7F6F3";
const INK = [20, 20, 19];
const INK_3 = [94, 94, 90];
const RULE = [201, 200, 195];
const PLAN_BG = "#c8c4bb";
const PHOTO_BG = "#ebeae6";
const PIN = "#1F3D6B";

function contentWidth() {
  return PAGE_W - PAD.l - PAD.r;
}

function headerBlockH() {
  return 6 + 3.2 + 0.35;
}

function footerBlockH() {
  return 3 + 0.2 + 6;
}

function stackTop() {
  return PAD.t + headerBlockH();
}

function stackHeight() {
  return PAGE_H - PAD.t - PAD.b - headerBlockH() - footerBlockH();
}

function halfHeight() {
  return stackHeight() / 2;
}

function cellMetrics() {
  const cw = contentWidth();
  const cellW = (cw - ROW_GAP) / 2;
  const cellH = (cellW * 3) / 4;
  return { cellW, cellH, cw };
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function drawCoverFit(ctx, img, x, y, w, h, mode) {
  const ir = img.naturalWidth / img.naturalHeight;
  const dr = w / h;
  let dw, dh, dx, dy;
  if (mode === "contain") {
    ctx.fillStyle = PLAN_BG;
    ctx.fillRect(x, y, w, h);
    if (ir > dr) {
      dw = w;
      dh = w / ir;
      dx = x;
      dy = y + (h - dh) / 2;
    } else {
      dh = h;
      dw = h * ir;
      dx = x + (w - dw) / 2;
      dy = y;
    }
    ctx.drawImage(img, dx, dy, dw, dh);
    return { x: dx, y: dy, w: dw, h: dh };
  }
  ctx.fillStyle = PHOTO_BG;
  ctx.fillRect(x, y, w, h);
  if (ir > dr) {
    dh = h;
    dw = h * ir;
    dx = x + (w - dw) / 2;
    dy = y;
  } else {
    dw = w;
    dh = w / ir;
    dx = x;
    dy = y + (h - dh) / 2;
  }
  ctx.drawImage(img, dx, dy, dw, dh);
  return { x: dx, y: dy, w: dw, h: dh };
}

function wrapLines(ctx, text, maxW) {
  const chars = [...text];
  const lines = [];
  let line = "";
  for (const ch of chars) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = ch;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function measureDescHeight(ctx, text, maxW) {
  if (!text || !text.trim()) return 0;
  const size = ptSize(10);
  ctx.font = `${size}px "Noto Sans TC", "PingFang HK", sans-serif`;
  const lines = wrapLines(ctx, text.trim(), maxW);
  const lineH = size * 1.4;
  return Math.min(lines.length * lineH, 16);
}

function rowBlockHeight(ctx, row, hasPlan, walkthrough) {
  const { cellH, cw } = cellMetrics();
  let h = cellH;
  if (hasPlan && walkthrough && row.description) {
    h += BLOCK_GAP + measureDescHeight(ctx, row.description, cw);
  }
  return h;
}

/** Raster tiers: photos compress more; floorplans stay sharp (often embedded once). */
const RASTER_SCALE_PHOTO = 8;
const RASTER_SCALE_PLAN = 11;
const RASTER_SCALE_TEXT = 8;
const RASTER_SCALE_HEADER = 10;
const JPEG_QUALITY_PHOTO = 0.8;
const JPEG_QUALITY_PLAN = 0.93;
const JPEG_QUALITY_TEXT = 0.88;
const JPEG_QUALITY_HEADER = 0.9;
const PLAN_IMAGE_ALIAS = "floorplan-base";

function computeContainFit(img, w, h) {
  const ir = img.naturalWidth / img.naturalHeight;
  const dr = w / h;
  if (ir > dr) {
    const dw = w;
    const dh = w / ir;
    return { x: 0, y: (h - dh) / 2, w: dw, h: dh };
  }
  const dh = h;
  const dw = h * ir;
  return { x: (w - dw) / 2, y: 0, w: dw, h: dh };
}

function renderCellRaster(drawFn, w, h, opts = {}) {
  const format = opts.format ?? "jpeg";
  const bg = opts.background;
  const scale = opts.scale ?? RASTER_SCALE_TEXT;
  const quality = opts.quality ?? JPEG_QUALITY_TEXT;
  const c = document.createElement("canvas");
  c.width = Math.ceil(w * scale);
  c.height = Math.ceil(h * scale);
  const ctx = c.getContext("2d");
  ctx.scale(scale, scale);
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  }
  drawFn(ctx, w, h, scale);
  const mime = format === "png" ? "image/png" : "image/jpeg";
  const data =
    format === "png"
      ? c.toDataURL(mime)
      : c.toDataURL(mime, quality);
  return { data, w, h, format, alias: opts.alias };
}

/** Font size in canvas user units (mm) after ctx.scale — 9.5pt ≈ 3.35mm tall. */
function ptSize(pt) {
  return pt * 0.352778;
}

/** Header strip: CJK on paper. Opaque background required (JPEG transparent → black bars). */
function drawHeaderRaster(dateStr, projectName) {
  const w = contentWidth();
  const h = 7;
  return renderCellRaster(
    (ctx, rw, rh) => {
      const size = ptSize(9.5);
      ctx.fillStyle = "#141413";
      ctx.textBaseline = "middle";
      ctx.font = `${size}px "Noto Sans TC", "PingFang HK", sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText(dateStr, 0, rh / 2);
      ctx.font = `600 ${size}px "Noto Sans TC", "PingFang HK", sans-serif`;
      ctx.textAlign = "right";
      ctx.fillText(projectName || " ", rw, rh / 2);
    },
    w,
    h,
    {
      format: "jpeg",
      background: PAPER_HEX,
      scale: RASTER_SCALE_HEADER,
      quality: JPEG_QUALITY_HEADER,
    },
  );
}

function drawTextStrip(drawFn, w, h) {
  return renderCellRaster(drawFn, w, h, {
    format: "jpeg",
    background: PAPER_HEX,
    scale: RASTER_SCALE_TEXT,
    quality: JPEG_QUALITY_TEXT,
  });
}

function addRaster(doc, raster, x, y, alias) {
  const kind = raster.format === "png" ? "PNG" : "JPEG";
  const name = alias ?? raster.alias;
  doc.addImage(raster.data, kind, x, y, raster.w, raster.h, name);
}

function drawPinVector(doc, cx, cy, label) {
  const r = PIN_MM / 2;
  doc.setFillColor(31, 61, 107);
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.45);
  doc.circle(cx, cy, r, "FD");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.text(String(label), cx, cy, { align: "center", baseline: "middle" });
}

function drawPageChrome(doc, state, pageNum) {
  doc.setFillColor(...PAPER);
  doc.rect(0, 0, PAGE_W, PAGE_H, "F");

  const headerY = PAD.t + 2;
  const headerRaster = drawHeaderRaster(state.dateStr, state.projectName);
  addRaster(doc, headerRaster, PAD.l, headerY);

  const ruleY = PAD.t + headerBlockH() - 0.35;
  doc.setDrawColor(...INK);
  doc.setLineWidth(0.35);
  doc.line(PAD.l, ruleY, PAGE_W - PAD.r, ruleY);

  const footRuleY = PAGE_H - PAD.b - footerBlockH() + 3;
  doc.setDrawColor(...RULE);
  doc.setLineWidth(0.2);
  doc.line(PAD.l, footRuleY, PAGE_W - PAD.r, footRuleY);

  doc.setFontSize(9);
  doc.setTextColor(...INK_3);
  doc.text(String(pageNum), PAGE_W / 2, PAGE_H - PAD.b - 3, { align: "center" });
}

function exportMode(state) {
  const hasPlan = state.hasFloorplan;
  const walk = state.walkthrough === true;
  if (hasPlan && walk) return "marked";
  if (hasPlan && !walk) return "skip-plan";
  if (!hasPlan && walk) return "described";
  return "skip-no-plan";
}

/**
 * @param {object} state
 * @returns {Promise<Blob>}
 */
export async function buildPdfBlob(state) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });

  const hasPlan = state.hasFloorplan;
  const walk = state.walkthrough === true;
  const queue =
    state.exportQueue?.length > 0 ? state.exportQueue : state.photos;

  const photoImgs = await Promise.all(queue.map((p) => loadImage(p.url)));
  const planImg = hasPlan && state.floorplan?.url ? await loadImage(state.floorplan.url) : null;

  const rows = queue.map((p, i) => ({
    photo: photoImgs[i],
    description: (p.description || "").trim(),
    pin: walk && hasPlan ? p.pin : null,
    index: p.markerNum ?? i + 1,
  }));

  const pages = [];
  for (let i = 0; i < rows.length; i += 2) pages.push(rows.slice(i, i + 2));

  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d");
  mctx.font = '10px "Noto Sans TC", sans-serif';

  const { cellW, cellH, cw } = cellMetrics();
  const halfH = halfHeight();
  const top = stackTop();

  let planBaseRaster = null;
  let planFit = null;
  if (hasPlan && planImg) {
    planFit = computeContainFit(planImg, cellW, cellH);
    planBaseRaster = renderCellRaster(
      (ctx, w, h) => {
        drawCoverFit(ctx, planImg, 0, 0, w, h, "contain");
      },
      cellW,
      cellH,
      {
        scale: RASTER_SCALE_PLAN,
        quality: JPEG_QUALITY_PLAN,
        alias: PLAN_IMAGE_ALIAS,
      },
    );
  }

  for (let pi = 0; pi < pages.length; pi++) {
    if (pi > 0) doc.addPage();
    drawPageChrome(doc, state, pi + 1);

    const pageRows = pages[pi];
    const isOddLast = pageRows.length === 1 && pi === pages.length - 1;

    for (let ri = 0; ri < pageRows.length; ri++) {
      const row = pageRows[ri];
      const halfIdx = isOddLast ? 0 : ri;
      const blockH = rowBlockHeight(mctx, row, hasPlan, walk);
      const blockTop = top + halfIdx * halfH + (halfH - blockH) / 2;

      const photoX = PAD.l;
      const planX = PAD.l + cellW + ROW_GAP;

      const photoRaster = renderCellRaster(
        (ctx, w, h) => {
          drawCoverFit(ctx, row.photo, 0, 0, w, h, "cover");
        },
        cellW,
        cellH,
        {
          scale: RASTER_SCALE_PHOTO,
          quality: JPEG_QUALITY_PHOTO,
        },
      );
      addRaster(doc, photoRaster, photoX, blockTop);

      if (hasPlan && planImg && planBaseRaster && planFit) {
        addRaster(doc, planBaseRaster, planX, blockTop, PLAN_IMAGE_ALIAS);
        if (row.pin) {
          const cx =
            planX + planFit.x + (planFit.w * row.pin.x) / 100;
          const cy =
            blockTop + planFit.y + (planFit.h * row.pin.y) / 100;
          drawPinVector(doc, cx, cy, row.index);
        }

        if (walk && row.description) {
          const descRaster = drawTextStrip((ctx, maxW) => {
            const size = ptSize(10);
            ctx.fillStyle = "#141413";
            ctx.font = `${size}px "Noto Sans TC", "PingFang HK", sans-serif`;
            ctx.textBaseline = "top";
            const lines = wrapLines(ctx, row.description, maxW);
            const lineH = size * 1.4;
            let y = 0;
            for (const line of lines) {
              if (y + lineH > 16) break;
              ctx.fillText(line, 0.5, y);
              y += lineH;
            }
          }, cw, 16);
          addRaster(doc, descRaster, PAD.l, blockTop + cellH + BLOCK_GAP);
        }
      } else if (!hasPlan && walk && row.description) {
        const descRaster = drawTextStrip((ctx, w, h) => {
          const size = ptSize(11);
          ctx.fillStyle = "#141413";
          ctx.font = `${size}px "Noto Sans TC", "PingFang HK", sans-serif`;
          const padL = 0.7;
          const lines = wrapLines(ctx, row.description, w - padL * 2);
          const lineStep = size * 1.45;
          const blockH = lines.length * lineStep;
          let cy = h / 2 - blockH / 2 + lineStep * 0.5;
          for (const line of lines) {
            ctx.fillText(line, padL, cy);
            cy += lineStep;
          }
        }, cellW, cellH);
        addRaster(doc, descRaster, planX, blockTop);
      }
    }
  }

  return doc.output("blob");
}

export { exportMode, cellMetrics, halfHeight, contentWidth, PAGE_W, PAGE_H };