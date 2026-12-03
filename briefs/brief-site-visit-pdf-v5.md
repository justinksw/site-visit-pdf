# 現場紀錄 — brief v5

Design only. Versioned for Celine’s review, then Sua. Not a build, not a PREVIEW/LIVE step, not a repo.

Sample project: 觀塘工廈翻新. Date: 2026年12月2日 (Asia/Hong_Kong). Originally 5 site-visit photos. Product name: 現場紀錄. Use 項目 / 項目名稱, never 專案.

## What changed from v4

v4 was mark-page only and is kept as-is (full-width 3:2 photo above the 圖則). Tap-to-open the original is a build behaviour and is not redesigned here.

v5 adds one new screen: a review list after the pin/describe walkthrough (or after skipping it) and before generating the PDF. The old 準備匯出 PDF confirm screens are folded into this list so the user does not get an extra confirm tap. The list itself is the review step.

On the list, each row is one PDF entry. Drag a row up or down to change the PDF order. Drag/swipe a row left or right to remove that entry (both directions behave the same). A short undo (`已移除。` + `復原`) follows a removal; it is not a blocking confirm. If every entry is removed, a quiet empty state is shown, 匯出 PDF is disabled, and 返回 remains. Photos cannot be re-added on this screen.

The A4 2×2 PDF layout is unchanged except that reorder and removal are reflected in the output (omitted photos disappear; remaining photos follow the new list order; a last odd page still centres its one row-block in the top half). No new PDF shots: the page geometry is the same as v3.

v1–v4 files are left intact. Mark screens in `mocks-v5/` are byte-identical to v4.

## Visual direction

Quiet field-tool review list. Same type and colour language as v3/v4. Not a dashboard, not a cute card gallery, not a settings page. Rows sit from the top under the header. The footer stays docked. Mid-page centering from the mark screen does not apply here.

## Locked product rules

- 繁體中文, Hong Kong wording. 圖則 as the primary term. 項目 / 項目名稱, never 專案.
- Palette: paper `#F5F4F1`, paper-deep `#DCDBD6`, paper-raised `#FAFAF8`, ink `#141413`, ink-2 `#3D3D3A`, ink-3 `#5E5E5A`, rule `#C9C8C3`, pin `#1F3D6B`, pin-ring `#FFFFFF`, PDF paper `#F7F6F3`.
- 「完成」 only on the last walkthrough photo. Photo 3／5, including the zoomed mark state, uses 「下一張」.
- A4 PDF: no cover; date left / project name right; centred page number; always 2×2; 50/50 4:3 cells; description under the whole photo+plan row; no 「沒有說明」; empty right cell silent; raster 圖則 with CSS pin.
- Photos stay on the device. Privacy line is visible on the list, before export.
- Hard ban: do not name QEH, Block T, hospital OT, or any hospital / operating-theatre framing, except this ban statement.

## Layout judgements

### Placement and chrome

The list follows the last walkthrough screen (or the skip choice) and precedes download. Docked footer: `返回` + primary `匯出 PDF`. Context at the top: item count, and that this order is the PDF order. Instruction: `上下拖動可改次序，左右滑動可移除。` Privacy sits under the instruction so it is on the first screen. A longer list scrolls in the main column; the footer stays docked.

### Row anatomy — with a 圖則

Each row is one PDF entry: site-visit photo | that entry’s 圖則 (pin overlaid if placed; the same 圖則 with no pin if the walkthrough was skipped). 50/50, 4:3 cells. A trailing 44×44 three-line drag handle makes reorder discoverable without a long-press-only gesture. If that entry has a description, one line sits under the pair; if not, nothing is shown (no 「沒有說明」).

No list index is added; pin numerals remain the walkthrough markers, not the PDF order. Visual order is top to bottom.

Cell sizes are as large as a 44px handle and a 320–430 width will allow at 4:3 (see acceptance). At 390 the photo cell is 162×121.5, inside the 112–128px default band. At 320 the same 4:3 + handle constraint yields 127×95.3 — shorter than 112, but still far larger than a 56px thumb, and the corridor / door / ceiling remain recognisable. Cells were not made taller than 4:3 at 320, because that would overflow or break the 50/50 ratio.

The default mock uses five entries, mixed: 1 pinned + description, 2 pinned, 3 pinned + description, 4 unpinned, 5 pinned.

### Row anatomy — no 圖則

The site-visit photo only, filling the row at 16:9 (handle stays). No empty 圖則 frame or placeholder tile. The same handle and swipe-to-remove behaviour. The photo is larger than a with-plan half-cell, so the leftover space is not an empty band.

### Reorder

Dragging a row up or down changes the list order, which is the PDF order. The mid-drag mock shows entry 3 (door) lifted over a drop slot between entries 1 and 2; entry 2 (ceiling) and the rest have shifted down; a quiet band of the slot remains visible below the lifted row, with a short horizontal offset and shadow so the row reads as picked up.

### Remove

Swipe left or right removes the entry; both directions do the same thing. The mid-swipe mock shows a left swipe, revealing a `移除` action on the right (ink panel, light type). After removal, the list of four remaining entries is shown in the new order (entry 2 / 天花喉管 is gone) with an undo bar: `已移除。` and `復原`. If every entry is removed: heading `沒有相片可匯出。`, then `可返回上一步。`, then the privacy line (privacy does not sit between those two lines). 匯出 PDF disabled, 返回 still works. No way to re-add photos on this screen.

### Empty and short lists

Rows are not stretched to fill the column. A short list (or the empty state) sits from the top under the header. The leftover paper below is intentional.

## User-facing strings (this screen)

- `5 張相片，此次序即 PDF 次序。` / `4 張相片，此次序即 PDF 次序。`
- `上下拖動可改次序，左右滑動可移除。`
- `相片與圖則只留在此裝置。可保存的是下載的 PDF。`
- Handle: `拖動以改次序`
- `移除`
- `已移除。` / `復原`
- Empty: `沒有相片可匯出。` / `可返回上一步。`
- `返回` / `匯出 PDF`
- Sample captions: `走廊近貨梯大堂。` / `後段門洞尺寸需覆核。`

All other screens keep their v4 / v3 strings, including 項目 (not 專案) and 「下一張」 on mark 3／5.

## Screen flow

1–4 and the mark / describe screens are unchanged from v4, except these links into the list:

- Skip with a 圖則 (`05` 直接匯出) → `15-list-skip-plan.html` (five unpinned 圖則, no descriptions)
- Skip without a 圖則 (`06` 直接匯出) → `15-list-no-plan.html`
- After a no-圖則 walkthrough, the v5 mock uses the same 3／5 shortcut v4 used for confirm: `09` 下一張 → `15-list-no-plan.html`
- After a with-圖則 walkthrough, the list is `15-list-default.html`. A 5／5 mark state with 「完成」 is still not mocked; `07` / `08` still show 3／5 下一張 only
- `匯出 PDF` → `14-done.html`

List states: default, mid-drag, mid-swipe, after-remove + undo, no-plan, empty, and skip-unpinned (flow complete, not a required shot).

## Acceptance

Measured in Chromium (`executable_path=/usr/bin/google-chrome`), mocks served from `http://127.0.0.1:8788`.

| Viewport | Photo / 圖則 cell (CSS) | Full rows above the footer (default list) | Overflow X |
| --- | --- | --- | --- |
| 320×568 | 127×95.3 (4:3) | 2 full rows (a third peeks) + instruction + privacy + footer | None |
| 360×800 | 147×110.3 (4:3) | 4 full rows | None |
| 390×844 | 162×121.5 (4:3) | 4 full rows (a fifth peeks) | None |
| 430×932 | 182×136.5 (4:3) | 4 full rows (a fifth peeks) | None |

- Contrast tokens unchanged from v3 (AA). All measured taps (buttons, handles, 復原) ≥ 44px.
- Mid-drag at 390 is readable: lifted row, visible drop slot, following rows shifted.
- Mid-swipe at 390 is readable: left swipe, 移除 on the right. Brief states both directions remove.
- After one removal: 4 entries, count line updated, undo bar `已移除。` / `復原` above the footer. The fourth row is slightly clipped by the undo bar and needs a short scroll — noted as a leftover weakness.
- Empty state: 匯出 PDF disabled, 返回 enabled, no duplicate heading, no re-add control.
- No-plan list: photo only, no empty 圖則 frame, same handle and interactions.
- 「下一張」 on mark 3／5 default and zoomed (files byte-identical to v4).
- No 專案. No 「沒有說明」. No banned site names.
- PDF 2×2 rules unchanged except order and omission.
- WebKit (iPhone Safari / iOS Chrome): **PARTIAL** — not proven on this box.

## How to review the mock

Serve `/workspace/site-visit-pdf/mocks-v5/` (no build step). Review board: `index.html`. Key shots in `/workspace/site-visit-pdf/mocks/shots-v5/`:

- `15-list-default-320.png` / `15-list-default-390.png` / `15-list-default-430.png` (also 360, plus scrolled defaults)
- `15-list-drag-390.png`
- `15-list-swipe-390.png`
- `15-list-removed-390.png`
- `15-list-no-plan-390.png`
- `15-list-empty-390.png`

## Questions that would change the layout

Defaults are shown; these do not block delivery.

1. **320 cell height (95px)** is below the 112–128px band because a 44px handle and 4:3 50/50 cannot both fit taller cells at 320. The scenes remain recognisable. A taller cell would require dropping 4:3 or the handle width.
2. **After-remove + undo** at 390 clips the last of four rows slightly behind the undo bar. A shorter list-head or a floating undo that overlays rather than shrinking the column would change this.
3. A last-photo 「完成」 leading into the list is still not mocked.
