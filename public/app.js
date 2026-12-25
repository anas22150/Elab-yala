const $=id=>document.getElementById(id);const socket=io();let accounts=[],selected=null,chatId=null,chats=[];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function api(url,opts={}){const r=await fetch(url,{headers:{"Content-Type":"application/json"},...opts});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"حدث خطأ");return d}
const statusName=s=>({ready:"متصل",qr:"في انتظار مسح QR",starting:"جارٍ التشغيل",authenticated:"تم التوثيق",disconnected:"غير متصل",auth_failure:"فشل التوثيق",error:"خطأ"})[s]||s;
function renderAccounts(){$("accounts").innerHTML="";accounts.forEach(a=>{const d=document.createElement("div");d.className="chat"+(selected===a.id?" active":"");d.innerHTML="<b>"+esc(a.name)+"</b><small>"+statusName(a.status)+"</small>";d.onclick=()=>select(a.id);$("accounts").append(d)})}
async function load(){accounts=await api("/api/accounts");renderAccounts();if(accounts.length)select(accounts[0].id)}
async function select(id){selected=id;chatId=null;const a=accounts.find(x=>x.id===id);$("welcome").hidden=true;$("view").hidden=false;$("accountName").textContent=a?.name||id;$("status").textContent=statusName(a?.status);$("messages").innerHTML="";$("chatTitle").textContent="اختر محادثة";$("message").disabled=true;$("send").querySelector("button").disabled=true;renderAccounts();await loadChats();await loadQR()}
async function loadQR(){try{const q=await api("/api/accounts/"+selected+"/qr");$("qr").src=q.image;$("qrbox").hidden=false}catch{$("qrbox").hidden=true}}
async function loadChats(){try{chats=await api("/api/accounts/"+selected+"/chats");renderChats()}catch{$("chatlist").textContent="ستظهر المحادثات بعد الاتصال"}}
function renderChats(){const q=$("search").value.toLowerCase();$("chatlist").innerHTML="";chats.filter(c=>c.name.toLowerCase().includes(q)).forEach(c=>{const d=document.createElement("div");d.className="chat"+(chatId===c.id?" active":"");d.innerHTML="<b>"+esc(c.name)+(c.unread?" ("+c.unread+")":"")+"</b><small>"+esc(c.lastMessage)+"</small>";d.onclick=()=>openChat(c);$("chatlist").append(d)})}
async function openChat(c){chatId=c.id;$("chatTitle").textContent=c.name;$("message").disabled=false;$("send").querySelector("button").disabled=false;renderChats();$("messages").textContent="جارٍ التحميل...";try{const m=await api("/api/accounts/"+selected+"/chats/"+encodeURIComponent(c.id)+"/messages");$("messages").innerHTML="";m.forEach(addMessage);bottom()}catch{$("messages").textContent="تعذر تحميل الرسائل"}}
function addMessage(m){const d=document.createElement("div");d.className="bubble"+(m.fromMe?" mine":"");d.innerHTML=esc(m.body)+"<small>"+new Date((m.timestamp||0)*1000).toLocaleString("ar-EG")+"</small>";$("messages").append(d)}
function bottom(){$("messages").scrollTop=$("messages").scrollHeight}
$("add").onclick=async()=>{const button=$("add");button.disabled=true;button.textContent="جارٍ إنشاء الحساب...";try{const n=accounts.length+1;const a=await api("/api/accounts",{method:"POST",body:JSON.stringify({name:"واتساب "+n})});accounts.push(a);await select(a.id)}catch(x){alert(x.message)}finally{button.disabled=false;button.textContent="＋ إنشاء حساب";}};
$("cancel").onclick=()=>$("modal").hidden=true;
$("addForm").onsubmit=e=>e.preventDefault();
$("remove").onclick=async()=>{if(!selected||!confirm("فصل الحساب وحذف جلسة الربط المحفوظة؟"))return;await api("/api/accounts/"+selected,{method:"DELETE"});selected=null;$("view").hidden=true;$("welcome").hidden=false;load()};
$("search").oninput=renderChats;
$("send").onsubmit=async e=>{e.preventDefault();const body=$("message").value.trim();if(!body||!chatId)return;try{await api("/api/accounts/"+selected+"/send",{method:"POST",body:JSON.stringify({chatId,body})});$("message").value="";addMessage({body,fromMe:true,timestamp:Date.now()/1000});bottom()}catch(x){alert(x.message)}};
socket.on("accounts:init",a=>{accounts=a;renderAccounts()});
socket.on("account:update",a=>{const i=accounts.findIndex(x=>x.id===a.id);if(i<0)accounts.push(a);else accounts[i]=a;renderAccounts();if(selected===a.id){$("status").textContent=statusName(a.status);if(a.status==="ready"){$("qrbox").hidden=true;loadChats()}else if(a.status==="qr")loadQR()}});
socket.on("account:qr",x=>{if(x.id===selected){$("qr").src=x.image;$("qrbox").hidden=false}});
socket.on("chats:update",x=>{if(x.accountId===selected){chats=x.chats;renderChats()}});
socket.on("message:new",m=>{if(m.accountId===selected&&m.chatId===chatId){addMessage({body:m.body,fromMe:false,timestamp:m.timestamp});bottom()}});
load().catch(e=>alert(e.message));