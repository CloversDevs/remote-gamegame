// src/views/chat-websocket.ts
import { type View, registerView } from "./viewRegistry";

/**
 * WebSocket Group Chat view
 */
const chatView: View = {
  name: "chat",
  label: "Websocket Chat",
  description: "WebSocket group chat with actions (/roll, etc.)",
  render(container: HTMLElement) {
    // Render the UI
    container.innerHTML = `
      <h1>WebSocket Group Chat</h1>
      <input id="chat-input" placeholder="Type text or /action…" style="padding:.5rem;width:240px;" />
      <button id="chat-send" style="padding:.5rem 1rem;margin-left:.5rem;">Send</button>
      <button id="chat-roll" style="padding:.5rem 1rem;margin-left:.5rem;">🎲</button>
      <pre id="chat-log" style="background:#f3f3f3;padding:1rem;margin-top:1rem;height:240px;overflow:auto;white-space:pre-wrap;"></pre>
    `;

    // Element references
    const log = container.querySelector<HTMLPreElement>("#chat-log")!;
    const input = container.querySelector<HTMLInputElement>("#chat-input")!;
    const sendBtn = container.querySelector<HTMLButtonElement>("#chat-send")!;
    const rollBtn = container.querySelector<HTMLButtonElement>("#chat-roll")!;

    // WebSocket setup
    const ws = new WebSocket(`ws://${window.location.hostname}:3000`);

    const append = (msg: string) => {
      log.textContent += `${msg}\n`;
      log.scrollTop = log.scrollHeight;
    };

    /* --- WebSocket events ------------------------------------------- */
    ws.addEventListener("open", () => append("🛰️  Connected to server"));

    ws.addEventListener("message", (e) => {
      if (e.data === "__CLEAR_LOG__") {
        log.textContent = "";
        return;
      }
      append(e.data);
    });

    ws.addEventListener("close", () => append("❌  Disconnected"));
    ws.addEventListener("error", (err) => append(`⚠️  ${err.type}`));
    /* ---------------------------------------------------------------- */

    // Send helper
    const send = (msg: string) => {
      if (ws.readyState !== WebSocket.OPEN) {
        append("⚠️  Not connected");
        return;
      }
      if (!msg) return;

      if (msg.startsWith("/")) {
        // Treat as action
        const [command, ...rest] = msg.slice(1).split(" ");
        ws.send(
          JSON.stringify({ type: "action", action: command, args: rest })
        );
      } else {
        // Normal chat
        ws.send(msg);
      }
      input.value = "";
    };

    // UI event bindings
    sendBtn.addEventListener("click", () => send(input.value.trim()));
    rollBtn.addEventListener("click", () => send("/roll"));
    input.addEventListener("keypress", (e) => {
      if (e.key === "Enter") send(input.value.trim());
    });
  },
};

registerView(chatView);
export default chatView;
