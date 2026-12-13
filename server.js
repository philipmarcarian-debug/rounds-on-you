// Round's On You: lobby server. No dependencies. Run with: node server.js
// Rooms live in memory. Each phone holds an event stream open and posts its own
// "presence" (name, vote, and for the host the game state); the server relays
// the list of everyone in the room to everyone in the room.
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const MAX_ROOMS = 2000, MAX_PEERS = 40, MAX_BODY = 8192, MAX_PRESENCE = 4096;
const GRACE_MS = 20000, HEARTBEAT_MS = 20000;
const INDEX = path.join(__dirname, "public", "index.html");

const rooms = new Map(); // code -> Map(peerId -> {key, presence, res, timer})
const okRoom = s => typeof s === "string" && /^[a-z]{4}$/.test(s);
const okId = s => typeof s === "string" && /^[a-z0-9]{8,32}$/.test(s);

function snapshot(room) {
  const list = [];
  for (const [peer, p] of room) list.push({ peer, presence: p.presence });
  return "event: peers\ndata: " + JSON.stringify(list) + "\n\n";
}
function broadcast(code) {
  const room = rooms.get(code);
  if (!room) return;
  const msg = snapshot(room);
  for (const p of room.values()) if (p.res) p.res.write(msg);
}
function drop(code, peer) {
  const room = rooms.get(code);
  if (!room) return;
  const p = room.get(peer);
  if (!p) return;
  clearTimeout(p.timer);
  if (p.res) p.res.end();
  room.delete(peer);
  if (room.size === 0) rooms.delete(code); else broadcast(code);
}
// Find or admit a peer. Returns null when the key is wrong or the room is full.
function admit(code, peer, key) {
  let room = rooms.get(code);
  if (!room) {
    if (rooms.size >= MAX_ROOMS) return null;
    room = new Map(); rooms.set(code, room);
  }
  let p = room.get(peer);
  if (p) return p.key === key ? p : null;
  if (room.size >= MAX_PEERS) return null;
  p = { key, presence: {}, res: null, timer: null };
  room.set(peer, p);
  return p;
}
function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}
function readJson(req, cb) {
  let size = 0; const chunks = [];
  req.on("data", c => { size += c.length; if (size > MAX_BODY) req.destroy(); else chunks.push(c); });
  req.on("end", () => { try { cb(JSON.parse(Buffer.concat(chunks).toString("utf8"))); } catch (e) { cb(null); } });
  req.on("error", () => {});
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");

  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    fs.readFile(INDEX, (err, data) => {
      if (err) { res.writeHead(500); res.end("Missing public/index.html"); return; }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
      res.end(data);
    });
    return;
  }
  if (req.method === "GET" && url.pathname === "/healthz") { send(res, 200, { ok: true, rooms: rooms.size }); return; }

  if (req.method === "GET" && url.pathname === "/events") {
    const code = url.searchParams.get("room"), peer = url.searchParams.get("peer"), key = url.searchParams.get("key");
    if (!okRoom(code) || !okId(peer) || !okId(key)) { send(res, 400, { error: "bad_request" }); return; }
    const p = admit(code, peer, key);
    if (!p) { send(res, 403, { error: "refused" }); return; }
    clearTimeout(p.timer);
    if (p.res) p.res.end();
    res.writeHead(200, {
      "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive", "X-Accel-Buffering": "no"
    });
    res.write("retry: 2000\n\n");
    p.res = res;
    broadcast(code);
    req.on("close", () => {
      if (p.res !== res) return;
      p.res = null;
      p.timer = setTimeout(() => drop(code, peer), GRACE_MS);
    });
    return;
  }

  if (req.method === "POST" && (url.pathname === "/presence" || url.pathname === "/leave")) {
    readJson(req, body => {
      if (!body || !okRoom(body.room) || !okId(body.peer) || !okId(body.key)) { send(res, 400, { error: "bad_request" }); return; }
      if (url.pathname === "/leave") {
        const room = rooms.get(body.room), p = room && room.get(body.peer);
        if (p && p.key === body.key) drop(body.room, body.peer);
        send(res, 200, { ok: true }); return;
      }
      const pr = body.presence;
      if (!pr || typeof pr !== "object" || Array.isArray(pr) || JSON.stringify(pr).length > MAX_PRESENCE) { send(res, 400, { error: "bad_presence" }); return; }
      const p = admit(body.room, body.peer, body.key);
      if (!p) { send(res, 403, { error: "refused" }); return; }
      p.presence = pr;
      if (!p.res && !p.timer) p.timer = setTimeout(() => drop(body.room, body.peer), GRACE_MS);
      broadcast(body.room);
      send(res, 200, { ok: true });
    });
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain" }); res.end("Not found");
});

setInterval(() => {
  for (const room of rooms.values()) for (const p of room.values()) if (p.res) p.res.write(": keep-alive\n\n");
}, HEARTBEAT_MS);

server.listen(PORT, () => console.log("Round's On You listening on port " + PORT));
