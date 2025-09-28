import express, { Application } from "express";
import http from "http";
import path from "path";
import { WebSocketServer, WebSocket, RawData } from "ws";

const app: Application = express();

// Environment-configurable port with sensible default
const port: number = process.env.PORT ? Number(process.env.PORT) : 3000;
const host: string = "0.0.0.0";

const staticDir = path.join(__dirname, "public");
app.use(express.static(staticDir));

// Create a plain HTTP server and attach Express
const server = http.createServer(app);

// Attach a WebSocket server to the same HTTP server
const wss = new WebSocketServer({ server });

const broadcast = (msg: string, except?: WebSocket) =>
  wss.clients.forEach(c => c.readyState === WebSocket.OPEN && c !== except && c.send(msg));

type ActionHandler = (ws: WebSocket, ...args: unknown[]) => void;

const actions: Record<string, ActionHandler> = {
  users: (ws)   => ws.send(`ℹ️  ${wss.clients.size} user(s) online`),
  roll:  ()     => broadcast(`🎲  rolled a ${1 + Math.floor(Math.random() * 6)}`),
  clear: (ws)   => { broadcast('__CLEAR_LOG__'); ws.send('🧹  Chat cleared for everyone'); }
};

wss.on('connection', ws => {
  broadcast('🟢  Someone joined the chat', ws);
  ws.send(`✔️  Connected — ${wss.clients.size} user(s) online`);

  ws.on('message', raw => {
    const txt = typeof raw === 'string' ? raw : raw.toString();
    console.log(txt);

    let parsed: { type?: string; action?: string; args?: unknown[] } | null = null;
    try { parsed = JSON.parse(txt); } catch {/* plain text */ }

    if (parsed?.type === 'action' && parsed.action) {
      const fn = actions[parsed.action];
      fn ? fn(ws, ...(parsed.args ?? []))
         : ws.send(`❓  Unknown action "${parsed.action}"`);
    } else {
      broadcast(`📨  ${txt}`);
    }
  });

  ws.on('close', () => broadcast('🔴  A user left the chat'));
});

// Start the HTTP + WebSocket server
server.listen(port, host, () => {
  console.log(`Server running at http://${host}:${port}`);
});

export default app;
