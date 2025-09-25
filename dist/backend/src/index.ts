import express, { Application } from "express";
import http from "http";
import { WebSocketServer, WebSocket } from "ws";

const app: Application = express();

// Environment-configurable port with sensible default
const port: number = process.env.PORT ? Number(process.env.PORT) : 3000;
const host: string = "0.0.0.0";

/**
 * A very small HTML test‑page is served from `/` so you can open
 * `http://localhost:3000` and manually verify the WebSocket connection.
 * (Feel free to replace this with a static file or Express `static` middleware.)
 */
app.get("/", (_req, res) => {
  res.send(`<!DOCTYPE html>
  <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <title>WebSocket Echo Test</title>
      <style>
        body { font-family: sans-serif; padding: 2rem; }
        input { padding: .5rem; width: 240px; }
        button { padding: .5rem 1rem; margin-left: .5rem; }
        pre { background: #f3f3f3; padding: 1rem; margin-top: 1rem; height: 200px; overflow: auto; }
      </style>
    </head>
    <body>
      <h1>WebSocket Echo Test</h1>
      <input id="input" placeholder="Type something…" />
      <button id="send">Send</button>
      <pre id="log"></pre>

      <script>
        const log = document.getElementById('log');
        const input = document.getElementById('input');
        const ws = new WebSocket('ws://' + window.location.host);

        function append(msg) { log.textContent += msg + '\\n'; }

        ws.addEventListener('open', () => append('✔️  Connected'));
        ws.addEventListener('message', evt => append('📨  ' + evt.data));
        ws.addEventListener('close', () => append('❌  Disconnected'));
        ws.addEventListener('error', err => append('⚠️  ' + err));

        document.getElementById('send').addEventListener('click', () => {
          if (!ws || ws.readyState !== WebSocket.OPEN) {
            append('WebSocket not connected');
            return;
          }
          const msg = input.value;
          ws.send(msg);
          append('➡️  ' + msg);
          input.value = '';
        });
      </script>
    </body>
  </html>`);
});

// Create a plain HTTP server and attach Express
const server = http.createServer(app);

// Attach a WebSocket server to the same HTTP server
const wss = new WebSocketServer({ server });

wss.on("connection", (socket: WebSocket) => {
  console.log("Client connected");

  socket.on("message", (data) => {
    const message = data.toString();
    console.log("Received:", message);
    // Echo the message back to the client
    socket.send(`Echo: ${message}`);
  });

  socket.on("close", () => {
    console.log("Client disconnected");
  });
});

// Start the HTTP + WebSocket server
server.listen(port, host, () => {
  console.log(`Server running at http://${host}:${port}`);
});

export default app;
