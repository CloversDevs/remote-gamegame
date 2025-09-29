// ─────────────────────────────────────────────────────────────────────────────
// src/types.ts – shared primitives                                              
// ─────────────────────────────────────────────────────────────────────────────
export interface Tool {
  /** stable identifier (e.g. "pen") */
  id: string;
  /** toolbar label/icon (emoji or SVG string) */
  icon: string;
  /** human-readable name */
  label: string;
  /** cursor CSS value while the tool is active */
  cursor: string;
  /** called once, right after ctx is configured */
  init?: (ctx: CanvasRenderingContext2D) => void;

  /** called every time the tool becomes the active tool */
  onSelect?: (api: ToolAPI) => void;

  /* pointer-event hooks */
  onDown: ToolHandler;
  onMove: ToolHandler;
  onUp: ToolHandler;
}

export type ToolHandler = (
  e: PointerEvent | TouchEvent,
  api: ToolAPI
) => void;

export interface ToolAPI {
  ctx: CanvasRenderingContext2D;
  canvas: HTMLCanvasElement;
  viewport: HTMLElement;
  colorPicker: HTMLInputElement;
  /** helper: switch to another tool */
  setTool: (id: string) => void;
  /** helper: get absolute client coordinates */
  getClientPos: (e: PointerEvent | TouchEvent) => { x: number; y: number };
  /** helper: get coords relative to canvas */
  getCanvasPos: (e: PointerEvent | TouchEvent) => { x: number; y: number };
}

export const TOOLS: Tool[] = [];

export function registerTool(view: Tool) {
  TOOLS.push(view);
}