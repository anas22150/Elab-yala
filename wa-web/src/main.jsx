import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const DEMO = [
  {
    id:"c1", name:"مريم أحمد", initials:"م", color:"rose", online:true, unread:2, group:false, about:"متاحة الآن",
    messages:[
      {id:"m11",text:"صباح الخير! أخبارك إيه؟",fromMe:false,time:"09:12"},
      {id:"m12",text:"الحمد لله تمام، وإنتِ؟",fromMe:true,time:"09:14",status:"read"},
      {id:"m13",text:"كنت عايزة أسألك عن الملف اللي اتكلمنا عنه امبارح",fromMe:false,time:"09:18"},
      {id:"m14",text:"هبعتهولك أول ما أخلص التعديل 🌿",fromMe:true,time:"09:20",status:"delivered"},
      {id:"m15",text:"تمام، شكرًا جدًا ❤️",fromMe:false,time:"09:26"}
    ]
  },
  {
    id:"c2", name:"فريق المشروع", initials:"ف", color:"violet", online:false, unread:0, group:true, about:"مجموعة · 6 أعضاء",
    messages:[
      {id:"m21",text:"أحمد: رفعت آخر نسخة من التصميم.",fromMe:false,time:"أمس"},
      {id:"m22",text:"سارة: ممتاز، هراجعها النهارده.",fromMe:false,time:"أمس"},
      {id:"m23",text:"تمام يا جماعة، مستني ملاحظاتكم.",fromMe:true,time:"أمس",status:"read"}
    ]
  },
  {
    id:"c3", name:"يوسف", initials:"ي", color:"blue", online:true, unread:0, group:false, about:"متصل",
    messages:[
      {id:"m31",text:"شوفت التحديث الجديد؟",fromMe:false,time:"08:41"},
      {id:"m32",text:"أيوه، شكله منظم جدًا 👌",fromMe:true,time:"08:45",status:"read"}
    ]
  },
  {
    id:"c4", name:"العائلة ❤️", initials:"ع", color:"amber", online:false, unread:5, group:true, about:"مجموعة · 9 أعضاء",
    messages:[
      {id:"m41",text:"مستنيينكم يوم الجمعة إن شاء الله",fromMe:false,time:"أمس"},
      {id:"m42",text:"إن شاء الله، هكون موجود",fromMe:true,time:"أمس",status:"delivered"}
    ]
  },
  {
    id:"c5", name:"نور", initials:"ن", color:"teal", online:false, unread:0, group:false, about:"آخر ظهور منذ قليل",
    messages:[
      {id:"m51",text:"بعتلك اللينك اللي طلبته",fromMe:false,time:"الثلاثاء"},
      {id:"m52",text:"وصل، شكرًا يا نور",fromMe:true,time:"الثلاثاء",status:"read"}
    ]
  },
  {
    id:"c6", name:"ملاحظات شخصية", initials:"✎", color:"slate", online:false, unread:0, group:false, about:"مساحة خاصة",
    messages:[
      {id:"m61",text:"لا تنسَ مراجعة قائمة المهام.",fromMe:true,time:"الإثنين",status:"read"},
      {id:"m62",text:"فكرة: ترتيب الملفات في مجلدات منفصلة.",fromMe:true,time:"الإثنين",status:"read"}
    ]
  },
  {
    id:"c7", name:"سلمى", initials:"س", color:"pink", online:true, unread:1, group:false, about:"متاحة الآن",
    messages:[
      {id:"m71",text:"ممكن نتكلم بعد الظهر؟",fromMe:false,time:"الأحد"}
    ]
  }
];

const icons = {
  chat:<><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 3h.5a8.5 8.5 0 0 1 8 8z"/></>,
  users:<><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
  archive:<><rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M10 13h4"/></>,
  star:<><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></>,
  search:<><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  plus:<><path d="M12 5v14M5 12h14"/></>,
  more:<><circle cx="5" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="19" cy="12" r="1" fill="currentColor"/></>,
  settings:<><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1a1.7 1.7 0 0 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 0 1-3.4 0v-.2A1.7 1.7 0 0 0 8 17.4l-.1.1a1.7 1.7 0 0 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4.2a1.7 1.7 0 0 1 0-3.4h.2A1.7 1.7 0 0 0 5.6 6l-.1-.1a1.7 1.7 0 0 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2v-.2a1.7 1.7 0 0 1 3.4 0v.2A1.7 1.7 0 0 0 17.2 4l.1-.1a1.7 1.7 0 0 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 0 1 0 3.4h-.2a1.7 1.7 0 0 0-1.4 2.3z"/></>,
  phone:<><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.2-1.3a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.8 2.1z"/></>,
  video:<><rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/></>,
  attach:<><path d="m21.4 11.1-8.5 8.5a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7L9.9 17a2 2 0 0 1-2.8-2.8l8.5-8.5"/></>,
  smile:<><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/></>,
  send:<><path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/></>,
  back:<><path d="m15 18-6-6 6-6"/></>,
  check:<><path d="m5 12 4 4L19 6"/><path d="m11 12 4 4 5-5"/></>,
  moon:<><path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13z"/></>,
  sun:<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></>,
  close:<><path d="m18 6-12 12M6 6l12 12"/></>,
  info:<><circle cx="12" cy="12" r="10"/><path d="M12 16v-4m0-4h.01"/></>
};

function Icon({name,size=20,strokeWidth=1.8,className=""}){
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]||icons.chat}</svg>;
}
function getSaved(){
  try{
    const raw=localStorage.getItem("multi-wa-browser-demo-v1");
    if(!raw)return DEMO;
    const value=JSON.parse(raw);
    return Array.isArray(value)&&value.length?value:DEMO;
  }catch{return DEMO;}
}
function clock(){return new Date().toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"});}
function timeValue(value){return String(value||"").length>5?clock():value;}
function App(){
  const [chats,setChats]=useState(getSaved);
  const [activeId,setActiveId]=useState("c1");
  const [search,setSearch]=useState("");
  const [filter,setFilter]=useState("all");
  const [message,setMessage]=useState("");
  const [mobileOpen,setMobileOpen]=useState(false);
  const [newChatOpen,setNewChatOpen]=useState(false);
  const [connectOpen,setConnectOpen]=useState(false);
  const [emojiOpen,setEmojiOpen]=useState(false);
  const [dark,setDark]=useState(false);
  const [toast,setToast]=useState("");
  const [contactName,setContactName]=useState("");
  const [contactNumber,setContactNumber]=useState("");
  const [menuOpen,setMenuOpen]=useState(false);
  const inputRef=useRef(null);
  const messagesRef=useRef(null);
  const fileRef=useRef(null);

  useEffect(()=>{localStorage.setItem("multi-wa-browser-demo-v1",JSON.stringify(chats));},[chats]);
  useEffect(()=>{messagesRef.current?.scrollTo({top:messagesRef.current.scrollHeight,behavior:"smooth"});},[activeId,chats]);
  useEffect(()=>{if(toast){const t=setTimeout(()=>setToast(""),2800);return()=>clearTimeout(t);}},[toast]);

  const active=chats.find(c=>c.id===activeId)||null;
  const visible=useMemo(()=>{
    return chats.filter(c=>{
      const q=search.trim().toLowerCase();
      const last=c.messages?.[c.messages.length-1]?.text||"";
      const found=!q||(c.name+" "+last).toLowerCase().includes(q);
      const filtered=filter==="all"||(filter==="unread"&&(c.unread||0)>0)||(filter==="groups"&&c.group)||(filter==="archived"&&c.archived);
      return found&&filtered&&!c.archived;
    }).sort((a,b)=>new Date(b.updated||0)-new Date(a.updated||0));
  },[chats,search,filter]);

  function pickChat(id){
    setActiveId(id);setMobileOpen(true);
    setChats(prev=>prev.map(c=>c.id===id?{...c,unread:0}:c));
  }
  function sendMessage(event){
    event?.preventDefault();
    const text=message.trim();
    if(!text||!active)return;
    const item={id:"local-"+Date.now(),text,fromMe:true,time:clock(),status:"sent",local:true};
    setChats(prev=>prev.map(c=>c.id===activeId?{...c,messages:[...(c.messages||[]),item],updated:new Date().toISOString()}:c));
    setMessage("");setToast("حُفظت الرسالة في هذا المتصفح فقط — لم تُرسل إلى WhatsApp.");
    setEmojiOpen(false);
  }
  function addContact(event){
    event.preventDefault();
    const name=contactName.trim();
    if(!name)return;
    const id="new-"+Date.now();
    const item={id,name,initials:name.slice(0,1),color:"teal",online:false,unread:0,group:false,about:contactNumber.trim()||"محادثة جديدة",messages:[],updated:new Date().toISOString()};
    setChats(prev=>[item,...prev]);setActiveId(id);setMobileOpen(true);
    setNewChatOpen(false);setContactName("");setContactNumber("");
    setToast("أُضيفت محادثة محلية جديدة.");
  }
  function attachFile(event){
    const file=event.target.files?.[0];if(!file||!active)return;
    const item={id:"file-"+Date.now(),text:"ملف مرفق: "+file.name,fromMe:true,time:clock(),status:"sent",local:true,attachment:true};
    setChats(prev=>prev.map(c=>c.id===activeId?{...c,messages:[...(c.messages||[]),item],updated:new Date().toISOString()}:c));
    setToast("تمت إضافة اسم الملف إلى العرض المحلي فقط.");
    event.target.value="";
  }
  function clearDemo(){
    if(!confirm("هل تريد استعادة المحادثات التجريبية؟ سيتم حذف التعديلات المحلية الحالية."))return;
    localStorage.removeItem("multi-wa-browser-demo-v1");setChats(DEMO);setActiveId("c1");setFilter("all");setToast("تمت استعادة بيانات العرض التجريبي.");
  }
  function formatPreview(c){
    const last=c.messages?.[c.messages.length-1];
    if(!last)return "ابدأ المحادثة";
    return (last.fromMe?"أنت: ":"")+last.text;
  }
  return (
    <div className={dark?"app-shell dark":"app-shell"}>
      <div className="top-accent"/>
      <div className="workspace">
        <aside className={mobileOpen?"sidebar mobile-hidden":"sidebar"}>
          <div className="sidebar-head">
            <div className="brand">
              <div className="brand-symbol"><Icon name="chat" size={22}/></div>
              <div><strong>Multi WA</strong><small>مساحة المراسلة</small></div>
            </div>
            <div className="head-actions">
              <button className="icon-button" title="محادثة جديدة" onClick={()=>setNewChatOpen(true)}><Icon name="plus"/></button>
              <button className="icon-button" title="المزيد" onClick={()=>setMenuOpen(v=>!v)}><Icon name="more"/></button>
              {menuOpen&&<div className="dropdown"><button onClick={()=>{setDark(v=>!v);setMenuOpen(false)}}><Icon name={dark?"sun":"moon"} size={17}/>{dark?"الوضع الفاتح":"الوضع الداكن"}</button><button onClick={()=>{clearDemo();setMenuOpen(false)}}><Icon name="settings" size={17}/>استعادة بيانات العرض</button><button onClick={()=>{setConnectOpen(true);setMenuOpen(false)}}><Icon name="info" size={17}/>حالة الربط</button></div>}
            </div>
          </div>
          <div className="profile-strip">
            <div className="avatar avatar-self">م</div>
            <div className="profile-copy"><b>مساحة العمل</b><small>واجهة مستقلة للمتصفح</small></div>
            <span className="demo-pill"><i/>عرض تجريبي</span>
          </div>
          <div className="search-box"><Icon name="search" size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="ابحث في المحادثات" aria-label="ابحث في المحادثات"/>{search&&<button onClick={()=>setSearch("")} aria-label="مسح البحث"><Icon name="close" size={16}/></button>}</div>
          <div className="filter-tabs" role="tablist" aria-label="تصفية المحادثات">
            {[["all","الكل"],["unread","غير مقروءة"],["groups","المجموعات"]].map(([key,label])=><button key={key} className={filter===key?"active":""} onClick={()=>setFilter(key)} role="tab" aria-selected={filter===key}>{label}</button>)}
          </div>
          <div className="chat-list">
            {visible.map(c=>{
              const last=c.messages?.[c.messages.length-1];
              return <button key={c.id} className={"chat-item"+(activeId===c.id?" selected":"")} onClick={()=>pickChat(c.id)}>
                <div className={"avatar avatar-"+c.color}>{c.initials||c.name.slice(0,1)}{c.online&&<i className="online-dot"/>}</div>
                <div className="chat-item-body">
                  <div className="chat-line"><strong>{c.name}</strong><time>{timeValue(last?.time)}</time></div>
                  <div className="chat-line preview-line"><span>{formatPreview(c)}</span>{c.unread>0&&<b className="unread-count">{c.unread}</b>}</div>
                </div>
              </button>;
            })}
            {!visible.length&&<div className="no-chats"><div className="no-chat-icon"><Icon name="search" size={24}/></div><b>لا توجد محادثات</b><span>جرّب كلمة بحث أو تصنيفًا آخر.</span></div>}
          </div>
          <div className="sidebar-bottom">
            <div className="secure-note"><span className="secure-lock">⌑</span><span>بيانات هذا العرض محفوظة محليًا على جهازك.</span></div>
            <button className="connect-mini" onClick={()=>setConnectOpen(true)}><span className="connect-dot"/>تهيئة الربط الرسمي</button>
          </div>
        </aside>

        <main className={mobileOpen?"chat-panel mobile-active":"chat-panel"}>
          {active?<>
            <header className="chat-header">
              <button className="back-button" onClick={()=>setMobileOpen(false)} aria-label="العودة للمحادثات"><Icon name="back"/></button>
              <div className={"avatar avatar-"+active.color}>{active.initials||active.name.slice(0,1)}{active.online&&<i className="online-dot"/>}</div>
              <div className="chat-header-person"><strong>{active.name}</strong><small>{active.about||"محادثة تجريبية"}</small></div>
              <div className="chat-header-actions">
                <button className="icon-button" title="مكالمة صوتية غير متاحة في وضع العرض" onClick={()=>setToast("المكالمات غير متاحة في هذا العرض.")}><Icon name="phone"/></button>
                <button className="icon-button" title="مكالمة مرئية غير متاحة في وضع العرض" onClick={()=>setToast("مكالمات الفيديو غير متاحة في هذا العرض.")}><Icon name="video"/></button>
                <button className="icon-button" title="معلومات الربط" onClick={()=>setConnectOpen(true)}><Icon name="more"/></button>
              </div>
            </header>
            <div className="demo-banner"><Icon name="info" size={15}/><span>وضع العرض التجريبي: الرسائل هنا محلية ولا تصل إلى حساب واتساب حقيقي.</span><button onClick={()=>setConnectOpen(true)}>التفاصيل</button></div>
            <div className="messages-area" ref={messagesRef}>
              <div className="day-divider"><span>اليوم</span></div>
              {active.messages?.map((m,i)=><div key={m.id||i} className={"message-row"+(m.fromMe?" outgoing":" incoming")}>
                <div className="message-bubble">
                  {m.attachment&&<div className="attachment-card"><span className="attachment-icon">▤</span><span>{m.text.replace("ملف مرفق: ","")}</span></div>}
                  {!m.attachment&&<div className="message-text">{m.text}</div>}
                  <div className="message-meta"><time>{timeValue(m.time)}</time>{m.fromMe&&<span className={"message-check "+(m.status==="read"?"read":"")}>✓✓</span>}</div>
                  {m.local&&<div className="local-tag">محلي</div>}
                </div>
              </div>)}
              {!active.messages?.length&&<div className="conversation-empty"><div className="empty-bubble"><Icon name="chat" size={27}/></div><strong>ابدأ محادثة جديدة</strong><span>اكتب رسالة لتظهر في سجل العرض المحلي.</span></div>}
            </div>
            <form className="composer" onSubmit={sendMessage}>
              <input ref={fileRef} type="file" hidden onChange={attachFile}/>
              <button type="button" className="composer-icon" title="إرفاق ملف" onClick={()=>fileRef.current?.click()}><Icon name="attach" size={22}/></button>
              <div className="emoji-wrap">
                <button type="button" className="composer-icon" title="رمز تعبيري" onClick={()=>setEmojiOpen(v=>!v)}><Icon name="smile" size={22}/></button>
                {emojiOpen&&<div className="emoji-popover">{["😀","😂","🥰","❤️","👍","🙏","✨","🌿"].map(x=><button type="button" key={x} onClick={()=>{setMessage(v=>v+x);setEmojiOpen(false);inputRef.current?.focus()}}>{x}</button>)}</div>}
              </div>
              <input ref={inputRef} value={message} onChange={e=>setMessage(e.target.value)} placeholder="اكتب رسالة في وضع العرض…" aria-label="اكتب رسالة"/>
              <button type="submit" className="send-button" disabled={!message.trim()} title="إضافة الرسالة محليًا"><Icon name="send" size={19}/></button>
            </form>
          </>:<div className="welcome-screen">
            <div className="welcome-illustration"><div className="welcome-orbit orbit-one"/><div className="welcome-orbit orbit-two"/><div className="welcome-chat-icon"><Icon name="chat" size={54}/></div><span className="spark spark-a">✦</span><span className="spark spark-b">✧</span></div>
            <h1>كل محادثاتك في مساحة واحدة</h1>
            <p>واجهة متصفح مستقلة بتصميم عربي متجاوب، جاهزة لاحقًا لربط خدمة مراسلة معتمدة.</p>
            <div className="welcome-chips"><span><Icon name="check" size={15}/> واجهة متجاوبة</span><span><Icon name="check" size={15}/> حفظ محلي</span><span><Icon name="check" size={15}/> بحث وتصنيفات</span></div>
            <div className="welcome-foot"><span className="small-lock">⌑</span> لا يوجد اتصال بحساب WhatsApp في هذا الإصدار.</div>
          </div>}
        </main>
      </div>

      {newChatOpen&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setNewChatOpen(false)}}><form className="modal-card" onSubmit={addContact}>
        <button type="button" className="modal-close" onClick={()=>setNewChatOpen(false)}><Icon name="close"/></button>
        <div className="modal-symbol"><Icon name="users" size={24}/></div><h2>محادثة جديدة</h2><p>أضف اسمًا لبدء محادثة داخل العرض المحلي.</p>
        <label>اسم جهة الاتصال<input autoFocus value={contactName} onChange={e=>setContactName(e.target.value)} placeholder="اكتب الاسم" required maxLength={50}/></label>
        <label>رقم الهاتف (اختياري)<input value={contactNumber} onChange={e=>setContactNumber(e.target.value)} placeholder="مثال: +20…" inputMode="tel"/></label>
        <div className="modal-actions"><button type="button" className="button-quiet" onClick={()=>setNewChatOpen(false)}>إلغاء</button><button className="button-primary" type="submit">إضافة المحادثة</button></div>
      </form></div>}

      {connectOpen&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setConnectOpen(false)}}><div className="modal-card connect-card">
        <button type="button" className="modal-close" onClick={()=>setConnectOpen(false)}><Icon name="close"/></button>
        <div className="modal-symbol"><Icon name="info" size={24}/></div><h2>حالة الربط</h2>
        <div className="connection-status"><span className="status-pulse"/>غير متصل بخدمة رسائل حقيقية</div>
        <p>هذه نسخة واجهة للمتصفح. كل الرسائل المعروضة تجريبية أو محفوظة داخل متصفحك فقط.</p>
        <div className="requirements">
          <b>ما يلزم لتفعيل الرسائل الفعلية</b>
          <div><span>01</span> حساب WhatsApp Business مؤهل لدى Meta.</div>
          <div><span>02</span> إعداد Cloud API وWebhook رسمي.</div>
          <div><span>03</span> تخزين آمن للمحادثات ومفاتيح الوصول.</div>
        </div>
        <p className="modal-footnote">لن نطلب منك إدخال كلمات مرور أو رموز وصول داخل هذه الصفحة أو المحادثة.</p>
        <div className="modal-actions"><button className="button-primary" onClick={()=>setConnectOpen(false)}>حسنًا</button></div>
      </div></div>}

      {toast&&<div className="toast"><Icon name="info" size={17}/><span>{toast}</span></div>}
      <div className="build-label">MULTI WA <span>واجهة مستقلة · غير رسمية</span></div>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<React.StrictMode><App/></React.StrictMode>);
