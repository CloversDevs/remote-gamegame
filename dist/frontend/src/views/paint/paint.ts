// ─────────────────────────────────────────────────────────────────────────────
// src/views/paint/paint.ts       
// ─────────────────────────────────────────────────────────────────────────────
import { registerView, type View } from "../viewRegistry";
import { TOOLS, type ToolAPI, type Tool } from "./toolRegistry";
import './tools';

export const drawingView: View = {
  name: "drawing-board",
  label: "Scrollable Painting",
  description: "Paint view.",
  render(container) {
    /* ───────────── markup & styles (unchanged from original) ───────────── */
    container.innerHTML = /* html */ `
      <style>
        :root {
          --bar-size: 28px;
          --thumb: 16px;
          --toolbar-h: 54px;
        }
        .sv-wrapper {
          position: relative;
          width: 100%;
          height: 100%;
          overflow: hidden;
          background: #fafafa;
          font-family: sans-serif;
        }
        /* toolbar */
        .sv-toolbar {
          position: absolute;
          top: 0;
          left: 0;
          right: var(--bar-size);
          height: var(--toolbar-h);
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 0 12px;
          background: #ececec;
          border-bottom: 1px solid #ccc;
          box-sizing: border-box;
          z-index: 10;
          flex-wrap: wrap;
        }
        .sv-toolbar button {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          padding: 6px 14px;
          border: none;
          border-radius: 4px;
          background: #2d7ef7;
          color: #fff;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
        }
        .sv-toolbar button.active {
          background: #1b5fc0;
        }
        .sv-toolbar button:hover:not(.active) {
          background: #358df9;
        }
        .sv-toolbar input[type="color"] {
          width: var(--toolbar-h);
          height: var(--toolbar-h);
          padding: 0;
          border: none;
          background: transparent;
          cursor: pointer;
        }
        .sv-toolbar input[type="text"] {
          width: 160px;
          padding: 6px;
          border: 1px solid #ccc;
          border-radius: 4px;
        }
        .sv-toolbar select {
          padding: 6px;
          border: 1px solid #ccc;
          border-radius: 4px;
        }
        /* viewport */
        .sv-viewport {
          position: absolute;
          top: var(--toolbar-h);
          left: 0;
          right: 0;
          bottom: var(--bar-size);
          overflow: auto;
          padding: 1rem;
          box-sizing: border-box;
        }
        /* scrollbars */
        .sv-scroll-v {
          position: absolute;
          top: var(--toolbar-h);
          right: 0;
          width: var(--bar-size);
          bottom: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          background: #000;
          color: #fff;
          user-select: none;
        }
        .sv-scroll-h {
          position: absolute;
          left: 0;
          right: var(--bar-size);
          bottom: 0;
          height: var(--bar-size);
          display: flex;
          align-items: center;
          background: #000;
          color: #fff;
          user-select: none;
        }
        .sv-btn {
          all: unset;
          display: flex;
          justify-content: center;
          align-items: center;
          width: 100%;
          height: var(--bar-size);
          cursor: pointer;
        }
        .sv-scroll-h .sv-btn {
          width: var(--bar-size);
          height: 100%;
        }
        .sv-btn:hover {
          background: #444;
        }
        .sv-btn span {
          pointer-events: none;
          font-size: 16px;
        }
        /* ranges */
        .sv-range-v,
        .sv-range-h {
          appearance: none;
          margin: 0;
          background: transparent;
          cursor: pointer;
          flex: 1;
        }
        .sv-range-v {
          -webkit-appearance: slider-vertical;
          width: var(--thumb);
          height: 100%;
        }
        .sv-range-h {
          height: 100%;
        }
        .sv-range-h::-webkit-slider-runnable-track,
        .sv-range-v::-webkit-slider-runnable-track {
          background: #000;
          height: 100%;
        }
        .sv-range-h::-moz-range-track,
        .sv-range-v::-moz-range-track {
          background: #000;
          height: 100%;
        }
        .sv-range-h::-webkit-slider-thumb,
        .sv-range-v::-webkit-slider-thumb,
        .sv-range-h::-moz-range-thumb,
        .sv-range-v::-moz-range-thumb {
          width: var(--thumb);
          height: var(--thumb);
          border-radius: 4px;
          background: #8a8a8a;
          border: none;
        }
        /* canvas */
        #drawingCanvas {
          border: 1px solid #ccc;
          border-radius: 4px;
          box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
          touch-action: none;
        }
      </style>
      <div class="sv-wrapper">
        <div class="sv-toolbar"></div>
        <div class="sv-viewport">
          <canvas id="drawingCanvas" width="2200" height="1600"></canvas>
        </div>
        <!-- scrollbars -->
        <div class="sv-scroll-v">
          <button class="sv-btn sv-up"><span>▲</span></button>
          <input type="range" class="sv-range-v" min="0" value="0" step="1" />
          <button class="sv-btn sv-down"><span>▼</span></button>
        </div>
        <div class="sv-scroll-h">
          <button class="sv-btn sv-left"><span>◀</span></button>
          <input type="range" class="sv-range-h" min="0" value="0" step="1" />
          <button class="sv-btn sv-right"><span>▶</span></button>
        </div>
      </div>`;

    /* ───────────── DOM refs & helpers ───────────── */
    const toolbar = container.querySelector<HTMLDivElement>(".sv-toolbar")!;
    const viewport = container.querySelector<HTMLDivElement>(".sv-viewport")!;
    const vRange = container.querySelector<HTMLInputElement>(".sv-range-v")!;
    const hRange = container.querySelector<HTMLInputElement>(".sv-range-h")!;
    const canvas = container.querySelector<HTMLCanvasElement>("#drawingCanvas")!;
    const ctx = canvas.getContext("2d")!;

    /* colour picker */
    const colorPicker = document.createElement("input");
    colorPicker.type = "color";
    colorPicker.id = "colorPicker";
    colorPicker.value = "#000000";
    toolbar.appendChild(colorPicker);

    /* stub Save/Load (kept from original, but can be modularised later) */
    // … existing save/load controls can be appended here …
    // For brevity, those parts are omitted from this refactor snippet.

    /* ───────────── tool management ───────────── */
    let activeTool: Tool = TOOLS[0];

    const getClientPos = (e: PointerEvent | TouchEvent) =>
      "touches" in e
        ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
        : { x: (e as PointerEvent).clientX, y: (e as PointerEvent).clientY };

    const canvasRect = () => canvas.getBoundingClientRect();

    const getCanvasPos = (e: PointerEvent | TouchEvent) => {
      const rect = canvasRect();
      const { x, y } = getClientPos(e);
      return { x: x - rect.left, y: y - rect.top };
    };

    const api: ToolAPI = {
      ctx,
      canvas,
      viewport,
      colorPicker,
      setTool: (id: string) => switchTool(id),
      getClientPos,
      getCanvasPos
    };

    const switchTool = (id: string) => {
      const next = TOOLS.find((t) => t.id === id);
      if (!next || next === activeTool) return;
      activeTool = next;
      canvas.style.cursor = next.cursor;
      toolbar.querySelectorAll("button[data-tool]").forEach((b) =>
        b.classList.toggle("active", (b as HTMLButtonElement).dataset.tool === id)
      );
      next.onSelect?.(api);
    };

    /* create toolbar buttons dynamically */
    TOOLS.forEach((tool) => {
      const btn = document.createElement("button");
      btn.dataset.tool = tool.id;
      btn.innerHTML = `${tool.icon}`;
      btn.classList.add("sv-tool");
      if (tool === activeTool) btn.classList.add("active");
      btn.addEventListener("click", () => switchTool(tool.id));
      toolbar.appendChild(btn);
      tool.init?.(ctx);
    });

    /* update stroke colour */
    colorPicker.addEventListener("input", () => (ctx.strokeStyle = colorPicker.value));


    /* pointer events */
    function bind<
    K extends keyof HTMLElementEventMap |
      'touchstart' | 'touchmove' | 'touchend' | 'touchcancel'
      >(
        el: HTMLElement,
        ev: K,
        fn: (e: K extends keyof HTMLElementEventMap
              ? HTMLElementEventMap[K]
              : TouchEvent) => void
      ) {
      // cast keeps TS satisfied while still allowing touch events
      el.addEventListener(ev as any, fn as EventListener, { passive: false });
    }
    (["pointerdown", "touchstart"] as const).forEach(ev =>
      bind(canvas, ev, e => activeTool.onDown(e as any, api))
    );

    (["pointermove", "touchmove"] as const).forEach(ev =>
      bind(canvas, ev, e => activeTool.onMove(e as any, api))
    );

    (["pointerup", "pointerleave", "touchend", "touchcancel"] as const).forEach(ev =>
      bind(canvas, ev, e => activeTool.onUp(e as any, api))
    );

    /* ───────────── generic scrollbars (kept unchanged) ───────────── */
    const calcVMax = () => Math.max(viewport.scrollHeight - viewport.clientHeight, 0);
    const calcHMax = () => Math.max(viewport.scrollWidth - viewport.clientWidth, 0);

    const syncRanges = () => {
      const vMax = calcVMax();
      const hMax = calcHMax();
      vRange.max = String(vMax);
      hRange.max = String(hMax);
      vRange.value = String(vMax - viewport.scrollTop);
      hRange.value = String(viewport.scrollLeft);
    };

    viewport.addEventListener("scroll", syncRanges);
    window.addEventListener("resize", syncRanges);
    vRange.addEventListener("input", () => {
      const vMax = calcVMax();
      viewport.scrollTop = vMax - Number(vRange.value);
    });
    hRange.addEventListener("input", () => (viewport.scrollLeft = Number(hRange.value)));

    // arrow buttons → smooth scroll
    const STEP = 120;
    container.querySelector<HTMLButtonElement>(".sv-up")!.addEventListener("click", () => viewport.scrollBy({ top: -STEP, behavior: "smooth" }));
    container.querySelector<HTMLButtonElement>(".sv-down")!.addEventListener("click", () => viewport.scrollBy({ top: STEP, behavior: "smooth" }));
    container.querySelector<HTMLButtonElement>(".sv-left")!.addEventListener("click", () => viewport.scrollBy({ left: -STEP, behavior: "smooth" }));
    container.querySelector<HTMLButtonElement>(".sv-right")!.addEventListener("click", () => viewport.scrollBy({ left: STEP, behavior: "smooth" }));

    /* ───────────── init ───────────── */
    ctx.strokeStyle = colorPicker.value;
    switchTool(activeTool.id);
    syncRanges();
  }
};

registerView(drawingView);
