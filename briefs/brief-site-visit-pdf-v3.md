# 現場紀錄 — brief v3

Design only. Versioned for Justin’s review via Sua. Not a build, not a PREVIEW/LIVE step, not a repo.

Sample project in all mocks: 觀塘工廈翻新. Date: 2026年12月2日 (Asia/Hong_Kong). Five site-visit photos. Product name: 現場紀錄.

## What changed from v2

1. **Description may accompany a floorplan.** The previous lock (“if the right side is a floorplan, do not also show a description”) is lifted. When a 圖則 is present, an optional description sits **under the whole photo+plan row**, not in the right cell. The right cell remains the 圖則 (with or without a pin).
2. **If there is no description, show nothing.** Do not print 「沒有說明」. This applies both with and without a floorplan. When there is no floorplan and no description, keep the 2×2 grid: photo on the left, **clean empty right cell**, no placeholder text.
3. **Mark screen redesigned** so pin, pinch-zoom, pin-size, and an optional description field can all be used on a phone. Zoom and pin-size are not dropped. The 4:3 圖則 viewport stays the same size in the default and zoomed states, so the description and primary actions remain on a 390×844 first screen.
4. **Mark-screen mid-page centering** (added in this same v3, after Justin’s follow-up): the content block — 圖則, zoom/size controls, related instructions, and the optional description — is vertically centred in the space between the app bar and the docked footer. It is not packed to the top. Primary actions stay in the docked footer for thumb reach. At 320, if the block is taller than the column, it starts at the top and scrolls (centering applies as far as 320 allows).
5. **Walkthrough / confirm / skip copy rewritten** so it no longer uses the 「沒有說明」 placeholder, and no longer implies a floorplan row cannot have a description.
6. **New colour scheme** applied consistently to the mobile UI and the PDF (one palette, not two alternatives). Cleaner, cooler paper; near-black ink; a Prussian pin accent instead of v2’s vermillion.

Unchanged from v2: no cover; date top-left and project name top-right; centred footer page number; always 2×2 including skip paths; two equal halves with the whole row-block vertically centred in its half; raster 圖則 with CSS/HTML pins; 50/50 4:3 cells (now locked); privacy on-device; 繁體中文 / 圖則; 「完成」 only on the last photo — photo 3／5 (including the zoomed mark state) uses 「下一張」.

v1 and v2 files are left intact (`briefs/brief-site-visit-pdf-v1.md`, `brief-site-visit-pdf-v2.md`, `mocks/`, `mocks-v2/`, `mocks/shots-v1/`, `mocks/shots-v2/`).

## Visual direction

Quiet, practical field tool. Cleaner paper than v2’s warm beige, so photographs and the raster 圖則 sit on a clearer ground. Strong type hierarchy in near-black ink. A single precise pin accent that reads as an annotation mark, not a traffic-light signal. Large thumb-zone controls. Not cute, not a dashboard, not market-brief typography. Mobile-first (320–430px). Desktop exists only for review.

## Locked product rules

- Language: 繁體中文 for all on-screen and PDF copy. Hong Kong wording. Primary term for the floorplan is 圖則 (not 平面圖).
- PDF: A4 portrait. No cover. Page 1 is the first content page.
- Header: date left, project name right. Footer: centred page number only.
- Content grid: always 2×2. Each row is two 50/50 cells at 4:3. Do not switch to full-width photos on skip paths.
- One floorplan image for now, treated as an uploaded raster picture (photo of a paper plan, scan, or screenshot), with the pin overlaid in CSS/HTML as a percentage of the visible image box.
- Date auto-filled as today, editable.
- Photos and the floorplan stay on the device. They must not be uploaded to GitHub. The keepable output is the downloaded PDF. A short privacy line is visible before or while uploading. No account, no cloud save, no server upload, no second floorplan.
- 「完成」 is only the last photo’s primary action. On photo 3／5, including the zoomed mark state, the button is 「下一張」.
- Hard ban: do not name QEH, Block T, hospital OT, or any hospital / operating-theatre framing in the design, sample copy, filenames, alt text, comments, team notes, or briefs, except this ban statement.

## Layout judgements

### 1. Description with a floorplan

The row-block is:

- a 50/50 4:3 row: site-visit photo | 圖則 (pin overlaid if placed)
- if a description was written, a single line of 10pt text under that whole row, left-aligned, max-height 16mm, overflow hidden so a long description cannot collide with the other half or the footer

If there is no description, the under-row text is omitted. The row-block is just the photo+plan row. No placeholder.

Vertical alignment applies to the **entire row-block**: below the header, two equal halves; vertically centre the block in its half; do not pack to the top; do not stretch it to fill the half. A last odd page centres its one row-block in the top half and leaves the bottom half empty.

A mixed page (row 1 described, row 2 not) is shown so the two blocks can be different heights and still sit on their half midpoints.

### 2. No floorplan

- With a description: right cell remains the description, vertically centred in the 4:3 cell (as in v2), 50/50.
- With no description: photo on the left, right cell clean and empty — no 「沒有說明」, no hairline, no fill. The empty cell still occupies 50% width at 4:3 so the photo does not expand. Default: visually silent. (A faint rule was considered and rejected because it reads as a missing asset.)

### 3. Skip paths still use 2×2

- Floorplan uploaded, walkthrough skipped: each row is photo | the same 圖則 with no pin, no description under the row.
- No floorplan, walkthrough skipped: each row is photo | empty right cell.

### 4. Mark screen (with a floorplan)

The walkthrough shows the 圖則, one pin per photo, pinch-zoom (and zoom buttons), adjustable pin size, and an optional description field labelled 「說明（可留空）」. The description, if written, will sit under the photo+plan row in the PDF.

The 圖則 viewport stays 4:3 in both default and zoomed states (zoom scales the raster inside the same box). This keeps the description field and 「上一張」／「下一張」 on a 390×844 first screen without scrolling.

The main content block (instructions, 圖則, zoom/size controls, and the optional description) is vertically centred in the space between the app bar and the docked footer. Equal leftover space sits above and below the block; it is not packed to the top. The footer stays docked for thumb reach. Measured in Chromium at 390: block midpoint vs main midpoint delta 0px; gap above equals gap below (92.2px default, 100.3px zoomed).

At 320 the block is taller than the main column, so mid-page centering cannot apply. The block starts at the top of the column and a short scroll reveals the rest of the description field. The 圖則 and the primary actions stay reachable (actions remain at the bottom of the viewport-height shell). This is as far as 320 allows.

### 5. Long descriptions

Sample descriptions stay short (one line). If a long description would overflow its half, it wraps within a modest max height of 16mm and is clipped; it must not collide with the other half or the footer.

### 6. Pin before 「下一張」

Unchanged from v2: in the with-floorplan walkthrough, a pin is required before 「下一張」. The description may be left empty.

## Colour tokens and rationale

One proposed palette, applied to the UI and the PDF.

| Token | Hex | Role |
| --- | --- | --- |
| `--paper` | `#F5F4F1` | UI page ground |
| `--paper-deep` | `#DCDBD6` | Surround / review board |
| `--paper-raised` | `#FAFAF8` | Fields, secondary buttons |
| `--ink` | `#141413` | Primary type, primary buttons, header rule |
| `--ink-2` | `#3D3D3A` | Lede, instructions |
| `--ink-3` | `#5E5E5A` | Kickers, privacy, footer number, labels |
| `--rule` | `#C9C8C3` | Hairlines |
| `--pin` | `#1F3D6B` | Pin fill (Prussian / annotation blue) |
| `--pin-ring` | `#FFFFFF` | Pin ring |
| PDF paper | `#F7F6F3` | A4 page ground |

Why this is clearer than v2’s warm paper (`#f1ece3` ground, `#c4321a` pin):

- The paper is almost white, barely warm, so it no longer competes with the photographs or the cream of the scanned 圖則.
- Ink is cooler and darker, so title and body contrast is sharper (ink on paper 16.8:1; ink-2 9.9:1; ink-3 5.9:1 — all AA).
- The pin is a single Prussian blue, not a vermillion that can read as a traffic-light (or emergency) red. It also contrasts more strongly on the plan paper (~9:1) than v2’s red did (~5:1).
- Primary actions stay ink-filled, so the pin remains the only chromatic accent.

The first draft of this palette was kept after the one self-critique revise: it did not read muddy or low-contrast on the mocks. The revise instead fixed first-screen honesty at 320, confirm typography, and 50/50 described cells.

## Screen flow (shown in the v3 mock)

1. Project name and date (`01-project.html`), privacy line visible.
2. Ask whether there is a 圖則 (`02-floorplan-ask.html`).
3. If yes: upload one raster 圖則 (`03-floorplan-upload.html`), then upload photos (`04-photos-upload.html`). If no: upload photos (`04b-photos-upload-no-plan.html`).
4. Ask whether to go through the photos one by one (`05` with plan, `06` without).
5. If yes and with plan: mark screen with optional description (`07` default, `08` zoomed) — photo 3／5 shows 「下一張」.
6. If yes and no plan: description screen (`09-describe.html`), field may be left empty.
7. Confirm / generate (`10` marked, `11` described, `12` skip with plan, `13` skip without).
8. Done (`14-done.html`).

## User-facing strings (exact 繁體中文)

Product name in the app bar: `現場紀錄`

Privacy (shown on project, upload, and confirm screens):

`相片與圖則只留在此裝置，不會上傳。可保存的是下載的 PDF。`

Shorter variants used where the context is already a 圖則 or photos step:

`圖則只留在此裝置，不會上傳。`

`相片只留在此裝置。可保存的是下載的 PDF。`

### 項目資料 (`01-project.html`)

- Kicker: `開始`
- Title: `為這次現場紀錄命名`
- Lede: `名稱會印在每頁右上。日期會自動填上今天，亦可自行更改。`
- `項目名稱` — sample value `觀塘工廈翻新`
- `日期` — sample value `2026年12月2日`
- Note: `今日已自動填上，可更改。`
- Primary: `下一步`

### 有沒有圖則 (`02-floorplan-ask.html`)

- Kicker: `圖則`
- Title: `這次有圖則嗎？`
- Lede: `如有，之後可在圖則上標示每張相片的位置，亦可加上說明。只限一份圖則。`
- `有圖則` / `上傳一張圖則相片或掃描件。`
- `沒有圖則` / `之後可為每張相片加上說明，說明會印在相片旁邊。`

### 上載圖則 (`03-floorplan-upload.html`)

- Title: `上傳圖則`
- Lede: `可拍下紙本圖則，或選取已掃描、已截圖的圖則相片。只限一份。`
- `選擇圖則相片`
- `相片、掃描件或截圖均可`
- Sample filename: `單位圖則.jpg`
- `上一步` / `下一步`

### 上載現場相片 (`04` / `04b`)

- Kicker: `相片`
- Title: `上傳現場相片`
- Lede: `可一次選多張。相片只留在此裝置，不會上傳。`
- `選擇相片` / `可選多張`
- `已選 5 張相片。`
- `上一步` / `下一步`

### 要逐張檢視嗎（有圖則） (`05-walkthrough-ask-with-plan.html`)

- Kicker: `檢視相片`
- Title: `要逐張檢視相片嗎？`
- Lede: `逐張檢視可為每張相片在圖則上標示位置，亦可加上說明。直接匯出的話，每張相片旁邊仍會印出圖則，但不標示位置，亦不會有說明。`
- `逐張檢視` / `標示位置，亦可加上說明。`
- `直接匯出` / `每張相片旁邊為圖則，不標示位置。`

### 要逐張檢視嗎（沒有圖則） (`06-walkthrough-ask-no-plan.html`)

- Title: `要逐張檢視相片嗎？`
- Lede: `逐張檢視可為每張相片加上簡短說明。直接匯出的話，只印相片，右側留空。`
- `逐張檢視` / `為每張相片加上說明，亦可留空。`
- `直接匯出` / `只印相片，右側留空。`

### 標示位置 (`07-mark-default.html`, `08-mark-zoomed.html`)

- Progress: `第 3／5 張`
- Default instruction: `在圖則上標示此相片的位置。可用兩指縮放，並調整標記大小。說明可留空。`
- Zoomed instruction: `已放大圖則。可再調校標記大小。`
- Zoom hint: `兩指縮放圖則，或用按鈕放大。`
- `縮小` / `放大`
- `標記大小`
- Field label: `說明（可留空）`
- Placeholder: `例如：走廊近貨梯大堂`
- Sample value on photo 3: `後段門洞尺寸需覆核。`
- `上一張` / `下一張`  — never `完成` on 3／5, including the zoomed state.

### 加上說明（沒有圖則） (`09-describe.html`)

- Progress: `第 3／5 張`
- Instruction: `為此相片加上簡短說明，可留空。`
- Field label: `說明（可留空）`
- Placeholder: `例如：走廊近貨梯大堂`
- `上一張` / `下一張`

### 準備匯出

- Kicker: `匯出`
- Title: `準備匯出 PDF`
- Meta: `項目` / `觀塘工廈翻新`；`日期` / `2026年12月2日`；`相片` / `5 張`
- Marked: `每張旁邊為圖則及位置標記。已加上的說明會印在該行之下。`
- Described (no plan): `每張旁邊為說明。未加說明的右側會留空。`
- Skip with plan: `每張旁邊為圖則，不標示位置。`
- Skip without plan: `只印相片，右側留空。`
- `返回` / `匯出 PDF`

### 已下載 (`14-done.html`)

- Title: `已下載 PDF`
- Lede: `檔案已開始下載。相片與圖則仍只留在此裝置。`
- `開始新的紀錄`

### PDF content pages (no cover)

- Header left: `2026年12月2日`
- Header right: `觀塘工廈翻新`
- Footer: `1` / `2` / `3` (centred page number only)
- Sample under-row descriptions: `走廊近貨梯大堂。` / `天花喉管走線。` / `地台完成面。`
- Sample right-cell descriptions (no 圖則): `走廊近貨梯大堂。` / `天花喉管走線。` / `後段門洞尺寸需覆核。`
- No 「沒有說明」 string appears on any PDF page.

### Alt text (sample images)

- `走廊相片` / `天花喉管相片` / `門洞相片` / `窗邊相片` / `地台相片`
- `單位圖則`
- `目前相片：後段門洞`

## Acceptance

- Mobile UI at 320–430px, no horizontal overflow. Desktop Chromium may be used for review; it is not the design centre.
- Contrast AA for UI and PDF text on the proposed paper (measured in Chromium: ink 16.76:1, ink-2 9.91:1, ink-3 5.92:1, primary button 17.64:1).
- Tap targets ≥ 44px.
- A4 portrait, 210mm × 297mm. 50/50 4:3 cells (measured width delta 0.02px, ratio 1.3333).
- Two-half alignment: row-block midpoint vs half midpoint measured at 0–0.008px.
- Privacy line visible before or while uploading.
- No cover. Header / footer as specified.
- Description under a floorplan row when present; omitted when empty. Empty right cell has no placeholder.
- Mark screen: description field and primary actions on the 390×844 first screen (no scroll). Content block vertically centred between bar and footer at 390 (midDelta 0). At 320, short main-column scroll; 圖則 and actions remain reachable.
- Photo 3／5 primary action is 「下一張」 on both mark states.
- Hard ban observed.
- WebKit (iPhone Safari / iOS Chrome): **PARTIAL** — not proven on this box. Measurements are Chromium (`/usr/bin/google-chrome`).

## How to review the mock

Serve `/workspace/site-visit-pdf/mocks-v3/` (no build step). A review board is at `index.html`. Screenshots are in `/workspace/site-visit-pdf/mocks/shots-v3/`. Sua’s requested shots are named:

- `a-pdf-plan-with-desc-a4.png` — floorplan row with a description underneath
- `b-pdf-plan-no-desc-a4.png` — floorplan row with no description
- `c-ui-colour-mark-390.png` / `c-ui-colour-project-390.png` — new colour scheme on a mobile screen
- `c-pdf-colour-a4.png` — new colour scheme on a PDF page

Also see `pdf-plan-mixed-desc-a4.png` (row 1 described, row 2 clean).

Revised, mid-page-centred marker shots (Sua item d):

- `d-07-mark-default-390.png` / `d-08-mark-zoomed-390.png`
- `d-07-mark-default-320.png` / `d-07-mark-default-320-scrolled.png`
- `d-08-mark-zoomed-320.png` / `d-08-mark-zoomed-320-scrolled.png`

The same frames are also saved as `07-mark-default-*.png` and `08-mark-zoomed-*.png`.

## Questions that would change the layout

Defaults are shown; these do not block delivery.

1. **Empty right cell treatment.** Default: visually silent (no hairline, no fill). A faint rule would make the 2×2 more obvious but can look like a missing image.
2. **Under-row description alignment.** Default: 10pt, left-aligned under the whole row, no kicker. Short sample lines sit visually under the photo. A full-measure or caption-style treatment would change the typography only.
3. **A 5／5 mark screen** is not in this set. 「完成」 is reserved for that last photo and is not shown on 3／5.
