// src/views/viewRegistry.ts

export interface View {
  name: string;
  label: string;
  description: string;
  render: (container: HTMLElement) => void;
}

const views: View[] = [];

export function registerView(view: View) {
  views.push(view);
}

export function getViews(): View[] {
  return views;
}

export function getViewByName(name: string): View | undefined {
  return views.find(v => v.name === name);
}

let onShowView = (name: string) =>
  console.error(
    `[viewRegistry] showView("${name}") called before the real handler was registered.`
  );


export function setOnShowView(fn: (name: string) => void) {
  onShowView = fn;
}

/** Views call this to change screens */
export function showView(name: string) {
  onShowView(name);
}