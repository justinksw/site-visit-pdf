/** Client-side A4 PDF for 現場紀錄 — v3 layout (mm). */

const PAGE_W = 210;
const PAGE_H = 297;
const PAD = { t: 12, r: 14, b: 10, l: 14 };
const ROW_GAP = 5;
const BLOCK_GAP = 3;
const PIN_MM = 5.2;
const PAPER = [247, 246, 243];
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
  const fontMm = 10 * 0.352778;
  ctx.font = `${fontMm.toFixed(3)}mm "Noto Sans TC", "PingFang HK", sans-serif`;
  const lines = wrapLines(ctx, text.trim(), maxW);
  const lineH = fontMm * 1.4;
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

function renderCellRaster(drawFn, w, h) {
  const scale = 6;
  const c = document.createElement("canvas");
  c.width = Math.ceil(w * scale);
  c.height = Math.ceil(h * scale);
  const ctx = c.getContext("2d");
  ctx.scale(scale, scale);
  drawFn(ctx, w, h);
  return { data: c.toDataURL("image/jpeg", 0.93), w, h };
}

function drawTextRaster(text, w, h, { align = "left", bold = false } = {}) {
  return renderCellRaster((ctx, rw, rh) => {
    const pt = 9.5;
    const fontMm = pt * 0.352778;
    ctx.fillStyle = "#141413";
    ctx.font = `${bold ? "600 " : ""}${fontMm.toFixed(3)}mm "Noto Sans TC", "PingFang HK", sans-serif`;
    ctx.textBaseline = "middle";
    const y = rh / 2;
    if (align === "right") {
      ctx.textAlign = "right";
      ctx.fillText(text, rw - 0.2, y);
    } else {
      ctx.textAlign = "left";
      ctx.fillText(text, 0, y);
    }
  }, w, h);
}

function drawPageChrome(doc, state, pageNum) {
  doc.setFillColor(...PAPER);
  doc.rect(0, 0, PAGE_W, PAGE_H, "F");

  const headerY = PAD.t + 1;
  const headerH = 5.5;
  const headerW = (contentWidth() - ROW_GAP) / 2;
  const dateImg = drawTextRaster(state.dateStr, headerW, headerH);
  doc.addImage(dateImg.data, "JPEG", PAD.l, headerY, headerW, headerH);
  const proj = state.projectName || " ";
  const projImg = drawTextRaster(proj, headerW, headerH, { align: "right", bold: true });
  doc.addImage(projImg.data, "JPEG", PAD.l + headerW + ROW_GAP, headerY, headerW, headerH);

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

  const photoImgs = await Promise.all(state.photos.map((p) => loadImage(p.url)));
  const planImg = hasPlan && state.floorplan?.url ? await loadImage(state.floorplan.url) : null;

  const rows = state.photos.map((p, i) => ({
    photo: photoImgs[i],
    description: (p.description || "").trim(),
    pin: walk && hasPlan ? p.pin : null,
    index: i + 1,
  }));

  const pages = [];
  for (let i = 0; i < rows.length; i += 2) pages.push(rows.slice(i, i + 2));

  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d");
  mctx.font = '10px "Noto Sans TC", sans-serif';

  const { cellW, cellH, cw } = cellMetrics();
  const halfH = halfHeight();
  const top = stackTop();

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

      const photoRaster = renderCellRaster((ctx, w, h) => {
        drawCoverFit(ctx, row.photo, 0, 0, w, h, "cover");
      }, cellW, cellH);
      doc.addImage(photoRaster.data, "JPEG", photoX, blockTop, cellW, cellH);

      if (hasPlan && planImg) {
        let pinBox = null;
        const planRaster = renderCellRaster((ctx, w, h) => {
          pinBox = drawCoverFit(ctx, planImg, 0, 0, w, h, "contain");
          if (row.pin) {
            const cx = pinBox.x + (pinBox.w * row.pin.x) / 100;
            const cy = pinBox.y + (pinBox.h * row.pin.y) / 100;
            const r = PIN_MM / 2;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fillStyle = PIN;
            ctx.fill();
            ctx.strokeStyle = "#FFFFFF";
            ctx.lineWidth = 0.45;
            ctx.stroke();
            const fontMm = 6.5 * 0.352778;
            ctx.fillStyle = "#FFFFFF";
            ctx.font = `bold ${fontMm.toFixed(3)}mm "Noto Sans TC", "PingFang HK", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(String(row.index), cx, cy);
          }
        }, cellW, cellH);
        doc.addImage(planRaster.data, "JPEG", planX, blockTop, cellW, cellH);
        void pinBox;

        if (walk && row.description) {
          const descRaster = renderCellRaster((ctx, maxW) => {
            const fontMm = 10 * 0.352778;
            ctx.fillStyle = "#141413";
            ctx.font = `${fontMm.toFixed(3)}mm "Noto Sans TC", "PingFang HK", sans-serif`;
            ctx.textBaseline = "top";
            const lines = wrapLines(ctx, row.description, maxW);
            const lineH = fontMm * 1.4;
            let y = 0;
            for (const line of lines) {
              if (y + lineH > 16) break;
              ctx.fillText(line, 0.5, y);
              y += lineH;
            }
          }, cw, 16);
          doc.addImage(descRaster.data, "JPEG", PAD.l, blockTop + cellH + BLOCK_GAP, cw, 16);
        }
      } else if (!hasPlan && walk && row.description) {
        const descRaster = renderCellRaster((ctx, w, h) => {
          const fontMm = 11 * 0.352778;
          ctx.fillStyle = "#141413";
          ctx.font = `${fontMm.toFixed(3)}mm "Noto Sans TC", "PingFang HK", sans-serif`;
          const padL = 2 * 0.352778;
          const lines = wrapLines(ctx, row.description, w - padL * 2);
          const blockH = lines.length * fontMm * 1.45;
          let cy = h / 2 - blockH / 2 + (fontMm * 1.45) / 2;
          for (const line of lines) {
            ctx.fillText(line, padL, cy);
            cy += fontMm * 1.45;
          }
        }, cellW, cellH);
        doc.addImage(descRaster.data, "JPEG", planX, blockTop, cellW, cellH);
      }
    }
  }

  return doc.output("blob");
}

export { exportMode, cellMetrics, halfHeight, contentWidth, PAGE_W, PAGE_H };