#!/usr/bin/env node
/** Static layout checks for A4 2×2 / 4:3 grid (v3). */
const PAGE_W = 210;
const PAD_L = 14;
const PAD_R = 14;
const ROW_GAP = 5;
const cw = PAGE_W - PAD_L - PAD_R;
const cellW = (cw - ROW_GAP) / 2;
const cellH = (cellW * 3) / 4;
const ratio = cellW / cellH;
const okRatio = Math.abs(ratio - 4 / 3) < 0.001;
const half = (297 - 12 - 10 - 9.55 - 9.2) / 2;
console.log(
  JSON.stringify(
    {
      ok: okRatio && Math.abs(cellW * 2 + ROW_GAP - cw) < 0.02,
      contentWidthMm: cw,
      cellW,
      cellH,
      aspectRatio: +ratio.toFixed(4),
      halfHeightMm: +half.toFixed(3),
    },
    null,
    2,
  ),
);