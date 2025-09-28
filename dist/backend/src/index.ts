import express, { Application } from "express";
import http from "http";
import path from "path";
import { WebSocketServer, WebSocket } from "ws";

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

/** Send `msg` to every connected client (optionally skip `except`). */
function broadcast(msg : string, except = null) {
  for (const client of wss.clients) {
    if (client.readyState === client.OPEN && client !== except) {
      client.send(msg);
    }
  }
}

wss.on('connection', ws => {
  // Notify everyone (except the newcomer) that someone joined
  broadcast('🟢  A user connected');

  // Tell the newcomer how many people are online
  ws.send(`✔️  Connected — ${wss.clients.size} user(s) online`);

  ws.on('message', data => {
    // Relay every normal message to **all** clients (including sender)
    broadcast(`📨  ${data}`);
  });

  ws.on('close', () => {
    broadcast('🔴  A user disconnected');
  });
});

// Start the HTTP + WebSocket server
server.listen(port, host, () => {
  console.log(`Server running at http://${host}:${port}`);
});

export default app;
