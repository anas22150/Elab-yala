const $=id=>document.getElementById(id);
const socket=io({autoConnect:false});
let accounts=[],selected=null,chatId=null,chats=[],qrTimer=null,currentFilter="all",deferredInstall=null;

const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const digitsOnly=s=>String(s||"").replace(/\D/g,"");
const statusName=s=>({ready:"متصل",qr:"في انتظار مسح رمز QR",starting:"جارٍ التشغيل",authenticated:"تم التوثيق",disconnected:"غير متصل",auth_failure:"فشل التوثيق",error:"حدث خطأ"})[s]||"غير متصل";

async function api(url,opts={}) {
  const headers={...(opts.body instanceof FormData?{}:{"Content-Type":"application/json"}),...(opts.headers||{})};
  const r=await fetch(url,{...opts,headers});
  const d=await r.json().catch(()=>({}));
  if(!r.ok) throw Error(d.error||"حدث خطأ في الاتصال");
  return d;
}
async function connectSocket(){
  const data=await api("/api/socket-token");
  socket.auth={token:data.token};
  if(socket.connected)socket.disconnect();
  socket.connect();
}
function renderAccounts(){
  $("accounts").innerHTML="";
  $("accountCount").textContent=accounts.length;
  accounts.forEach(a=>{
    const d=document.createElement("button");
    d.className="account-chip"+(selected===a.id?" selected":"");
    d.type="button";
    d.innerHTML='<span class="mini-avatar">'+esc((a.name||a.id).slice(0,1))+'</span><span>'+esc(a.name||a.id)+'</span><i class="'+(a.status==="ready"?"online":"")+'"></i>';
    d.onclick=()=>select(a.id);
    $("accounts").append(d);
  });
}
async function load(){
  accounts=await api("/api/accounts");
  renderAccounts();
  if(accounts.length&&!selected)await select(accounts[0].id);
  if(!accounts.length){$("welcome").hidden=false;$("view").hidden=true;}
}
async function select(id){
  selected=id;chatId=null;clearInterval(qrTimer);
  $("app")?.classList.remove("chat-open");
  const a=accounts.find(x=>x.id===id);
  $("welcome").hidden=true;$("view").hidden=false;
  $("chatTitle").textContent=a?.name||id;
  $("chatAvatar").textContent=(a?.name||id).slice(0,1);
  $("status").textContent=statusName(a?.status);
  $("messages").innerHTML='<div class="empty-chat">اختر محادثة لعرض الرسائل</div>';
  $("message").disabled=true;
  $("send").querySelector(".send-btn").disabled=true;
  renderAccounts();
  await loadChats();
  await loadQR();
  startQRPoll();
}
async function loadQR(){
  if(!selected)return;
  try{
    const q=await api("/api/accounts/"+encodeURIComponent(selected)+"/qr");
    $("qr").src=q.image;$("qrbox").hidden=false;
    $("qrHint").textContent="افتح واتساب ← الأجهزة المرتبطة ← ربط جهاز، ثم امسح الرمز.";
  }catch(e){
    const st=await api("/api/accounts/"+encodeURIComponent(selected)+"/status").catch(()=>({status:"starting"}));
    if(st.status==="ready"){$("qrbox").hidden=true;return;}
    $("qrbox").hidden=false;$("qr").removeAttribute("src");
    $("qrHint").textContent=st.error?"تعذر تشغيل المتصفح: "+st.error:(st.status==="starting"?"جارٍ تشغيل المتصفح وتجهيز رمز الربط…":"لم يصل رمز الربط بعد؛ ستتم إعادة المحاولة تلقائيًا.");
  }
}
function startQRPoll(){
  clearInterval(qrTimer);
  qrTimer=setInterval(async()=>{
    if(!selected)return;
    const st=await api("/api/accounts/"+encodeURIComponent(selected)+"/status").catch(()=>null);
    if(!st)return;
    const a=accounts.find(x=>x.id===selected);
    if(a){a.status=st.status;renderAccounts();}
    $("status").textContent=statusName(st.status);
    if(st.status==="ready"){clearInterval(qrTimer);$("qrbox").hidden=true;await loadChats();return;}
    await loadQR();
  },2500);
}
async function loadChats(){
  if(!selected)return;
  try{chats=await api("/api/accounts/"+encodeURIComponent(selected)+"/chats");renderChats();}
  catch{$("chatlist").innerHTML='<div class="list-empty">ستظهر المحادثات بعد ربط الحساب وبدء الاتصال.</div>';}
}
function renderChats(){
  const q=$("search").value.trim().toLowerCase();
  let list=chats.filter(c=>{
    const matches=(String(c.name||"")+" "+String(c.lastMessage||"")).toLowerCase().includes(q);
    const filterOk=currentFilter==="all"||(currentFilter==="unread"?(c.unread||0)>0:!!c.pinned);
    return matches&&filterOk;
  });
  $("chatlist").innerHTML="";
  list.forEach(c=>{
    const d=document.createElement("button");d.type="button";
    d.className="chat-row"+(chatId===c.id?" active":"");
    const stamp=c.timestamp?new Date(c.timestamp*1000).toLocaleDateString("ar-EG",{day:"numeric",month:"short"}):"";
    d.innerHTML='<span class="contact-avatar">'+esc((c.name||"?").slice(0,1))+'</span><span class="chat-summary"><b>'+esc(c.name||"محادثة")+'</b><small>'+esc(c.lastMessage||"لا توجد رسائل")+'</small></span><span class="chat-meta">'+(c.pinned?'<span class="pin-mark" title="مثبت">📌</span>':"")+(c.unread?'<i>'+esc(c.unread)+'</i>':"")+'<small>'+esc(stamp)+'</small></span>';
    d.onclick=()=>openChat(c);
    $("chatlist").append(d);
  });
  if(!list.length){
    const empty=document.createElement("div");empty.className="list-empty";
    empty.textContent=q?"لا توجد محادثة مطابقة للبحث.":"لا توجد محادثات في هذا التصنيف.";
    $("chatlist").append(empty);
    const number=digitsOnly(q);
    if(q&&number.length>=8&&number.length<=15&&currentFilter==="all"){
      const start=document.createElement("button");start.type="button";start.className="start-chat";
      start.textContent="بدء محادثة مع +"+number;
      start.onclick=()=>beginChat(number);
      $("chatlist").append(start);
    }
  }
}
async function beginChat(number){
  try{
    const c=await api("/api/accounts/"+encodeURIComponent(selected)+"/chats/start",{method:"POST",body:JSON.stringify({number})});
    const item={id:c.id,name:c.name||number,lastMessage:"محادثة جديدة",unread:0};
    if(!chats.some(x=>x.id===item.id))chats.unshift(item);
    $("search").value="";renderChats();await openChat(item);
  }catch(e){alert(e.message);}
}
async function openChat(c){
  chatId=c.id;
  $("app")?.classList.add("chat-open");
  api("/api/accounts/"+encodeURIComponent(selected)+"/chats/"+encodeURIComponent(c.id)+"/action",{method:"POST",body:JSON.stringify({action:"read"})}).catch(()=>{});
  $("chatTitle").textContent=c.name;$("chatAvatar").textContent=(c.name||"?").slice(0,1);
  $("message").disabled=false;$("send").querySelector(".send-btn").disabled=false;
  renderChats();$("messages").innerHTML='<div class="list-empty">جارٍ تحميل الرسائل...</div>';
  try{
    const m=await api("/api/accounts/"+encodeURIComponent(selected)+"/chats/"+encodeURIComponent(c.id)+"/messages");
    $("messages").innerHTML="";m.forEach(addMessage);bottom();
  }catch{$("messages").innerHTML='<div class="list-empty">تعذر تحميل المحادثة</div>';}
}
function addMessage(m){
  const d=document.createElement("div");d.className="message-bubble"+(m.fromMe?" mine":"");
  const time=m.timestamp?new Date(m.timestamp*1000).toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"}):"";
  d.innerHTML='<div>'+esc(m.body||(m.hasMedia?"مرفق":""))+'</div>'+(m.hasMedia?'<button class="media-open" type="button">عرض / تنزيل المرفق</button>':"")+'<small>'+esc(time)+(m.fromMe?" ✓✓":"")+"</small>";
  if(m.hasMedia)d.querySelector(".media-open").onclick=()=>openMedia(m);
  $("messages").append(d);
}
async function openMedia(m){
  try{
    const r=await api("/api/accounts/"+encodeURIComponent(selected)+"/chats/"+encodeURIComponent(chatId)+"/media/"+encodeURIComponent(m.id));
    const a=document.createElement("a");a.href="data:"+r.mimetype+";base64,"+r.data;a.download=r.filename||"attachment";a.click();
  }catch(e){alert(e.message);}
}
function bottom(){$("messages").scrollTop=$("messages").scrollHeight;}
function modal(open){$("modal").hidden=!open;if(open)$("name").focus();}

$("add").onclick=()=>modal(true);
$("cancel").onclick=$("cancel2").onclick=()=>modal(false);
$("refresh").onclick=()=>loadChats();
$("search").oninput=renderChats;
document.querySelectorAll(".filter").forEach(btn=>btn.addEventListener("click",()=>{
  currentFilter=btn.dataset.filter||"all";
  document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===btn));
  renderChats();
}));
$("addForm").onsubmit=async e=>{
  e.preventDefault();const btn=$("create");btn.disabled=true;btn.textContent="جارٍ الإنشاء…";
  try{
    const a=await api("/api/accounts",{method:"POST",body:JSON.stringify({name:$("name").value.trim(),id:$("id").value.trim()})});
    accounts.push(a);modal(false);$("addForm").reset();await select(a.id);
  }catch(x){alert(x.message);}
  finally{btn.disabled=false;btn.textContent="إنشاء وربط";}
};
$("send").onsubmit=async e=>{
  e.preventDefault();const body=$("message").value.trim();if(!body||!chatId)return;
  const btn=$("send").querySelector(".send-btn");btn.disabled=true;
  try{
    await api("/api/accounts/"+encodeURIComponent(selected)+"/send",{method:"POST",body:JSON.stringify({chatId,body})});
    $("message").value="";addMessage({body,fromMe:true,timestamp:Date.now()/1000});bottom();
  }catch(x){alert(x.message);}
  finally{btn.disabled=false;$("message").focus();}
};
$("attach").onclick=()=>$("fileInput").click();
$("fileInput").onchange=async()=>{
  const file=$("fileInput").files[0];if(!file||!chatId)return;
  if(file.size>15*1024*1024){alert("الحد الأقصى للملف 15 ميجابايت");return;}
  const fd=new FormData();fd.append("file",file);fd.append("chatId",chatId);fd.append("voice",file.type.startsWith("audio/")?"true":"false");
  try{
    const r=await fetch("/api/accounts/"+encodeURIComponent(selected)+"/send-media",{method:"POST",body:fd});
    const d=await r.json();if(!r.ok)throw Error(d.error||"فشل الإرسال");
    addMessage({id:d.id,body:file.name,fromMe:true,timestamp:Date.now()/1000,hasMedia:true});bottom();
  }catch(e){alert(e.message);}
  finally{$("fileInput").value="";}
};
$("emoji").onclick=()=>{$("message").value+="😀";$("message").focus();};
$("logout").onclick=async()=>{
  if(!selected)return alert("أضف حسابًا أولًا.");
  const choice=prompt("إدارة الحساب الحالي:\n1 - حذف الحساب وفصل جلسته\n2 - تحديث المحادثات\n3 - إلغاء");
  if(choice==="2"){await loadChats();return;}
  if(choice!=="1")return;
  if(!confirm("سيتم فصل الحساب وحذف جلسة الربط المحفوظة لهذا الحساب. هل تريد المتابعة؟"))return;
  try{
    await api("/api/accounts/"+encodeURIComponent(selected),{method:"DELETE"});
    accounts=accounts.filter(a=>a.id!==selected);selected=null;chatId=null;chats=[];clearInterval(qrTimer);
    $("chatlist").innerHTML="";$("messages").innerHTML="";$("qrbox").hidden=true;
    $("app")?.classList.remove("chat-open");
    await load();
  }catch(e){alert(e.message);}
};
document.querySelector(".chat-tools button:first-child").onclick=()=>$("search").focus();
document.querySelector(".chat-tools button:last-child").onclick=async()=>{
  if(!chatId)return;
  const choice=prompt("إجراءات المحادثة:\n1 تثبيت\n2 إلغاء التثبيت\n3 أرشفة\n4 إلغاء الأرشفة");
  const actions={"1":"pin","2":"unpin","3":"archive","4":"unarchive"};
  if(!actions[choice])return;
  try{await api("/api/accounts/"+encodeURIComponent(selected)+"/chats/"+encodeURIComponent(chatId)+"/action",{method:"POST",body:JSON.stringify({action:actions[choice]})});await loadChats();}
  catch(e){alert(e.message);}
};
$("backToChats").onclick=()=>$("app")?.classList.remove("chat-open");
$("addGroup").onclick=()=>{
  if(!selected)return alert("اختر حسابًا أولًا.");
  $("groupModal").hidden=false;
};
$("groupCancel").onclick=$("groupCancel2").onclick=()=>$("groupModal").hidden=true;
$("groupForm").onsubmit=async e=>{
  e.preventDefault();const btn=$("groupCreate");btn.disabled=true;
  try{
    const participants=$("groupNumbers").value.split("\n").map(x=>x.trim()).filter(Boolean);
    await api("/api/accounts/"+encodeURIComponent(selected)+"/groups",{method:"POST",body:JSON.stringify({title:$("groupTitle").value,participants})});
    $("groupModal").hidden=true;$("groupForm").reset();await loadChats();alert("تم إرسال طلب إنشاء المجموعة.");
  }catch(x){alert(x.message);}
  finally{btn.disabled=false;}
};
socket.on("accounts:init",a=>{accounts=a;renderAccounts();});
socket.on("connect_error",async()=>{
  if(selected)$("status").textContent="تعذر التحديث المباشر؛ سيستمر فحص الاتصال.";
});
socket.on("account:update",a=>{
  const i=accounts.findIndex(x=>x.id===a.id);if(i<0)accounts.push(a);else accounts[i]=a;
  renderAccounts();
  if(selected===a.id){
    $("status").textContent=statusName(a.status);
    if(a.status==="ready"){$("qrbox").hidden=true;loadChats();}
    else if(a.status==="qr")loadQR();
  }
});
socket.on("account:qr",x=>{if(x.id===selected){$("qr").src=x.image;$("qrbox").hidden=false;}});
socket.on("chats:update",x=>{if(x.accountId===selected){chats=x.chats;renderChats();}});
socket.on("message:new",m=>{
  if(m.accountId===selected&&m.chatId===chatId){addMessage({id:m.id,body:m.body,hasMedia:m.hasMedia,fromMe:false,timestamp:m.timestamp});bottom();}
  else if(m.accountId===selected){const c=chats.find(x=>x.id===m.chatId);if(c)c.unread=(c.unread||0)+1;renderChats();}
});

window.addEventListener("beforeinstallprompt",e=>{
  e.preventDefault();deferredInstall=e;$("installApp").hidden=false;
});
$("installApp").onclick=async()=>{
  if(!deferredInstall){alert("من قائمة المتصفح اختر إضافة إلى الشاشة الرئيسية.");return;}
  deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;$("installApp").hidden=true;
};
window.addEventListener("appinstalled",()=>{$("installApp").hidden=true;});

connectSocket().catch(e=>console.warn("Live updates unavailable:",e.message));
load().catch(e=>alert(e.message));
if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
