require("dotenv").config();
const express=require("express"),basicAuth=require("express-basic-auth"),http=require("http"),fs=require("fs"),path=require("path"),crypto=require("crypto"),multer=require("multer");
process.env.PUPPETEER_CACHE_DIR=path.join(__dirname,".puppeteer-cache");
const QRCode=require("qrcode"),{Server}=require("socket.io"),{Client,LocalAuth,MessageMedia}=require("whatsapp-web.js");
const app=express(),server=http.createServer(app);
const PORT=Number(process.env.PORT||process.env.port||3000);
const DATA=path.resolve(process.env.DATA_DIR||process.env["data dir"]||"./data"),AUTH=path.join(DATA,"sessions"),META=path.join(DATA,"accounts.json");
const USER=process.env.DASH_USER||process.env.dash_User||"admin",PASS=process.env.DASH_PASSWORD||process.env.dash_pasword;
if(!PASS||PASS.length<16){console.error("Set a unique DASH_PASSWORD of at least 16 characters.");process.exit(1)}
fs.mkdirSync(AUTH,{recursive:true});
const io=new Server(server,{maxHttpBufferSize:20e6});
let accounts={};try{accounts=JSON.parse(fs.readFileSync(META,"utf8"))}catch{}
const clients=new Map(),states=new Map(),socketTokens=new Map();
function findChrome(){const candidates=[process.env.CHROME_PATH,process.env.PUPPETEER_EXECUTABLE_PATH,"/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome","/opt/google/chrome/chrome"].filter(Boolean);return candidates.find(p=>fs.existsSync(p))||null;}
const CHROME_PATH=findChrome();if(CHROME_PATH)console.log("Using Chromium:",CHROME_PATH);else console.warn("Chromium was not found; install it or set CHROME_PATH.");
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:15*1024*1024}});
function save(){fs.writeFileSync(META,JSON.stringify(accounts,null,2),{mode:0o600})}
function cleanId(s){return String(s||"").toLowerCase().replace(/[^a-z0-9_-]/g,"").slice(0,28)}
function publicAccount(id){return{id,name:accounts[id]?.name||id,status:states.get(id)?.status||"offline"}}
function readyClient(id){if(!accounts[id])throw Error("الحساب غير موجود");const c=clients.get(id);if(!c||states.get(id)?.status!=="ready")throw Error("الحساب غير متصل");return c}
function emitAccount(id){io.emit("account:update",publicAccount(id))}
function startClient(id){
 if(clients.has(id))return clients.get(id);
 const client=new Client({authStrategy:new LocalAuth({clientId:id,dataPath:AUTH}),puppeteer:{headless:true,...(CHROME_PATH?{executablePath:CHROME_PATH}:{}),args:["--no-sandbox","--disable-setuid-sandbox","--disable-dev-shm-usage","--no-zygote"]}});
 clients.set(id,client);states.set(id,{status:"starting",qr:null});
 client.on("qr",async qr=>{states.get(id).qr=qr;states.get(id).status="qr";emitAccount(id);io.emit("account:qr",{id,image:await QRCode.toDataURL(qr)})});
 client.on("authenticated",()=>{states.get(id).status="authenticated";states.get(id).qr=null;emitAccount(id)});
 client.on("ready",async()=>{states.get(id).status="ready";states.get(id).qr=null;emitAccount(id);await refreshChats(id).catch(()=>{})});
 client.on("auth_failure",()=>{states.get(id).status="auth_failure";emitAccount(id)});
 client.on("disconnected",()=>{states.get(id).status="disconnected";emitAccount(id)});
 client.on("message",async msg=>{const chat=await msg.getChat().catch(()=>null);io.emit("message:new",{accountId:id,chatId:msg.from,chatName:chat?.name||chat?.pushname||msg.from,id:msg.id._serialized,body:msg.body|| (msg.hasMedia?"[مرفق]":""),hasMedia:!!msg.hasMedia,timestamp:msg.timestamp,type:msg.type});refreshChats(id).catch(()=>{})});
 client.on("message_create",msg=>{if(msg.fromMe)io.emit("message:sent",{accountId:id,chatId:msg.to,body:msg.body||"",timestamp:msg.timestamp})});
 client.initialize().catch(err=>{const detail=String(err&&err.stack||err&&err.message||err);console.error("Client initialization failed for",id,detail);const state=states.get(id)||{};state.status="error";state.error=String(err&&err.message||err||"Unknown error").slice(0,500);states.set(id,state);emitAccount(id)});
 return client;
}
async function refreshChats(id){
 const c=readyClient(id),all=await c.getChats();
 const list=all.slice(0,300).map(x=>({id:x.id._serialized,name:x.name||x.id.user,unread:x.unreadCount||0,timestamp:x.timestamp||0,lastMessage:x.lastMessage?.body||(x.lastMessage?.hasMedia?"[مرفق]":""),isGroup:!!x.isGroup,archived:!!x.archived,pinned:!!x.pinned})).sort((a,b)=>b.timestamp-a.timestamp);
 io.emit("chats:update",{accountId:id,chats:list});return list;
}
const auth=basicAuth({users:{[USER]:PASS},challenge:true,realm:"Multi WA",unauthorizedResponse:{error:"يلزم تسجيل الدخول"}});
app.use(auth);app.use(express.json({limit:"2mb"}));app.use(express.static(path.join(__dirname,"public")));
app.get("/api/socket-token",(req,res)=>{const token=crypto.randomBytes(32).toString("hex");socketTokens.set(token,Date.now()+24*60*60*1000);res.set("Cache-Control","no-store");res.json({token})});
io.use((socket,next)=>{
 const token=socket.handshake.auth&&socket.handshake.auth.token;
 const expires=token&&socketTokens.get(token);
 if(expires&&expires>Date.now())return next();
 if(token)socketTokens.delete(token);
 next(new Error("Unauthorized"));
});
app.get("/api/health",(req,res)=>res.json({ok:true,accounts:Object.keys(accounts).length}));
app.get("/api/accounts",(req,res)=>res.json(Object.keys(accounts).map(publicAccount)));
app.post("/api/accounts",(req,res)=>{const id=cleanId(req.body.id||"wa"+Date.now());if(!id)return res.status(400).json({error:"معرّف الحساب غير صالح"});if(accounts[id])return res.status(409).json({error:"هذا الحساب موجود بالفعل"});accounts[id]={name:String(req.body.name||id).slice(0,45)};save();startClient(id);res.json(publicAccount(id))});
app.get("/api/accounts/:id/status",(req,res)=>{const s=states.get(req.params.id)||{status:"offline"};res.json({id:req.params.id,status:s.status||"offline",error:s.error||null,hasQR:!!s.qr})});
app.get("/api/accounts/:id/qr",async(req,res)=>{const qr=states.get(req.params.id)?.qr;if(!qr)return res.status(404).json({error:"رمز QR غير جاهز بعد",status:states.get(req.params.id)?.status||"offline",detail:states.get(req.params.id)?.error||null});try{res.json({image:await QRCode.toDataURL(qr,{width:320,margin:2,errorCorrectionLevel:"H"})})}catch(e){res.status(500).json({error:"تعذر إنشاء صورة QR: "+e.message})}});
app.get("/api/accounts/:id/chats",async(req,res)=>{try{res.json(await refreshChats(req.params.id))}catch(e){res.status(503).json({error:e.message})}});
app.get("/api/accounts/:id/contacts",async(req,res)=>{try{const c=readyClient(req.params.id),items=await c.getContacts();res.json(items.filter(x=>x.isUser&&x.id?.user).slice(0,500).map(x=>({id:x.id._serialized,name:x.name||x.pushname||x.number||x.id.user,number:x.number||x.id.user}))) }catch(e){res.status(503).json({error:e.message})}});
app.post("/api/accounts/:id/chats/start",async(req,res)=>{try{const c=readyClient(req.params.id),number=String(req.body.number||"").replace(/\D/g,"");if(number.length<8||number.length>15)return res.status(400).json({error:"اكتب رقمًا دوليًا صحيحًا"});const found=await c.getNumberId(number);if(!found)return res.status(404).json({error:"الرقم غير مسجل على واتساب"});const chat=await c.getChatById(found._serialized);res.json({id:chat.id._serialized,name:chat.name||number})}catch(e){res.status(400).json({error:e.message})}});
app.get("/api/accounts/:id/chats/:chatId/messages",async(req,res)=>{try{const c=readyClient(req.params.id),chat=await c.getChatById(req.params.chatId),messages=await chat.fetchMessages({limit:60});res.json(messages.map(m=>({id:m.id._serialized,body:m.body||"",fromMe:m.fromMe,timestamp:m.timestamp,type:m.type,hasMedia:m.hasMedia,caption:m.body||""}))) }catch(e){res.status(503).json({error:"تعذر تحميل المحادثة: "+e.message})}});
app.get("/api/accounts/:id/chats/:chatId/media/:messageId",async(req,res)=>{try{const c=readyClient(req.params.id),chat=await c.getChatById(req.params.chatId),items=await chat.fetchMessages({limit:100}),msg=items.find(x=>x.id._serialized===req.params.messageId);if(!msg||!msg.hasMedia)return res.status(404).json({error:"المرفق غير متاح"});const media=await msg.downloadMedia();if(!media)return res.status(404).json({error:"تعذر تنزيل المرفق"});res.json({mimetype:media.mimetype,filename:media.filename||"attachment",data:media.data})}catch(e){res.status(500).json({error:"تعذر تحميل المرفق: "+e.message})}});
app.post("/api/accounts/:id/send",async(req,res)=>{const{chatId,body}=req.body||{};if(!chatId||!String(body||"").trim())return res.status(400).json({error:"اكتب رسالة"});try{const c=readyClient(req.params.id);const sent=await c.sendMessage(chatId,String(body).slice(0,4000));res.json({ok:true,id:sent.id._serialized,timestamp:sent.timestamp})}catch(e){res.status(500).json({error:"تعذر إرسال الرسالة: "+e.message})}});
app.post("/api/accounts/:id/send-media",upload.single("file"),async(req,res)=>{try{if(!req.file)return res.status(400).json({error:"اختر ملفًا أولًا"});const c=readyClient(req.params.id),chatId=String(req.body.chatId||"");if(!chatId)return res.status(400).json({error:"المحادثة غير محددة"});const media=new MessageMedia(req.file.mimetype,req.file.buffer.toString("base64"),req.file.originalname);const options={caption:String(req.body.caption||"").slice(0,1000),sendAudioAsVoice:req.body.voice==="true"};const sent=await c.sendMessage(chatId,media,options);res.json({ok:true,id:sent.id._serialized})}catch(e){res.status(500).json({error:"تعذر إرسال المرفق: "+e.message})}});
app.post("/api/accounts/:id/groups",async(req,res)=>{try{const c=readyClient(req.params.id),title=String(req.body.title||"").trim(),numbers=Array.isArray(req.body.participants)?req.body.participants:[];if(title.length<1||numbers.length<2)return res.status(400).json({error:"اكتب اسم المجموعة ورقمين على الأقل"});const ids=[];for(const n of numbers){const digits=String(n).replace(/\D/g,"");const found=await c.getNumberId(digits);if(found)ids.push(found._serialized)}if(ids.length<2)return res.status(400).json({error:"يلزم وجود رقمين مسجلين على واتساب على الأقل"});const result=await c.createGroup(title,ids);res.json({ok:true,result})}catch(e){res.status(500).json({error:"تعذر إنشاء المجموعة: "+e.message})}});
app.post("/api/accounts/:id/chats/:chatId/action",async(req,res)=>{try{const c=readyClient(req.params.id),chat=await c.getChatById(req.params.chatId),action=req.body.action;const actions={read:()=>chat.sendSeen(),archive:()=>chat.archive(),unarchive:()=>chat.unarchive(),pin:()=>chat.pin(),unpin:()=>chat.unpin(),typing:()=>chat.sendStateTyping(),stopTyping:()=>chat.clearState()};if(!actions[action])return res.status(400).json({error:"الإجراء غير مدعوم"});await actions[action]();res.json({ok:true})}catch(e){res.status(400).json({error:"تعذر تنفيذ الإجراء: "+e.message})}});
app.delete("/api/accounts/:id",async(req,res)=>{const id=req.params.id;if(!accounts[id])return res.status(404).json({error:"الحساب غير موجود"});const c=clients.get(id);if(c){await c.logout().catch(()=>{});await c.destroy().catch(()=>{});clients.delete(id)}states.delete(id);delete accounts[id];save();res.json({ok:true})});
io.on("connection",socket=>{socket.emit("accounts:init",Object.keys(accounts).map(publicAccount));for(const[id,s]of states)if(s.qr)QRCode.toDataURL(s.qr).then(image=>socket.emit("account:qr",{id,image}))});
for(const id of Object.keys(accounts))startClient(id);
server.listen(PORT,"0.0.0.0",()=>console.log("Multi WA running on port "+PORT));
process.on("SIGINT",async()=>{for(const c of clients.values())await c.destroy().catch(()=>{});process.exit(0)});
