import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const port = Number(process.env.PORT || 3000);
const SOCKET_OPEN = 1;

const rooms = new Map();
const peers = new Map();

const server = http.createServer((request, response) => {
  const requestUrl = new URL(request.url || "/", "http://localhost");
  if (requestUrl.pathname === "/health") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ ok: true }));
    return;
  }

  const filePath = resolveStaticPath(requestUrl.pathname);
  fs.stat(filePath, (statError, stat) => {
    if (statError || !stat.isFile()) {
      serveFile(path.join(distDir, "index.html"), response);
      return;
    }
    serveFile(filePath, response, stat);
  });
});

const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 64 * 1024 });

wss.on("connection", (socket) => {
  socket.isAlive = true;
  socket.on("pong", () => {
    socket.isAlive = true;
  });

  socket.on("message", (data) => {
    let message;
    try {
      message = JSON.parse(String(data));
    } catch {
      send(socket, { type: "error", message: "Bad message" });
      return;
    }
    handleMessage(socket, message);
  });

  socket.on("close", () => {
    leave(socket);
  });
});

const heartbeat = setInterval(() => {
  for (const socket of wss.clients) {
    if (!socket.isAlive) {
      socket.terminate();
      continue;
    }
    socket.isAlive = false;
    socket.ping();
  }
}, 30_000);

wss.on("close", () => {
  clearInterval(heartbeat);
});

server.listen(port, "0.0.0.0", () => {
  console.log(`wfwt online server listening on http://0.0.0.0:${port}`);
});

function handleMessage(socket, message) {
  switch (message.type) {
    case "create":
      createRoom(socket);
      break;
    case "join":
      joinRoom(socket, String(message.roomId || ""));
      break;
    case "leave":
      leave(socket);
      break;
    case "start-game":
      setRoomTemple(socket, message.temple);
      break;
    case "stream-request":
      relay(socket, { type: "stream-request" });
      break;
    case "signal":
      relay(socket, { type: "signal", signal: message.signal });
      break;
    case "key":
      relay(socket, { type: "key", code: message.code, pressed: Boolean(message.pressed) });
      break;
    default:
      send(socket, { type: "error", message: "Unknown message" });
  }
}

function createRoom(socket) {
  leave(socket);
  const roomId = generateRoomCode();
  rooms.set(roomId, { host: socket, guest: null, temple: null });
  peers.set(socket, { roomId, role: "host" });
  send(socket, { type: "created", roomId });
}

function joinRoom(socket, rawRoomId) {
  const roomId = normalizeRoom(rawRoomId);
  const room = rooms.get(roomId);
  if (!room) {
    send(socket, { type: "error", message: "Room not found" });
    return;
  }
  if (room.guest && room.guest.readyState === SOCKET_OPEN) {
    send(socket, { type: "error", message: "Room is full" });
    return;
  }
  leave(socket);
  room.guest = socket;
  peers.set(socket, { roomId, role: "guest" });
  send(socket, { type: "joined", roomId });
  send(room.host, { type: "peer-joined" });
  if (room.temple) {
    send(socket, { type: "start-game", temple: room.temple });
  }
}

function setRoomTemple(socket, temple) {
  const peer = peers.get(socket);
  if (!peer || peer.role !== "host") return;
  if (!["forest", "light", "ice", "crystal"].includes(temple)) return;
  const room = rooms.get(peer.roomId);
  if (!room) return;
  room.temple = temple;
  if (room.guest) {
    send(room.guest, { type: "start-game", temple });
  }
}

function relay(socket, payload) {
  const target = otherPeer(socket);
  if (target) send(target, payload);
}

function otherPeer(socket) {
  const peer = peers.get(socket);
  if (!peer) return null;
  const room = rooms.get(peer.roomId);
  if (!room) return null;
  return peer.role === "host" ? room.guest : room.host;
}

function leave(socket) {
  const peer = peers.get(socket);
  if (!peer) return;
  const room = rooms.get(peer.roomId);
  peers.delete(socket);
  if (!room) return;

  if (peer.role === "host") {
    if (room.guest) {
      send(room.guest, { type: "peer-left" });
      peers.delete(room.guest);
    }
    rooms.delete(peer.roomId);
    return;
  }

  if (room.guest === socket) {
    room.guest = null;
    send(room.host, { type: "peer-left" });
  }
}

function send(socket, message) {
  if (!socket || socket.readyState !== SOCKET_OPEN) return;
  socket.send(JSON.stringify(message));
}

function generateRoomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  do {
    code = "";
    for (let index = 0; index < 4; index += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  } while (rooms.has(code));
  return code;
}

function normalizeRoom(value) {
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

function resolveStaticPath(pathname) {
  const decoded = decodeURIComponent(pathname);
  const normalized = path.normalize(decoded).replace(/^(\.\.[/\\])+/, "");
  let filePath = path.join(distDir, normalized);
  if (!filePath.startsWith(distDir)) filePath = path.join(distDir, "index.html");
  if (filePath.endsWith(path.sep)) filePath = path.join(filePath, "index.html");
  return filePath;
}

function serveFile(filePath, response, stat = null) {
  const fileStat = stat || fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType =
    {
      ".html": "text/html; charset=utf-8",
      ".js": "text/javascript; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".json": "application/json; charset=utf-8",
      ".wasm": "application/wasm",
      ".swf": "application/x-shockwave-flash",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".svg": "image/svg+xml",
    }[ext] || "application/octet-stream";

  const immutable = [".wasm", ".swf", ".png", ".jpg", ".jpeg"].includes(ext);
  response.writeHead(200, {
    "content-type": contentType,
    "content-length": fileStat.size,
    "cache-control": immutable ? "public, max-age=31536000, immutable" : "no-cache",
  });
  fs.createReadStream(filePath).pipe(response);
}
