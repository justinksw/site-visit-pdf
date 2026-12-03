/** v5 export review list — reorder (handle) and swipe-to-remove. */

const SWIPE_REMOVE_PX = 60;
const SWIPE_PANEL_PX = 88;

export const HANDLE_SVG = `<svg viewBox="0 0 18 12" aria-hidden="true" focusable="false">
  <rect x="0" y="0" width="18" height="2" fill="currentColor"/>
  <rect x="0" y="5" width="18" height="2" fill="currentColor"/>
  <rect x="0" y="10" width="18" height="2" fill="currentColor"/>
</svg>`;

/**
 * @param {HTMLElement} root
 * @param {{ onReorder: (from:number,to:number)=>void, onRemove: (index:number)=>void }} cb
 */
export function bindExportList(root, cb) {
  const list = root.querySelector(".entry-list");
  if (!list) return;

  const entries = [...list.querySelectorAll(".entry")];
  let dragIndex = null;
  let dragHandle = null;
  let swipeIndex = null;
  let swipeStart = { x: 0, y: 0 };
  let swipeActive = false;

  function clearSwipeVisual(entry) {
    if (!entry) return;
    entry.classList.remove("is-swiping");
    const row = entry.querySelector(".entry-row");
    if (row) row.style.transform = "";
  }

  entries.forEach((entry) => {
    const idx = Number(entry.dataset.index);
    const handle = entry.querySelector(".handle");
    const row = entry.querySelector(".entry-row");

    if (handle) {
      handle.addEventListener("pointerdown", (e) => {
        if (swipeActive) return;
        dragIndex = idx;
        dragHandle = handle;
        entry.classList.add("is-dragging");
        handle.setPointerCapture(e.pointerId);
        e.preventDefault();
      });
      handle.addEventListener("pointerup", finishDrag);
      handle.addEventListener("pointercancel", cancelDrag);
    }

    if (row) {
      row.addEventListener(
        "pointerdown",
        (e) => {
          if (e.target.closest(".handle")) return;
          swipeIndex = idx;
          swipeStart = { x: e.clientX, y: e.clientY };
          swipeActive = false;
          row.setPointerCapture?.(e.pointerId);
        },
        { passive: true },
      );
      row.addEventListener("pointermove", (e) => {
        if (swipeIndex !== idx || dragIndex !== null) return;
        const dx = e.clientX - swipeStart.x;
        const dy = e.clientY - swipeStart.y;
        if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 12) {
          swipeIndex = null;
          clearSwipeVisual(entry);
          return;
        }
        if (Math.abs(dx) > 6) {
          swipeActive = true;
          const clamped =
            dx < 0
              ? Math.max(dx, -SWIPE_PANEL_PX)
              : Math.min(dx, SWIPE_PANEL_PX);
          entry.classList.add("is-swiping");
          if (dx < 0) {
            row.style.transform = `translateX(${clamped}px)`;
          } else {
            row.style.transform = `translateX(${clamped}px)`;
            entry.classList.toggle("is-swiping-right", true);
          }
        }
      });
      row.addEventListener("pointerup", (e) => {
        if (swipeIndex !== idx) return;
        const dx = e.clientX - swipeStart.x;
        clearSwipeVisual(entry);
        entry.classList.remove("is-swiping-right");
        if (swipeActive && Math.abs(dx) >= SWIPE_REMOVE_PX) {
          cb.onRemove(idx);
        }
        swipeIndex = null;
        swipeActive = false;
      });
      row.addEventListener("pointercancel", () => {
        clearSwipeVisual(entry);
        swipeIndex = null;
        swipeActive = false;
      });
    }
  });

  function finishDrag(e) {
    if (dragIndex === null) return;
    const items = [...list.querySelectorAll(".entry")];
    const y = e.clientY;
    let toIndex = dragIndex;
    for (let i = 0; i < items.length; i++) {
      const r = items[i].getBoundingClientRect();
      const mid = r.top + r.height / 2;
      if (y <= mid) {
        toIndex = i;
        break;
      }
      toIndex = i;
    }
    items.forEach((el) => el.classList.remove("is-dragging"));
    if (toIndex !== dragIndex) cb.onReorder(dragIndex, toIndex);
    dragIndex = null;
    try {
      dragHandle?.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    dragHandle = null;
  }

  function cancelDrag() {
    list.querySelectorAll(".entry").forEach((el) => el.classList.remove("is-dragging"));
    dragIndex = null;
    dragHandle = null;
  }

  list.addEventListener("pointermove", (e) => {
    if (dragIndex === null) return;
    /* keep drag active while pointer captured on handle */
    void e;
  });
}