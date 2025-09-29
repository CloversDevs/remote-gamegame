// import { setUserData, loadUserData } from "../../tools/userStorage";
import { registerTool, type Tool, type ToolAPI } from "./toolRegistry";

/* ------------------------------------------------------------------ */
/* Constants                                                          */
/* ------------------------------------------------------------------ */
const STORAGE_PREFIX = "drawingBoard.image.";
const FILE_LIST_KEY = "drawingBoard.files";

/* ------------------------------------------------------------------ */
/* Pure business‑logic helpers (UI‑agnostic)                          */
/* ------------------------------------------------------------------ */

/**
 * Persist a canvas snapshot in localStorage under the given name.
 */
export const saveDrawingLocal = (api: ToolAPI, name: string): void => {
  const key = `${STORAGE_PREFIX}${name}`;
  localStorage.setItem(key, api.canvas.toDataURL("image/png"));

  const files = new Set<string>(
    JSON.parse(localStorage.getItem(FILE_LIST_KEY) || "[]")
  );
  files.add(name);
  localStorage.setItem(FILE_LIST_KEY, JSON.stringify([...files]));
};

/**
 * Write every drawing from localStorage to user storage on the server.
 */
export const saveAllToServer = async (): Promise<void> => {
  const payload = collectAllDrawings();
  if (Object.keys(payload).length === 0) throw new Error("EMPTY");

  throw new Error("UNIMPLEMENTED");
  //await setUserData("drawingBoard.backup", payload);
};

/**
 * Download a JSON backup of all drawings.
 */
export const downloadAllAsJson = async (): Promise<void> => {
  const payload = collectAllDrawings();
  if (Object.keys(payload).length === 0) throw new Error("EMPTY");

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json"
  });

  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), {
    href: url,
    download: "drawingBoard-backup.json"
  });

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/**
 * Overwrite local drawings with the supplied payload.
 */
export const writePayloadToLocalStorage = (
  payload: Record<string, string>
): void => {
  const existingFiles: string[] = JSON.parse(
    localStorage.getItem(FILE_LIST_KEY) || "[]"
  );
  existingFiles.forEach((name) =>
    localStorage.removeItem(`${STORAGE_PREFIX}${name}`)
  );

  const newNames = Object.keys(payload);
  newNames.forEach((name) =>
    localStorage.setItem(`${STORAGE_PREFIX}${name}`, payload[name])
  );
  localStorage.setItem(FILE_LIST_KEY, JSON.stringify(newNames));
};

/**
 * Load a JSON backup chosen by the user and restore it locally.
 */
export const loadFromJsonFile = async (): Promise<void> => {
  const file = await pickJsonFile();
  const payload = JSON.parse(await file.text()) as Record<string, string>;
  writePayloadToLocalStorage(payload);
};

/**
 * Retrieve the latest server backup and restore it locally.
 */
export const loadFromServerBackup = async (): Promise<void> => {

  throw new Error("UNIMPLEMENTED");
  /*
  const payload = (await loadUserData(
    "drawingBoard.backup"
  )) as Record<string, string> | null;

  if (!payload || Object.keys(payload).length === 0) throw new Error("EMPTY");

  writePayloadToLocalStorage(payload);
  */
};

/* ------------------------------------------------------------------ */
/* Tiny utils                                                         */
/* ------------------------------------------------------------------ */
const collectAllDrawings = (): Record<string, string> => {
  const files: string[] = JSON.parse(
    localStorage.getItem(FILE_LIST_KEY) || "[]"
  );
  return files.reduce<Record<string, string>>((acc, name) => {
    const dataURL = localStorage.getItem(`${STORAGE_PREFIX}${name}`);
    if (dataURL) acc[name] = dataURL;
    return acc;
  }, {});
};

const pickJsonFile = (): Promise<File> =>
  new Promise((resolve, reject) => {
    const input = Object.assign(document.createElement("input"), {
      type: "file",
      accept: "application/json"
    });

    input.addEventListener("change", () => {
      const file = input.files?.[0];
      file ? resolve(file) : reject(new Error("NO_FILE"));
    });

    input.click();
  });

/* ------------------------------------------------------------------ */
/* UI Helpers (minimal DOM only)                                      */
/* ------------------------------------------------------------------ */
const refreshFileGrid = (
  grid: HTMLElement,
  filenameInput: HTMLInputElement,
  api: ToolAPI
): void => {
  grid.innerHTML = "";

  const files: string[] = JSON.parse(
    localStorage.getItem(FILE_LIST_KEY) || "[]"
  );

  files.forEach((name) => {
    const dataURL = localStorage.getItem(`${STORAGE_PREFIX}${name}`);
    if (!dataURL) return;

    const btn = document.createElement("button");
    btn.className = "sv-thumb-btn";
    btn.title = name;
    btn.innerHTML = `
      <span class="sv-thumb-name">${name}</span>
      <img src="${dataURL}" alt="${name}" />
    `;

    btn.addEventListener("click", () => {
      const img = new Image();
      img.onload = () => {
        api.ctx.clearRect(0, 0, api.canvas.width, api.canvas.height);
        api.ctx.drawImage(img, 0, 0);
        filenameInput.value = name;
      };
      img.src = dataURL;
    });

    grid.appendChild(btn);
  });
};

/* ------------------------------------------------------------------ */
/* Single “File Manager” Tool                                         */
/* ------------------------------------------------------------------ */
export const createFileManagerTool = (): Tool => {
  const showDialog = (api: ToolAPI): void => {
    const wrapper = api.canvas.closest(".sv-wrapper") as HTMLElement | null;
    if (!wrapper) return;

    wrapper.querySelector(".sv-save-load-overlay")?.remove();

    const overlay = document.createElement("div");
    overlay.className = "sv-save-load-overlay";
    overlay.innerHTML = `
      <style>
        .sv-save-load-overlay{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.45);z-index:100}
        .sv-dialog{background:#fff;padding:24px;border-radius:8px;min-width:320px;display:flex;flex-direction:column;gap:12px;box-shadow:0 4px 16px rgba(0,0,0,.25);font-family:sans-serif;max-height:80vh;overflow:auto}
        .sv-dialog h2{margin:0 0 4px;font-size:20px;text-align:center}
        .sv-dialog input{padding:6px 8px;font-size:16px}
        .sv-file-grid{display:grid;grid-template-columns:repeat(auto-fill,80px);gap:8px;justify-content:center;padding:4px 0}
        .sv-thumb-btn{padding:0;border:none;background:none;cursor:pointer;width:80px;height:100px;display:flex;flex-direction:column;box-shadow:0 2px 4px rgba(0,0,0,.2);border-radius:4px;overflow:hidden}
        .sv-thumb-name{font-size:12px;font-weight:600;padding:2px;text-align:center;background:#f0f0f0;color:#000;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
        .sv-thumb-btn img{flex:1;width:100%;object-fit:contain;background:#fff;display:block}
        .actions{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px}
        .actions button{padding:8px 12px;font-size:14px;border:none;border-radius:4px;cursor:pointer;background:#2d7ef7;color:#fff}
        .actions button.secondary{background:#ccc;color:#000}
      </style>
      <div class="sv-dialog">
        <h2>File Manager</h2>
        <input type="text" placeholder="Filename" class="sv-filename" />
        <div class="actions">
          <button data-action="save-local">💾 Save Local</button>
          <button data-action="save-server">☁️ Save Server</button>
          <button data-action="download">⬇️ Download JSON</button>
          <button data-action="load-file" class="secondary">📂 Load JSON</button>
          <button data-action="load-server" class="secondary">☁️⬇️ Load Server</button>
          <button data-action="close" class="secondary">Close</button>
        </div>
        <div class="sv-file-grid"></div>
      </div>`;

    wrapper.appendChild(overlay);

    const filenameInput =
      overlay.querySelector<HTMLInputElement>(".sv-filename")!;
    const fileGrid = overlay.querySelector<HTMLElement>(".sv-file-grid")!;
    const refresh = () => refreshFileGrid(fileGrid, filenameInput, api);
    refresh();

    overlay.addEventListener("click", async (ev) => {
      if (ev.target === overlay) overlay.remove();

      const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>(
        "[data-action]"
      );
      if (!btn) return;

      const action = btn.dataset.action!;
      try {
        switch (action) {
          case "save-local":
            saveDrawingLocal(api, filenameInput.value.trim() || "Untitled");
            refresh();
            alert("Saved locally.");
            break;
          case "save-server":
            await saveAllToServer();
            alert("All drawings saved to server.");
            break;
          case "download":
            await downloadAllAsJson();
            break;
          case "load-file":
            if (
              confirm(
                "Load from JSON file? Current drawings will be overwritten."
              )
            ) {
              await loadFromJsonFile();
              refresh();
              alert("Loaded from file.");
            }
            break;
          case "load-server":
            if (
              confirm(
                "Load last server backup? Current drawings will be overwritten."
              )
            ) {
              await loadFromServerBackup();
              refresh();
              alert("Loaded from server.");
            }
            break;
          case "close":
            overlay.remove();
            break;
        }
      } catch (err) {
        if ((err as Error).message === "EMPTY") {
          alert("No drawings found.");
        } else {
          console.error(err);
          alert("Operation failed — see console.");
        }
      }
    });
  };

  return {
    id: "file-manager",
    icon: "💾☁️",
    label: "Files",
    cursor: "pointer",
    init() {},
    onSelect(api) {
      showDialog(api);
      api.setTool("pen");
    },
    onDown() {},
    onMove() {},
    onUp() {}
  };
};

registerTool(createFileManagerTool());
