import { buildPdfBlob } from "./pdf.js";
import { bindExportList, HANDLE_SVG } from "./list.js";

/** @typedef {{ file: File, url: string, description?: string, pin?: {x:number,y:number}, pinSize?: number, planZoom?: number, planOrigin?: {x:number,y:number}, planPanX?: number, planPanY?: number }} PhotoEntry */

const root = document.getElementById("app");

function hkTodayString() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const [y, m, d] = fmt.format(now).split("-");
  return `${y}年${Number(m)}月${Number(d)}日`;
}

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function safeFilename(name) {
  const base = (name || "現場紀錄").replace(/[/\\?%*:|"<>]/g, "-").trim();
  return `${base || "現場紀錄"}-紀錄.pdf`;
}

/** @type {() => object} */
function initialState() {
  return {
    screen: "project",
    projectName: "",
    dateStr: hkTodayString(),
    hasFloorplan: null,
    floorplan: null,
    photos: [],
    walkthrough: null,
    photoIndex: 0,
    backTarget: "project",
    photoLightboxOpen: false,
    exportQueue: [],
    lastRemoved: null,
    listBackTarget: "walkthrough-ask",
  };
}

let state = initialState();

function setState(patch) {
  const next = { ...state, ...patch };
  if (next.screen !== "mark" && next.screen !== state.screen) {
    next.photoLightboxOpen = false;
  }
  state = next;
  render();
}

function revokeUrls(prev) {
  prev.photos?.forEach((p) => URL.revokeObjectURL(p.url));
  if (prev.floorplan?.url) URL.revokeObjectURL(prev.floorplan.url);
}

function resetApp() {
  revokeUrls(state);
  state = initialState();
  render();
}

function barHtml(step) {
  const stepHtml = step ? `<span class="step-index">${escapeHtml(step)}</span>` : "";
  return `
    <header class="app-bar">
      <span class="brand">現場紀錄<span class="preview-badge" aria-label="預覽版本">PREVIEW · 預覽</span></span>
      <div class="bar-end">${stepHtml}</div>
    </header>`;
}

function footerHtml(left, right) {
  const L = left
    ? `<button type="button" class="btn btn-secondary" data-action="${left.action}" ${left.disabled ? 'disabled aria-disabled="true"' : ""}>${left.label}</button>`
    : "";
  const R = right
    ? `<button type="button" class="btn btn-primary${right.disabled ? " is-disabled" : ""}" data-action="${right.action}" ${right.disabled ? 'disabled aria-disabled="true"' : ""}>${right.label}</button>`
    : "";
  return `<footer class="app-footer">${L}${R}</footer>`;
}

function renderProject() {
  return `
    ${barHtml("1／4")}
    <main class="app-main">
      <p class="kicker">開始</p>
      <h1>為這次現場紀錄命名</h1>
      <p class="lede">名稱會印在每頁右上。日期會自動填上今天，亦可自行更改。</p>
      <div class="stack">
        <div>
          <label class="field-label" for="name">項目名稱</label>
          <input class="field" id="name" name="name" value="${escapeHtml(state.projectName)}" autocomplete="off">
        </div>
        <div>
          <label class="field-label" for="date">日期</label>
          <input class="field" id="date" name="date" value="${escapeHtml(state.dateStr)}" autocomplete="off">
          <p class="field-note">今日已自動填上，可更改。</p>
        </div>
      </div>
      <p class="privacy">相片與圖則只留在此裝置，不會上傳。可保存的是下載的 PDF。</p>
    </main>
    ${footerHtml(null, { label: "下一步", action: "project-next" })}
  `;
}

function renderFloorplanAsk() {
  return `
    ${barHtml("2／4")}
    <main class="app-main">
      <p class="kicker">圖則</p>
      <h1>這次有圖則嗎？</h1>
      <p class="lede">如有，之後可在圖則上標示每張相片的位置，亦可加上說明。只限一份圖則。</p>
      <div class="choices">
        <button type="button" class="choice" data-action="has-plan-yes">
          <span class="choice-title">有圖則</span>
          <span class="choice-sub">上傳一張圖則相片或掃描件。</span>
        </button>
        <button type="button" class="choice" data-action="has-plan-no">
          <span class="choice-title">沒有圖則</span>
          <span class="choice-sub">之後可為每張相片加上說明，說明會印在相片旁邊。</span>
        </button>
      </div>
    </main>
    ${footerHtml({ label: "上一步", action: "back-project" }, null)}
  `;
}

function renderFloorplanUpload() {
  const name = state.floorplan ? escapeHtml(state.floorplan.file.name) : "";
  const preview = state.floorplan
    ? `<div class="plan-viewport plan-viewport--static" aria-label="已選圖則預覽">
        <div class="plan-fit">
          <img class="plan-raster" src="${state.floorplan.url}" alt="已選圖則" draggable="false">
        </div>
      </div>`
    : "";
  const chip = state.floorplan
    ? `<p class="file-chip"><span>${name}</span></p>`
    : "";
  return `
    ${barHtml("2／4")}
    <main class="app-main">
      <p class="kicker">圖則</p>
      <h1>上傳圖則</h1>
      <p class="lede">可拍下紙本圖則，或選取已掃描、已截圖的圖則相片。只限一份。</p>
      <div class="drop">
        <button type="button" class="drop-btn" data-action="pick-floorplan">
          <span class="drop-title">選擇圖則相片</span>
          <span class="drop-sub">相片、掃描件或截圖均可</span>
        </button>
      </div>
      ${preview}
      ${chip}
      <p class="privacy">圖則只留在此裝置，不會上傳。</p>
      <input class="hidden-input" type="file" accept="image/*" data-input="floorplan">
    </main>
    ${footerHtml(
      { label: "上一步", action: "back-floorplan-ask" },
      { label: "下一步", action: "floorplan-next", disabled: !state.floorplan },
    )}
  `;
}

function renderPhotosUpload() {
  const n = state.photos.length;
  const thumbs = state.photos
    .map(
      (p, i) =>
        `<figure><img src="${p.url}" alt="相片 ${i + 1}"></figure>`,
    )
    .join("");
  const priv = state.hasFloorplan
    ? "相片與圖則只留在此裝置，不會上傳。可保存的是下載的 PDF。"
    : "相片只留在此裝置。可保存的是下載的 PDF。";
  const back = state.hasFloorplan ? "back-floorplan-upload" : "back-floorplan-ask";
  return `
    ${barHtml(state.hasFloorplan ? "3／4" : "2／4")}
    <main class="app-main">
      <p class="kicker">相片</p>
      <h1>上傳現場相片</h1>
      <p class="lede">可一次選多張。相片只留在此裝置，不會上傳。</p>
      <div class="drop">
        <button type="button" class="drop-btn" data-action="pick-photos">
          <span class="drop-title">選擇相片</span>
          <span class="drop-sub">可選多張</span>
        </button>
      </div>
      ${n ? `<div class="thumbs">${thumbs}</div><p class="field-note">已選 ${n} 張相片。</p>` : ""}
      <p class="privacy">${priv}</p>
      <input class="hidden-input" type="file" accept="image/*" multiple data-input="photos">
    </main>
    ${footerHtml(
      { label: "上一步", action: back },
      { label: "下一步", action: "photos-next", disabled: n === 0 },
    )}
  `;
}

function renderWalkthroughAsk() {
  const withPlan = state.hasFloorplan;
  if (withPlan) {
    return `
      ${barHtml("4／4")}
      <main class="app-main">
        <p class="kicker">檢視相片</p>
        <h1>要逐張檢視相片嗎？</h1>
        <p class="lede">逐張檢視可為每張相片在圖則上標示位置，亦可加上說明。直接匯出的話，每張相片旁邊仍會印出圖則，但不標示位置，亦不會有說明。</p>
        <div class="choices">
          <button type="button" class="choice" data-action="walk-yes">
            <span class="choice-title">逐張檢視</span>
            <span class="choice-sub">標示位置，亦可加上說明。</span>
          </button>
          <button type="button" class="choice" data-action="walk-no">
            <span class="choice-title">直接匯出</span>
            <span class="choice-sub">每張相片旁邊為圖則，不標示位置。</span>
          </button>
        </div>
      </main>
      ${footerHtml({ label: "上一步", action: "back-photos" }, null)}
    `;
  }
  return `
    ${barHtml("3／4")}
    <main class="app-main">
      <p class="kicker">檢視相片</p>
      <h1>要逐張檢視相片嗎？</h1>
      <p class="lede">逐張檢視可為每張相片加上簡短說明。直接匯出的話，只印相片，右側留空。</p>
      <div class="choices">
        <button type="button" class="choice" data-action="walk-yes">
          <span class="choice-title">逐張檢視</span>
          <span class="choice-sub">為每張相片加上說明，亦可留空。</span>
        </button>
        <button type="button" class="choice" data-action="walk-no">
          <span class="choice-title">直接匯出</span>
          <span class="choice-sub">只印相片，右側留空。</span>
        </button>
      </div>
    </main>
    ${footerHtml({ label: "上一步", action: "back-photos" }, null)}
  `;
}

function currentPhoto() {
  return state.photos[state.photoIndex];
}

function walkProgress() {
  const n = state.photos.length;
  return `${state.photoIndex + 1}／${n}`;
}

function walkProgressLong() {
  return `第 ${state.photoIndex + 1}／${state.photoIndex + 1 === state.photos.length ? state.photos.length : state.photos.length} 張`.replace(
    /第 (\d+)／\d+ 張/,
    () => `第 ${state.photoIndex + 1}／${state.photos.length} 張`,
  );
}

function photoLightboxHtml(url) {
  if (!state.photoLightboxOpen) return "";
  return `
    <div class="photo-lightbox" role="dialog" aria-modal="true" aria-label="查看原圖">
      <button type="button" class="photo-lightbox__backdrop" data-action="close-photo-lightbox" aria-label="關閉"></button>
      <div class="photo-lightbox__frame">
        <img class="photo-lightbox__img" src="${url}" alt="目前相片原圖" decoding="async">
        <button type="button" class="btn btn-secondary photo-lightbox__close" data-action="close-photo-lightbox">關閉</button>
      </div>
    </div>`;
}

function renderMark() {
  const p = currentPhoto();
  const n = state.photos.length;
  const idx = state.photoIndex + 1;
  const zoom = p.planZoom ?? 1;
  const isZoomed = zoom > 1.05;
  const pinSize = p.pinSize ?? 18;
  const origin = p.planOrigin ?? { x: 50, y: 50 };
  const panX = p.planPanX ?? 0;
  const panY = p.planPanY ?? 0;
  const pin = p.pin;
  const pinHtml = pin
    ? `<span class="pin" style="--x:${pin.x}%;--y:${pin.y}%;--pin-size:${pinSize}px">${idx}</span>`
    : "";
  const instr = isZoomed
    ? "已放大圖則。可再調校標記大小。"
    : "在圖則上標示此相片的位置。可用兩指縮放，並調整標記大小。說明可留空。";
  const desc = escapeHtml(p.description || "");
  const planUrl = state.floorplan.url;
  const last = idx === n;
  const nextLabel = last ? "完成" : "下一張";
  const needPin = !pin;

  return `
    ${barHtml(`${idx}／${n}`)}
    <main class="app-main is-mark">
      <div class="mark-block">
        <div class="walk-head walk-head--mark">
          <div class="walk-meta">
            <p class="walk-progress">${walkProgressLong()}</p>
            <p class="walk-instr">${instr}</p>
          </div>
        </div>
        <button type="button" class="mark-photo-btn" data-action="open-photo-lightbox" aria-label="查看原圖">
          <img class="mark-photo" src="${p.url}" alt="" aria-hidden="true">
        </button>
        <div class="plan-viewport ${isZoomed ? "is-zoomed" : ""}" data-plan-viewport style="--plan-zoom:${zoom};--plan-origin-x:${origin.x}%;--plan-origin-y:${origin.y}%;--plan-pan-x:${panX}px;--plan-pan-y:${panY}px">
          <div class="plan-fit">
            <div class="plan-fit-inner">
              <img class="plan-raster" src="${planUrl}" alt="圖則" draggable="false">
              <div class="plan-pins">${pinHtml}</div>
            </div>
          </div>
        </div>
        <div class="plan-controls">
          <div class="zoom-row">
            <span class="zoom-hint">兩指縮放圖則，或用按鈕放大。</span>
            <button type="button" class="ctrl-btn" data-action="zoom-out" ${zoom <= 1 ? 'disabled aria-disabled="true"' : ""}>縮小</button>
            <button type="button" class="ctrl-btn" data-action="zoom-in" ${zoom >= 3 ? 'disabled aria-disabled="true"' : ""}>放大</button>
          </div>
          <div class="size-row">
            <span class="size-label">標記大小</span>
            <button type="button" class="ctrl-btn" data-action="pin-smaller" aria-label="縮小標記">−</button>
            <input type="range" class="size-range" min="12" max="28" value="${pinSize}" data-action="pin-range" aria-label="標記大小">
            <button type="button" class="ctrl-btn" data-action="pin-larger" aria-label="放大標記">+</button>
          </div>
        </div>
        <div class="mark-desc">
          <label class="field-label" for="desc">說明（可留空）</label>
          <textarea class="field" id="desc" data-field="description" placeholder="例如：走廊近貨梯大堂">${desc}</textarea>
        </div>
      </div>
    </main>
    ${footerHtml(
      { label: "上一張", action: "photo-prev", disabled: idx === 1 },
      { label: nextLabel, action: "photo-next-mark", disabled: needPin },
    )}
    ${photoLightboxHtml(p.url)}
  `;
}

function renderDescribe() {
  const p = currentPhoto();
  const n = state.photos.length;
  const idx = state.photoIndex + 1;
  const desc = escapeHtml(p.description || "");
  const last = idx === n;
  const nextLabel = last ? "完成" : "下一張";
  return `
    ${barHtml(`${idx}／${n}`)}
    <main class="app-main">
      <div class="walk-head">
        <img class="photo-thumb" src="${p.url}" alt="目前相片">
        <div class="walk-meta">
          <p class="walk-progress">${walkProgressLong()}</p>
          <p class="walk-instr">為此相片加上簡短說明，可留空。</p>
        </div>
      </div>
      <img class="walk-photo" src="${p.url}" alt="目前相片">
      <div class="mark-desc">
        <label class="field-label" for="desc">說明（可留空）</label>
        <textarea class="field" id="desc" data-field="description" placeholder="例如：走廊近貨梯大堂">${desc}</textarea>
      </div>
    </main>
    ${footerHtml(
      { label: "上一張", action: "photo-prev", disabled: idx === 1 },
      { label: nextLabel, action: "photo-next-desc" },
    )}
  `;
}

function goToList(backTarget) {
  setState({
    screen: "list",
    exportQueue: [...state.photos],
    lastRemoved: null,
    listBackTarget: backTarget,
    photoLightboxOpen: false,
  });
}

function reorderExport(from, to) {
  const q = state.exportQueue.slice();
  if (from < 0 || from >= q.length || to < 0 || to >= q.length) return;
  const [item] = q.splice(from, 1);
  q.splice(to, 0, item);
  setState({ exportQueue: q });
}

function removeExport(index) {
  const q = state.exportQueue.slice();
  const [item] = q.splice(index, 1);
  setState({
    exportQueue: q,
    lastRemoved: q.length > 0 ? { item, index } : null,
  });
}

function undoRemove() {
  if (!state.lastRemoved) return;
  const q = state.exportQueue.slice();
  const { item, index } = state.lastRemoved;
  q.splice(Math.min(index, q.length), 0, item);
  setState({ exportQueue: q, lastRemoved: null });
}

function renderListEntry(p, index, hasPlan, walk, planUrl) {
  const desc = (p.description || "").trim();
  const descHtml = desc ? `<p class="entry-desc">${escapeHtml(desc)}</p>` : "";
  const photoOnly = !hasPlan;
  const entryClass = photoOnly ? "entry is-photo-only" : "entry";
  const showPin = hasPlan && walk && p.pin;
  const pinHtml = showPin
    ? `<span class="pin" style="--x:${p.pin.x}%;--y:${p.pin.y}%;--pin-size:16px">${p.markerNum}</span>`
    : "";
  const planCell =
    hasPlan && planUrl
      ? `<div class="cell cell-plan">
          <div class="plan-box">
            <img class="plan-raster" src="${planUrl}" alt="圖則" draggable="false">
            ${pinHtml}
          </div>
        </div>`
      : "";
  const pairInner = photoOnly
    ? `<div class="pair"><div class="cell cell-photo"><img src="${p.url}" alt=""></div></div>`
    : `<div class="pair">
        <div class="cell cell-photo"><img src="${p.url}" alt=""></div>
        ${planCell}
      </div>`;
  return `
    <li class="${entryClass}" data-index="${index}">
      <span class="swipe-action" aria-hidden="true">移除</span>
      <div class="entry-row">
        <div class="entry-body">
          ${pairInner}
          ${descHtml}
        </div>
        <button type="button" class="handle" aria-label="拖動以改次序">${HANDLE_SVG}</button>
      </div>
    </li>`;
}

function renderList() {
  const q = state.exportQueue;
  const empty = q.length === 0;
  const countLine = empty
    ? "沒有相片可匯出。"
    : `${q.length} 張相片，此次序即 PDF 次序。`;
  const instrLine = empty
    ? "可返回上一步。"
    : "上下拖動可改次序，左右滑動可移除。";
  const hasPlan = state.hasFloorplan;
  const walk = state.walkthrough === true;
  const planUrl = state.floorplan?.url;
  const entries = empty
    ? ""
    : `<ul class="entry-list">${q.map((p, i) => renderListEntry(p, i, hasPlan, walk, planUrl)).join("")}</ul>`;
  const undoBar =
    state.lastRemoved && q.length > 0
      ? `<div class="undo-bar" role="status">
          <p class="undo-msg">已移除。</p>
          <button type="button" class="undo-action" data-action="list-undo">復原</button>
        </div>`
      : "";
  const exportDisabled = empty;
  return `
    ${barHtml("")}
    <main class="app-main app-main--list">
      <div class="list-head">
        <p class="list-count">${countLine}</p>
        <p class="list-instr">${instrLine}</p>
        <p class="privacy">相片與圖則只留在此裝置。可保存的是下載的 PDF。</p>
      </div>
      ${entries}
    </main>
    ${undoBar}
    ${footerHtml(
      { label: "返回", action: "list-back" },
      {
        label: "匯出 PDF",
        action: "export-pdf",
        disabled: exportDisabled,
      },
    )}
  `;
}

function renderDone() {
  return `
    ${barHtml("")}
    <main class="app-main">
      <div class="done-mark" aria-hidden="true">↓</div>
      <h1>已下載 PDF</h1>
      <p class="lede">檔案已開始下載。相片與圖則仍只留在此裝置。</p>
    </main>
    ${footerHtml(null, { label: "開始新的紀錄", action: "restart" })}
  `;
}

function render() {
  let html = "";
  switch (state.screen) {
    case "project":
      html = renderProject();
      break;
    case "floorplan-ask":
      html = renderFloorplanAsk();
      break;
    case "floorplan-upload":
      html = renderFloorplanUpload();
      break;
    case "photos":
      html = renderPhotosUpload();
      break;
    case "walkthrough-ask":
      html = renderWalkthroughAsk();
      break;
    case "mark":
      html = renderMark();
      break;
    case "describe":
      html = renderDescribe();
      break;
    case "list":
      html = renderList();
      break;
    case "done":
      html = renderDone();
      break;
    default:
      html = renderProject();
  }
  root.innerHTML = html;
  bindScreen();
}

let lightboxKeyHandler = null;

function bindScreen() {
  if (lightboxKeyHandler) {
    document.removeEventListener("keydown", lightboxKeyHandler);
    lightboxKeyHandler = null;
  }
  root.querySelectorAll("[data-action]").forEach((el) => {
    el.addEventListener("click", onAction);
  });
  root.querySelectorAll(".photo-lightbox__frame").forEach((frame) => {
    frame.addEventListener("click", (e) => e.stopPropagation());
  });
  if (state.photoLightboxOpen) {
    lightboxKeyHandler = (e) => {
      if (e.key === "Escape") setState({ photoLightboxOpen: false });
    };
    document.addEventListener("keydown", lightboxKeyHandler);
    const closeBtn = root.querySelector(".photo-lightbox__close");
    closeBtn?.focus();
  }
  const name = root.querySelector("#name");
  const date = root.querySelector("#date");
  if (name) {
    name.addEventListener("input", (e) => {
      state.projectName = e.target.value;
    });
  }
  if (date) {
    date.addEventListener("input", (e) => {
      state.dateStr = e.target.value;
    });
  }
  root.querySelectorAll("[data-field]").forEach((el) => {
    el.addEventListener("input", (e) => {
      const photos = state.photos.slice();
      const p = { ...photos[state.photoIndex], [e.target.dataset.field]: e.target.value };
      photos[state.photoIndex] = p;
      state = { ...state, photos };
    });
  });
  const plan = root.querySelector("[data-plan-viewport]");
  if (plan) bindPlanViewport(plan);

  const entryList = root.querySelector(".entry-list");
  if (entryList) {
    bindExportList(root, {
      onReorder: reorderExport,
      onRemove: removeExport,
    });
  }

  const floorIn = root.querySelector('[data-input="floorplan"]');
  if (floorIn) {
    floorIn.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (state.floorplan?.url) URL.revokeObjectURL(state.floorplan.url);
      setState({ floorplan: { file, url: URL.createObjectURL(file) } });
    });
  }
  const photoIn = root.querySelector('[data-input="photos"]');
  if (photoIn) {
    photoIn.addEventListener("change", (e) => {
      const files = [...(e.target.files || [])];
      if (!files.length) return;
      state.photos.forEach((p) => URL.revokeObjectURL(p.url));
      const photos = files.map((file, i) => ({
        file,
        url: URL.createObjectURL(file),
        description: "",
        pinSize: 18,
        planZoom: 1,
        planOrigin: { x: 50, y: 50 },
        planPanX: 0,
        planPanY: 0,
        markerNum: i + 1,
      }));
      setState({ photos });
    });
  }
}

function planImageRect(viewport, img) {
  const cw = viewport.clientWidth;
  const ch = viewport.clientHeight;
  const ir = img.naturalWidth / img.naturalHeight;
  const cr = cw / ch;
  let w, h, x, y;
  if (ir > cr) {
    w = cw;
    h = cw / ir;
    x = 0;
    y = (ch - h) / 2;
  } else {
    h = ch;
    w = h * ir;
    x = (cw - w) / 2;
    y = 0;
  }
  return { x, y, w, h, vw: cw, vh: ch };
}

function viewportToPlanPercent(viewport, img, vx, vy) {
  const photo = state.photos[state.photoIndex];
  const zoom = photo.planZoom ?? 1;
  const ox = ((photo.planOrigin?.x ?? 50) / 100) * viewport.clientWidth;
  const oy = ((photo.planOrigin?.y ?? 50) / 100) * viewport.clientHeight;
  const panX = photo.planPanX ?? 0;
  const panY = photo.planPanY ?? 0;
  const ix = ox + (vx - ox - panX) / zoom;
  const iy = oy + (vy - oy - panY) / zoom;
  const r = planImageRect(viewport, img);
  if (ix < r.x || ix > r.x + r.w || iy < r.y || iy > r.y + r.h) return null;
  return {
    x: ((ix - r.x) / r.w) * 100,
    y: ((iy - r.y) / r.h) * 100,
  };
}

function bindPlanViewport(viewport) {
  const img = viewport.querySelector(".plan-raster");
  let pinching = false;
  let pinchDist = 0;
  let pinchZoom = 1;
  let dragging = false;
  let didDrag = false;
  let panStart = { x: 0, y: 0 };
  let panOrigin = { x: 0, y: 0 };
  const dragThreshold = 8;

  function patchPhoto(patch, rerender = false) {
    const photos = state.photos.slice();
    photos[state.photoIndex] = { ...photos[state.photoIndex], ...patch };
    if (rerender) setState({ photos });
    else state = { ...state, photos };
  }

  function placePin(clientX, clientY) {
    if (state.photoLightboxOpen) return;
    const rect = viewport.getBoundingClientRect();
    const vx = clientX - rect.left;
    const vy = clientY - rect.top;
    const pin = viewportToPlanPercent(viewport, img, vx, vy);
    if (!pin) return;
    patchPhoto({ pin }, true);
  }

  function onPointerDown(e) {
    if (state.photoLightboxOpen) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const photo = state.photos[state.photoIndex];
    const zoom = photo.planZoom ?? 1;
    if (zoom <= 1.01) {
      dragging = false;
      didDrag = false;
      return;
    }
    dragging = true;
    didDrag = false;
    panStart = { x: e.clientX, y: e.clientY };
    panOrigin = { x: photo.planPanX ?? 0, y: photo.planPanY ?? 0 };
    viewport.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e) {
    if (pinching) return;
    if (!dragging) return;
    const photo = state.photos[state.photoIndex];
    if ((photo.planZoom ?? 1) <= 1.01) return;
    const dx = e.clientX - panStart.x;
    const dy = e.clientY - panStart.y;
    if (!didDrag && Math.hypot(dx, dy) < dragThreshold) return;
    didDrag = true;
    patchPhoto({ planPanX: panOrigin.x + dx, planPanY: panOrigin.y + dy });
    const inner = viewport.querySelector(".plan-fit-inner");
    if (inner) {
      inner.style.setProperty("--plan-pan-x", `${panOrigin.x + dx}px`);
      inner.style.setProperty("--plan-pan-y", `${panOrigin.y + dy}px`);
    }
  }

  function onPointerUp(e) {
    if (state.photoLightboxOpen) return;
    if (dragging) {
      dragging = false;
      try {
        viewport.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      if (!didDrag) {
        placePin(e.clientX, e.clientY);
      } else {
        render();
      }
      return;
    }
    if (pinching) return;
    placePin(e.clientX, e.clientY);
  }

  viewport.addEventListener("pointerdown", onPointerDown);
  viewport.addEventListener("pointermove", onPointerMove);
  viewport.addEventListener("pointerup", onPointerUp);
  viewport.addEventListener("pointercancel", () => {
    dragging = false;
  });

  viewport.addEventListener(
    "touchstart",
    (e) => {
      if (state.photoLightboxOpen) return;
      if (e.touches.length === 2) {
        pinching = true;
        dragging = false;
        const [a, b] = e.touches;
        pinchDist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        pinchZoom = state.photos[state.photoIndex].planZoom ?? 1;
        const rect = viewport.getBoundingClientRect();
        const mx = (a.clientX + b.clientX) / 2 - rect.left;
        const my = (a.clientY + b.clientY) / 2 - rect.top;
        const ox = (mx / rect.width) * 100;
        const oy = (my / rect.height) * 100;
        patchPhoto({ planOrigin: { x: ox, y: oy } });
      }
    },
    { passive: true },
  );

  viewport.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length !== 2 || !pinching) return;
      const [a, b] = e.touches;
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      const next = Math.min(3, Math.max(1, pinchZoom * (dist / pinchDist)));
      patchPhoto({ planZoom: next }, true);
    },
    { passive: true },
  );

  viewport.addEventListener(
    "touchend",
    () => {
      pinching = false;
    },
    { passive: true },
  );
}

function adjustPinSize(delta) {
  const photos = state.photos.slice();
  const cur = photos[state.photoIndex].pinSize ?? 18;
  photos[state.photoIndex] = {
    ...photos[state.photoIndex],
    pinSize: Math.min(28, Math.max(12, cur + delta)),
  };
  setState({ photos });
}

function adjustZoom(delta) {
  const photos = state.photos.slice();
  const cur = photos[state.photoIndex].planZoom ?? 1;
  const next = Math.min(3, Math.max(1, +(cur + delta).toFixed(2)));
  const patch = { planZoom: next };
  if (next <= 1) {
    patch.planPanX = 0;
    patch.planPanY = 0;
  }
  photos[state.photoIndex] = { ...photos[state.photoIndex], ...patch };
  setState({ photos });
}

function onAction(e) {
  const action = e.currentTarget.dataset.action;
  if (!action) return;

  switch (action) {
    case "project-next": {
      const nameEl = root.querySelector("#name");
      const dateEl = root.querySelector("#date");
      if (nameEl) state.projectName = nameEl.value;
      if (dateEl) state.dateStr = dateEl.value;
      setState({ screen: "floorplan-ask" });
      break;
    }
    case "back-project":
      setState({ screen: "project" });
      break;
    case "has-plan-yes":
      setState({ hasFloorplan: true, screen: "floorplan-upload" });
      break;
    case "has-plan-no":
      setState({ hasFloorplan: false, floorplan: null, screen: "photos" });
      break;
    case "back-floorplan-ask":
      setState({ screen: "floorplan-ask" });
      break;
    case "pick-floorplan":
      root.querySelector('[data-input="floorplan"]')?.click();
      break;
    case "floorplan-next":
      setState({ screen: "photos" });
      break;
    case "back-floorplan-upload":
      setState({ screen: "floorplan-upload" });
      break;
    case "pick-photos":
      root.querySelector('[data-input="photos"]')?.click();
      break;
    case "photos-next":
      setState({ screen: "walkthrough-ask" });
      break;
    case "back-photos":
      setState({ screen: "photos" });
      break;
    case "walk-yes": {
      const backTarget = state.hasFloorplan ? "mark" : "describe";
      setState({
        walkthrough: true,
        photoIndex: 0,
        screen: state.hasFloorplan ? "mark" : "describe",
        backTarget,
      });
      break;
    }
    case "walk-no":
      state.walkthrough = false;
      goToList("walkthrough-ask");
      break;
    case "zoom-in":
      adjustZoom(0.35);
      break;
    case "zoom-out":
      adjustZoom(-0.35);
      break;
    case "pin-smaller":
      adjustPinSize(-2);
      break;
    case "pin-larger":
      adjustPinSize(2);
      break;
    case "pin-range": {
      const photos = state.photos.slice();
      photos[state.photoIndex] = {
        ...photos[state.photoIndex],
        pinSize: Number(e.currentTarget.value),
      };
      setState({ photos });
      break;
    }
    case "photo-prev":
      if (state.photoIndex > 0) {
        setState({ photoIndex: state.photoIndex - 1, photoLightboxOpen: false });
      }
      break;
    case "photo-next-mark":
    case "photo-next-desc": {
      const last = state.photoIndex >= state.photos.length - 1;
      if (last) {
        goToList(state.hasFloorplan ? "mark" : "describe");
      } else {
        setState({ photoIndex: state.photoIndex + 1, photoLightboxOpen: false });
      }
      break;
    }
    case "list-back":
      setState({
        screen: state.listBackTarget || "walkthrough-ask",
        lastRemoved: null,
      });
      break;
    case "list-undo":
      undoRemove();
      break;
    case "export-pdf":
      exportPdf();
      break;
    case "restart":
      resetApp();
      break;
    case "open-photo-lightbox":
      if (state.screen === "mark") setState({ photoLightboxOpen: true });
      break;
    case "close-photo-lightbox":
      setState({ photoLightboxOpen: false });
      break;
    default:
      break;
  }
}

async function exportPdf() {
  if (!state.exportQueue?.length && state.screen === "list") return;
  try {
    const blob = await buildPdfBlob(state);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = safeFilename(state.projectName);
    a.click();
    URL.revokeObjectURL(a.href);
    setState({ screen: "done" });
  } catch (err) {
    console.error(err);
    alert("匯出失敗，請再試一次。");
  }
}

render();