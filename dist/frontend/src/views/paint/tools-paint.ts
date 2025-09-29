
// ─────────────────────────────────────────────────────────────────────────────
// paint/tools.ts – built‑in tools                                                 
// ─────────────────────────────────────────────────────────────────────────────
import { registerTool, type Tool, type ToolAPI } from "./toolRegistry";

const createPenTool = (): Tool => {
  let drawing = false;
  return {
    id: "pen",
    icon: ":3",
    label: "Pen",
    cursor: "crosshair",
    init(ctx) {
      ctx.lineCap = "round";
      ctx.lineWidth = 2;
    },
    onDown(e, api) {
      e.preventDefault();
      drawing = true;
      const { x, y } = api.getCanvasPos(e);
      api.ctx.beginPath();
      api.ctx.moveTo(x, y);
    },
    onMove(e, api) {
      if (!drawing) return;
      const { x, y } = api.getCanvasPos(e);
      api.ctx.lineTo(x, y);
      api.ctx.stroke();
    },
    onUp() {
      drawing = false;
    }
  };
};
registerTool(createPenTool());


/* ------------------------------------------------------------------ */
/* Background-Pen Tool – paints only on transparent pixels */
/* ------------------------------------------------------------------ */
const createBackgroundPenTool = (): Tool => {
  let drawing = false;
  return {
    id: "bgpen",
    icon: "🖌️",
    label: "Bg Pen",
    cursor: "crosshair",
    init(ctx) {
      ctx.lineCap = "round";
      ctx.lineWidth = 2;
    },
    onDown(e, api) {
        e.preventDefault();
        drawing = true;
        // Draw beneath existing content so strokes only appear on transparent areas
        api.ctx.save();
        api.ctx.globalCompositeOperation = "destination-over";
        const { x, y } = api.getCanvasPos(e);
        api.ctx.beginPath();
        api.ctx.moveTo(x, y);
      },
      onMove(e, api) {
        if (!drawing) return;
        const { x, y } = api.getCanvasPos(e);
        api.ctx.lineTo(x, y);
        api.ctx.stroke();
      },
      onUp(_e, api) {
        drawing = false;
        api.ctx.restore(); // back to default compositing
    }
  };
};
registerTool(createBackgroundPenTool());

const createHandTool = (): Tool => {
  let panning = false;
  let startX = 0,
    startY = 0,
    scrollX = 0,
    scrollY = 0;
  return {
    id: "hand",
    icon: "✋",
    label: "Hand",
    cursor: "grab",
    onDown(e, api) {
      e.preventDefault();
      panning = true;
      ({ x: startX, y: startY } = api.getClientPos(e));
      scrollX = api.viewport.scrollLeft;
      scrollY = api.viewport.scrollTop;
      api.canvas.style.cursor = "grabbing";
    },
    onMove(e, api) {
      if (!panning) return;
      const { x, y } = api.getClientPos(e);
      api.viewport.scrollLeft = scrollX - (x - startX);
      api.viewport.scrollTop = scrollY - (y - startY);
    },
    onUp(_e, api) {
      panning = false;
      api.canvas.style.cursor = "grab";
    }
  };
};
registerTool(createHandTool());

const createEyeTool = (): Tool => ({
  id: "eye",
  icon: "🎯",
  label: "Eye",
  cursor: "cell",
  onDown(e, api) {
    e.preventDefault();
    const { x, y } = api.getCanvasPos(e);
    const px = api.ctx.getImageData(x, y, 1, 1).data;
    const colour = `#${[...px]
      .slice(0, 3)
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")}`;
    api.colorPicker.value = colour;
    api.ctx.strokeStyle = colour;
  },
  onMove(e, api) {
    e.preventDefault();
    const { x, y } = api.getCanvasPos(e);
    const px = api.ctx.getImageData(x, y, 1, 1).data;
    const colour = `#${[...px]
      .slice(0, 3)
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")}`;
    api.colorPicker.value = colour;
    api.ctx.strokeStyle = colour;
  },
  onUp(e, api) {
    e.preventDefault();
    const { x, y } = api.getCanvasPos(e);
    const px = api.ctx.getImageData(x, y, 1, 1).data;
    const colour = `#${[...px]
      .slice(0, 3)
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")}`;
    api.colorPicker.value = colour;
    api.ctx.strokeStyle = colour;
    api.setTool("pen"); // auto‑switch back to pen
  }
});
registerTool(createEyeTool());

