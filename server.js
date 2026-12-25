require("dotenv").config();
const express = require("express");
const basicAuth = require("express-basic-auth");
const http = require("http");
const fs = require("fs");
const path = require("path");

// Keep Chrome inside the deployed project so the runtime can find it.
process.env.PUPPETEER_CACHE_DIR = path.join(__dirname, ".puppeteer-cache");
const QRCode = require("qrcode");
const { Server } = require("socket.io");
const { Client, LocalAuth } = require("whatsapp-web.js");

const app = express();
const server = http.createServer(app);

// Accept both the standard environment names and the exact labels shown by
// some hosting dashboards (port, dash_User, dash_pasword, data dir).
const PORT = Number(process.env.PORT || process.env.port || 3000);
const DATA = path.resolve(process.env.DATA_DIR || process.env["data dir"] || "./data");
const AUTH = path.join(DATA, "sessions");
const META = path.join(DATA, "accounts.json");
const USER = process.env.DASH_USER || process.env.dash_User || "admin";
const PASS = process.env.DASH_PASSWORD || process.env.dash_pasword;
if (!PASS || PASS.length < 16) {
  console.error("Set DASH_PASSWORD (or dash_pasword) to a unique password of at least 16 characters.");
  process.exit(1);
}
fs.mkdirSync(AUTH, { recursive: true });
const io = new Server(server);
let accounts = {};
try { accounts = JSON.parse(fs.readFileSync(META, "utf8")); } catch {}
const clients = new Map();
const states = new Map();

function save() { fs.writeFileSync(META, JSON.stringify(accounts, null, 2), { mode: 0o600 }); }
function cleanId(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 28); }
function publicAccount(id) {
  return { id, name: accounts[id]?.name || id, status: states.get(id)?.status || "offline" };
}
function emitAccount(id) { io.emit("account:update", publicAccount(id)); }
function startClient(id) {
  if (clients.has(id)) return clients.get(id);
  const client = new Client({
    authStrategy: new LocalAuth({ clientId: id, dataPath: AUTH }),
    puppeteer: { headless: true, args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"] }
  });
  clients.set(id, client);
  states.set(id, { status: "starting", qr: null });
  client.on("qr", async qr => {
    states.get(id).qr = qr;
    states.get(id).status = "qr";
    emitAccount(id);
    io.emit("account:qr", { id, image: await QRCode.toDataURL(qr) });
  });
  client.on("authenticated", () => {
    states.get(id).status = "authenticated";
    states.get(id).qr = null;
    emitAccount(id);
  });
  client.on("ready", async () => {
    states.get(id).status = "ready";
    states.get(id).qr = null;
    emitAccount(id);
    await refreshChats(id).catch(() => {});
  });
  client.on("auth_failure", () => {
    states.get(id).status = "auth_failure";
    emitAccount(id);
  });
  client.on("disconnected", () => {
    states.get(id).status = "disconnected";
    emitAccount(id);
  });
  client.on("message", async msg => {
    const chat = await msg.getChat().catch(() => null);
    io.emit("message:new", {
      accountId: id, chatId: msg.from,
      chatName: chat?.name || chat?.pushname || msg.from,
      body: msg.body || (msg.hasMedia ? "[مرفق]" : ""),
      timestamp: msg.timestamp
    });
    refreshChats(id).catch(() => {});
  });
  client.initialize().catch(err => {
    console.error("WhatsApp client error:", id, err.message);
    states.get(id).status = "error";
    emitAccount(id);
  });
  return client;
}
async function refreshChats(id) {
  const c = clients.get(id);
  if (!c || states.get(id)?.status !== "ready") return [];
  const chats = await c.getChats();
  const list = chats.slice(0, 200).map(x => ({
    id: x.id._serialized, name: x.name || x.id.user,
    unread: x.unreadCount || 0, timestamp: x.timestamp || 0,
    lastMessage: x.lastMessage?.body || ""
  })).sort((a,b) => b.timestamp - a.timestamp);
  io.emit("chats:update", { accountId: id, chats: list });
  return list;
}

app.use(basicAuth({ users: { [USER]: PASS }, challenge: true, realm: "Multi WA" }));
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));
app.get("/api/accounts", (req,res) => res.json(Object.keys(accounts).map(publicAccount)));
app.post("/api/accounts", (req,res) => {
  const id = cleanId(req.body.id || "wa" + Date.now());
  if (!id) return res.status(400).json({ error: "معرّف الحساب غير صالح" });
  if (accounts[id]) return res.status(409).json({ error: "هذا الحساب موجود بالفعل" });
  accounts[id] = { name: String(req.body.name || id).slice(0, 45) };
  save();
  startClient(id);
  res.json(publicAccount(id));
});
app.get("/api/accounts/:id/qr", async (req,res) => {
  const qr = states.get(req.params.id)?.qr;
  if (!qr) return res.status(404).json({ error: "رمز QR غير جاهز بعد" });
  res.json({ image: await QRCode.toDataURL(qr) });
});
app.get("/api/accounts/:id/chats", async (req,res) => {
  try { res.json(await refreshChats(req.params.id)); }
  catch { res.status(503).json({ error: "الحساب غير متصل" }); }
});
app.get("/api/accounts/:id/chats/:chatId/messages", async (req,res) => {
  try {
    const client = clients.get(req.params.id);
    if (!client || states.get(req.params.id)?.status !== "ready") throw Error("offline");
    const chat = await client.getChatById(req.params.chatId);
    const messages = await chat.fetchMessages({ limit: 50 });
    res.json(messages.map(m => ({
      id: m.id._serialized, body: m.body || (m.hasMedia ? "[مرفق]" : ""),
      fromMe: m.fromMe, timestamp: m.timestamp
    })));
  } catch { res.status(503).json({ error: "تعذر تحميل المحادثة" }); }
});
app.post("/api/accounts/:id/send", async (req,res) => {
  const { chatId, body } = req.body || {};
  if (!chatId || !String(body || "").trim()) return res.status(400).json({ error: "اكتب رسالة" });
  try {
    const c = clients.get(req.params.id);
    if (!c || states.get(req.params.id)?.status !== "ready") return res.status(503).json({ error: "الحساب غير متصل" });
    await c.sendMessage(chatId, String(body).slice(0, 4000));
    res.json({ ok: true });
  } catch { res.status(500).json({ error: "تعذر إرسال الرسالة" }); }
});
app.delete("/api/accounts/:id", async (req,res) => {
  const id = req.params.id;
  const c = clients.get(id);
  if (c) {
    await c.logout().catch(() => {});
    await c.destroy().catch(() => {});
    clients.delete(id);
  }
  states.delete(id);
  delete accounts[id];
  save();
  res.json({ ok: true });
});
io.on("connection", socket => {
  socket.emit("accounts:init", Object.keys(accounts).map(publicAccount));
  for (const [id, s] of states) if (s.qr) QRCode.toDataURL(s.qr).then(image => socket.emit("account:qr", { id, image }));
});
for (const id of Object.keys(accounts)) startClient(id);
server.listen(PORT, "0.0.0.0", () => console.log("Multi WA running on port " + PORT));
process.on("SIGINT", async () => {
  for (const c of clients.values()) await c.destroy().catch(() => {});
  process.exit(0);
});
