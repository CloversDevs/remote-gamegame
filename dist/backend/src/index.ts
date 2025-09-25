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
