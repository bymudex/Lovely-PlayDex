'use strict';
/* الدردشة والأصدقاء والدعوات. يعتمد على المتغيرات المعرّفة في index.html */
(()=>{
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const button=(text,cls,onclick)=>{const b=el('button',cls,text);b.type='button';b.onclick=onclick;return b};
const EXPIRE=10*60*1000;

let me=null,myCode='',started=false,starting=false;
let friends=[],users={},notes={},userOff={};
let tab='global',dmWith=null,chatOff=null,roomOff=null,roomCode=null,roomSeen=null,roomUnread=0;
let hidden=[];try{hidden=JSON.parse(localStorage.getItem('lpdHidden'))||[]}catch{}

// المسار الفاضي بيرمي خطأ في Firebase، فالجذر يتطلب من غير مسار
const R=path=>path?F.D.ref(F.db,path):F.D.ref(F.db);
const name=()=>clean($('name').value)||'لاعب';
const fail=e=>{console.warn(e.message);toast(/permission/i.test(e.message)?'تعذّر تنفيذ الطلب. تأكد من نشر قواعد الأمان الجديدة.':'تعذّر الاتصال: '+String(e.code||e.message).slice(0,120))};
const pair=uid=>[me,uid].sort().join('_');
const userName=uid=>(users[uid]&&users[uid].name)||'لاعب';

/* ---------- الواجهة ---------- */
const bar=el('nav','bar'),sheet=el('div','sheet'),toasts=el('div','toasts'),menu=el('div','menu');
sheet.hidden=menu.hidden=true;
const chatBtn=button('الدردشة','',()=>show(S?'room':'global')),friendBtn=button('الأصدقاء','',()=>show('friends'));
const chatBadge=el('i'),friendBadge=el('i');chatBadge.hidden=friendBadge.hidden=true;chatBtn.append(chatBadge);friendBtn.append(friendBadge);bar.append(chatBtn,friendBtn,button('الحساب','',()=>account()));

const head=el('header'),tabs=el('div','tabs'),body=el('div','body');
const tabButtons={global:button('العامة','',()=>show('global')),room:button('الغرفة','',()=>show('room')),friends:button('الأصدقاء','',()=>show('friends'))};
tabs.append(...Object.values(tabButtons));
head.append(tabs,button('إغلاق','ghost',close));

const chatView=el('div','chat'),chatTitle=el('div','title'),list=el('div','msgs'),form=el('form'),input=el('input'),send=el('button','send','إرسال');
input.maxLength=200;input.placeholder='اكتب رسالتك';input.autocomplete='off';input.setAttribute('aria-label','رسالتك');
// شريط الرد والتسجيل
const replyBar=el('div','replybar'),replyText=el('span'),recTime=el('span','rectime');
const mic=button('','mic',()=>record()),recCancel=button('إلغاء','ghost',()=>stopRecord(false));
mic.setAttribute('aria-label','تسجيل صوتي');
mic.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7"/></svg>';
replyBar.append(replyText,button('✕','ghost',()=>setReply(null)));
replyBar.hidden=recTime.hidden=recCancel.hidden=true;
form.append(input,recTime,recCancel,mic,send);chatView.append(chatTitle,list,replyBar,form);

const friendView=el('div','friends'),mine=el('div','mycode'),codeText=el('b','','…');
const copy=button('نسخ','ghost',async()=>{try{await navigator.clipboard.writeText(myCode);toast('تم نسخ المعرّف')}catch{toast(myCode)}});
mine.append(el('span','','معرّفك:'),codeText,copy);
const addForm=el('form'),addInput=el('input');
addInput.inputMode='numeric';addInput.maxLength=8;addInput.placeholder='معرّف الصديق (8 أرقام)';addInput.setAttribute('aria-label','معرّف الصديق');
addForm.append(addInput,el('button','send','إضافة صديق'));
const requests=el('div'),friendList=el('div');
friendView.append(mine,addForm,requests,friendList);
body.append(chatView,friendView);sheet.append(head,body);
document.body.append(bar,sheet,menu,toasts);

// نافذة تأكيد بشكل التطبيق بدل confirm بتاعة المتصفح
function ask(title,text,yes){
  return new Promise(done=>{
    const d=el('dialog','ask'),row=el('div');
    const no=button('إلغاء','no',()=>d.close());
    row.append(button(yes,'ok',()=>d.close('yes')),no);
    d.append(el('h3','',title),el('p','',text),row);
    d.onclick=e=>{if(e.target===d)d.close()};
    d.onclose=()=>{d.remove();done(d.returnValue==='yes')};
    document.body.append(d);d.showModal();no.focus();
  });
}
function toast(text){
  const t=el('div','toast',text);toasts.append(t);setTimeout(()=>t.remove(),3500);
}
let menuTimer=0;
function openMenu(box){
  clearTimeout(menuTimer);menu.classList.remove('closing');menu.replaceChildren(box);menu.hidden=false;
}
function closeMenu(){
  if(menu.hidden)return;
  clearTimeout(menuTimer);menu.classList.add('closing');
  menuTimer=setTimeout(()=>{menu.hidden=true;menu.classList.remove('closing')},200);
}
function actions(title,items){
  const box=el('div');box.append(el('b','',title),...items.map(([label,fn])=>button(label,'',()=>{closeMenu();fn()})),button('إلغاء','ghost',closeMenu));
  openMenu(box);
}
menu.onclick=e=>{if(e.target===menu)closeMenu()};

/* ---------- البدء والحساب ---------- */
async function start(){
  if(started||starting)return;
  starting=true;
  try{
    await firebase();
    gate.hidden=!!F.uid;
    try{F.uid?localStorage.setItem('lpdAuthed','1'):localStorage.removeItem('lpdAuthed')}catch{}
    if(!F.uid){starting=false;return}
    me=F.uid;
    checkBirth();
    showLogout();
    const D=F.D;
    D.onValue(R('.info/connected'),s=>{
      if(s.val()!==true)return;
      D.onDisconnect(R('users/'+me+'/online')).set(false).then(()=>D.update(R('users/'+me),{online:true,name:name()})).catch(fail);
    });
    D.onValue(R('friends/'+me),s=>{friends=Object.keys(s.val()||{});watchUsers();draw()},fail);
    D.onValue(R('notes/'+me),s=>{notes=Object.fromEntries(Object.entries(s.val()||{}).filter(([k])=>!hidden.includes(k)));handleNotes();draw()},fail);
    myCode=(await D.get(R('users/'+me+'/fc'))).val()||await newCode();
    codeText.textContent=myCode;
    started=true;draw();showMine();
  }catch(e){fail(e)}
  starting=false;
}
async function newCode(){
  let error;
  for(let i=0;i<4;i++){
    const code=String(10000000+crypto.getRandomValues(new Uint32Array(1))[0]%90000000);
    try{await F.D.set(R('fcodes/'+code),me);await F.D.set(R('users/'+me+'/fc'),code);return code}catch(e){error=e}
  }
  throw error;
}
function watchUsers(){
  for(const id in userOff)if(!friends.includes(id)){userOff[id]();delete userOff[id]}
  for(const id of friends)if(!userOff[id])userOff[id]=F.D.onValue(R('users/'+id),s=>{users[id]=s.val()||{};draw()},fail);
}
$('name').addEventListener('change',()=>{if(started)F.D.update(R('users/'+me),{name:name()}).catch(fail)});

/* ---------- تسجيل الدخول ---------- */
// Firebase يحتاج بريدًا، فنصنع واحدًا داخليًا من اسم المستخدم
const mail=u=>u+'@users.lovely-playdex.app';
const AUTH_ERRORS={
  'auth/email-already-in-use':'اسم المستخدم محجوز. اختر اسمًا آخر.',
  'auth/invalid-credential':'اسم المستخدم أو كلمة المرور غير صحيحة.',
  'auth/weak-password':'كلمة المرور ضعيفة. استخدم 6 أحرف على الأقل.',
  'auth/operation-not-allowed':'طريقة الدخول هذه غير مفعّلة في Firebase.',
  'auth/unauthorized-domain':'أضف رابط الموقع إلى Authorized domains في Firebase.',
  'auth/popup-blocked':'المتصفح منع نافذة Google. اسمح بالنوافذ المنبثقة.',
  'auth/too-many-requests':'محاولات كثيرة. حاول بعد قليل.'
};
const authFail=e=>{
  console.warn(e.code||e.message);
  if(e.code!=='auth/popup-closed-by-user'&&e.code!=='auth/cancelled-popup-request')toast(AUTH_ERRORS[e.code]||'تعذّر تسجيل الدخول: '+(e.code||e.message));
};
// بعد تغيير الحساب نعيد تحميل الصفحة ليبدأ كل شيء بالحساب الجديد
function finish(displayName){
  try{
    if(displayName)localStorage.setItem('lpdName',clean(displayName));
    localStorage.setItem('lpdAuthed','1');
  }catch{}
  if(S)leave();
  location.reload();
}
async function google(){
  const {U,auth}=F,provider=new U.GoogleAuthProvider(),resolver=U.browserPopupRedirectResolver,user=auth.currentUser;
  try{
    // الضيف يُربط بحسابه فلا يفقد أصدقاءه
    const result=await(user&&user.isAnonymous?U.linkWithPopup(user,provider,resolver):U.signInWithPopup(auth,provider,resolver));
    finish(result.user.displayName||result.user.providerData?.[0]?.displayName);
  }catch(e){
    if(e.code!=='auth/credential-already-in-use')return authFail(e);
    try{const r=await U.signInWithCredential(auth,U.GoogleAuthProvider.credentialFromError(e));finish(r.user.displayName)}catch(err){authFail(err)}
  }
}
const validBirth=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='1900-01-01'&&v<=new Date().toISOString().slice(0,10);
// تاريخ الميلاد خاص: لا يقرؤه إلا صاحب الحساب
const saveBirth=(uid,v)=>F.D.set(R('private/'+uid+'/birth'),v);
let signingUp=false;
async function password(username,pass,create,birth){
  const {U,auth}=F,user=auth.currentUser;
  username=username.trim().toLowerCase();
  if(!/^[a-z0-9_]{3,16}$/.test(username))return toast('اسم المستخدم من 3 إلى 16: حروف إنجليزية أو أرقام أو _');
  if(pass.length<6)return toast(AUTH_ERRORS['auth/weak-password']);
  if(create&&!validBirth(birth))return toast('أدخل تاريخ ميلاد صحيحًا.');
  signingUp=true;
  try{
    if(!create)await U.signInWithEmailAndPassword(auth,mail(username),pass);
    else if(user&&user.isAnonymous)await U.linkWithCredential(user,U.EmailAuthProvider.credential(mail(username),pass));
    else await U.createUserWithEmailAndPassword(auth,mail(username),pass);
    if(create)await saveBirth(auth.currentUser.uid,birth).catch(fail);   // لو فشل نطلبه بعد الدخول
    finish(username);
  }catch(e){signingUp=false;authFail(e)}
}
async function logout(){
  if(!await ask('تسجيل الخروج','هل تريد تسجيل الخروج؟','خروج'))return;
  try{
    await F.D.update(R('users/'+me),{online:false});
    if(S)leave();
    await F.U.signOut(F.auth);
    try{localStorage.removeItem('lpdAuthed')}catch{}
    location.reload();
  }catch(e){authFail(e)}
}
function account(){
  const user=F&&F.auth.currentUser;
  if(!user||user.isAnonymous)return;
  const internal=user.email&&user.email.endsWith('@users.lovely-playdex.app');
  const box=el('div');
  box.append(el('b','','حسابك'),el('p','',internal?'اسم المستخدم: '+user.email.split('@')[0]:'حساب Google: '+(user.email||'')),button('تسجيل الخروج','',logout),button('إغلاق','ghost',closeMenu));
  openMenu(box);
}

/* ---------- شاشة الدخول (إلزامية) ---------- */
const gate=el('div','gate');
const field=(type,label,auto)=>{const i=el('input');i.type=type;i.placeholder=label;i.autocomplete=auto;i.setAttribute('aria-label',label);return i};
const birthField=()=>{
  const wrap=el('label','birth','تاريخ الميلاد'),i=field('date','تاريخ الميلاد','bday');
  i.min='1900-01-01';i.max=new Date().toISOString().slice(0,10);wrap.append(i);return[wrap,i];
};
const ready=fn=>()=>{if(F)return fn();start();toast('جارٍ الاتصال، حاول بعد لحظات.')};
function gateScreen(mode){
  const box=el('div'),f=el('form'),[birthWrap,birth]=birthField();
  box.append(el('h2','','Lovely PlayDex'));
  if(mode==='birth'){      // حساب Google أو حساب قديم بلا تاريخ ميلاد
    f.append(birthWrap,el('button','send','حفظ ومتابعة'),button('تسجيل الخروج','new',logout));
    f.onsubmit=async e=>{
      e.preventDefault();
      if(!validBirth(birth.value))return toast('أدخل تاريخ ميلاد صحيحًا.');
      try{await saveBirth(F.uid,birth.value);gate.hidden=true}catch(err){fail(err)}
    };
    box.append(el('p','','أدخل تاريخ ميلادك لإكمال حسابك'),f);
  }else{
    const create=mode==='signup';
    const u=field('text','اسم المستخدم (بالإنجليزية)','username'),p=field('password','كلمة المرور',create?'new-password':'current-password');
    u.maxLength=16;u.autocapitalize='none';
    f.append(u,...(create?[birthWrap]:[]),p,el('button','send',create?'إنشاء الحساب':'تسجيل الدخول'),
      button(create?'لدي حساب بالفعل':'إنشاء حساب جديد','new',()=>gateScreen(create?'login':'signup')));
    f.onsubmit=e=>{e.preventDefault();ready(()=>password(u.value,p.value,create,birth.value))()};
    if(!create)f.append(button('نسيت كلمة المرور؟','new',()=>toast('لو ربطت حسابك بـ Google من قبل، ادخل بزرار Google. غير كده مفيش طريقة لاسترجاعها.')));
    box.append(el('p','',create?'أنشئ حسابك':'سجّل الدخول للمتابعة'),f,button('المتابعة باستخدام Google','google',ready(google)));
  }
  gate.replaceChildren(box);
}
gateScreen('login');
async function checkBirth(){
  if(signingUp)return;
  try{
    if(!(await F.D.get(R('private/'+me+'/birth'))).exists()){gateScreen('birth');gate.hidden=false}
  }catch(e){fail(e)}
}

// من سبق له الدخول لا تظهر له الشاشة أثناء التحميل (ويستطيع اللعب دون إنترنت)
try{gate.hidden=localStorage.getItem('lpdAuthed')==='1'}catch{}
document.body.append(gate);
const account_row=el('div','top');account_row.hidden=true;
function showLogout(){
  const user=F.auth.currentUser,label=user.email&&user.email.endsWith('@users.lovely-playdex.app')?user.email.split('@')[0]:user.email||'';
  const more=[];
  // الحظر القديم المحفوظ على الجهاز يتسجل في السيرفر كمان
  for(const id of hidden)F.D.set(R('blocks/'+user.uid+'/'+id),true).catch(()=>{});
  if('Notification' in window&&Notification.permission==='default')more.push(button('تفعيل الإشعارات','ghost',async()=>{await Notification.requestPermission();showLogout()}));
  if((user.email||'').endsWith('@users.lovely-playdex.app')&&!user.providerData.some(p=>p.providerId==='google.com'))more.push(button('ربط Google للاسترجاع','ghost',linkGoogle));
  if(hidden.length)more.push(button('إلغاء حظر الكل','ghost',unblockAll));
  const privacy=el('a','ghost','الخصوصية');privacy.href='privacy.html';
  account_row.replaceChildren(el('span','pill ok',label),button('تسجيل الخروج','ghost',logout),...more,privacy,button('حذف الحساب','ghost del',deleteAccount));
  account_row.style.flexWrap='wrap';
  account_row.hidden=false;
}
$('home').prepend(account_row);

/* ---------- الطلبات والدعوات ---------- */
const note=(to,type,extra={})=>F.D.set(R('notes/'+to+'/'+me+'/'+type),{name:name(),t:F.D.serverTimestamp(),...extra});
const drop=(from,type)=>F.D.remove(R('notes/'+me+'/'+from+'/'+type)).catch(fail);

async function request(uid){
  if(!started)return toast('جارٍ الاتصال، حاول بعد لحظات.');
  if(uid===me)return toast('هذا هو معرّفك أنت.');
  if(friends.includes(uid))return toast('هذا اللاعب في قائمة أصدقائك بالفعل.');
  if(notes[uid]&&notes[uid].friend)return accept(uid);
  try{await note(uid,'friend');toast('تم إرسال طلب الصداقة')}catch(e){fail(e)}
}
async function accept(uid){
  try{
    await F.D.update(R(''),{
      ['friends/'+me+'/'+uid]:true,['friends/'+uid+'/'+me]:true,
      ['notes/'+me+'/'+uid+'/friend']:null,['notes/'+uid+'/'+me+'/accept']:{name:name(),t:F.D.serverTimestamp()}
    });
    toast('تمت إضافة الصديق');
  }catch(e){fail(e)}
}
async function removeFriend(uid){
  if(await ask('حذف صديق','هل تريد حذف '+userName(uid)+' من أصدقائك؟','حذف'))
    F.D.update(R(''),{['friends/'+me+'/'+uid]:null,['friends/'+uid+'/'+me]:null}).catch(fail);
}
async function join(code){
  if(!/^[1-9]\d{5}$/.test(code))return;
  if(S&&S.code===code)return toast('أنت داخل هذه الغرفة بالفعل.');
  if(S&&!await ask('مغادرة الغرفة','ستغادر غرفتك الحالية. هل تريد المتابعة؟','متابعة'))return;
  if(S||L)leave();
  close();$('code').value=code;$('joinForm').requestSubmit();
}
const notified=new Set();
function notify(from,n){
  const texts={msg:'بعتلك رسالة',friend:'عايز يضيفك',invite:'بيدعوك لغرفته'};
  for(const type in texts){
    if(!n[type])continue;
    const key=from+type+n[type].t;
    if(notified.has(key))continue;
    notified.add(key);
    if(document.hidden&&window.Notification&&Notification.permission==='granted')
      navigator.serviceWorker?.ready.then(r=>r.showNotification('Lovely PlayDex',{body:n[type].name+' '+texts[type],icon:'icon-192.png',tag:from+type,dir:'rtl'})).catch(()=>{});
  }
}
// صورة رمزية: أول حرف بلون ثابت لكل لاعب
function avatar(uid,n){
  const a=el('span','av',[...String(n)][0]||'؟');
  a.style.background='hsl('+[...String(uid)].reduce((h,c)=>(h*31+c.charCodeAt(0))%360,0)+' 70% 72%)';
  return a;
}
// زرار التثبيت بيظهر لما المتصفح يسمح، وبيفتح نافذتنا قبل نافذة المتصفح
const installCss=el('style',null,`
.inst{position:fixed;inset:0;z-index:999;display:flex;align-items:flex-end;justify-content:center;background:#0b0518b3}
.inst>div{width:min(100%,440px);box-sizing:border-box;background:var(--card);border:2px solid var(--line);border-bottom:0;border-radius:32px 32px 0 0;padding:0 22px calc(20px + env(safe-area-inset-bottom));text-align:center;animation:instUp .25s ease-out}
.inst img{width:96px;height:96px;border-radius:26px;margin-top:-48px;border:4px solid var(--card);box-shadow:0 6px 0 var(--coral-d)}
.inst h2{margin:12px 0 4px}
.inst p{color:var(--mute);margin:0 0 18px}
.inst .btn{display:block;width:100%}
.inst .ghost{margin-top:12px}
@keyframes instUp{from{transform:translateY(100%)}}
@media (prefers-reduced-motion:reduce){.inst>div{animation:none}}`);
document.head.append(installCss);
addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();
  const open=()=>{
    const back=el('div','inst'),box=el('div'),img=el('img');
    img.src='icon-192.png';img.alt='';
    box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','تثبيت Lovely PlayDex');
    const go=button('ثبّت اللعبة','btn',()=>{e.prompt();back.remove();b.remove()});
    box.append(img,el('h2',null,'Lovely PlayDex'),el('p',null,'ضيفها على شاشتك وافتح ألعابك بلمسة واحدة'),go,button('مش دلوقتي','ghost',()=>back.remove()));
    back.append(box);back.onclick=ev=>{if(ev.target===back)back.remove()};
    document.body.append(back);go.focus();
  };
  const b=button('ثبّت التطبيق','ghost',open);
  $('home').append(b);
});
function handleNotes(){
  for(const from in notes){
    const n=notes[from];
    notify(from,n);
    if(n.accept){toast(n.accept.name+' قبل طلب الصداقة');drop(from,'accept')}
    for(const type of ['invite','join'])if(n[type]&&Date.now()-n[type].t>EXPIRE)drop(from,type);
    if(n.msg&&dmWith===from&&!sheet.hidden)drop(from,'msg');
  }
}
// بطاقات الدعوة وطلب الانضمام تظهر أعلى الشاشة حتى يتم الرد عليها
const cards=el('div','cards');document.body.append(cards);
function drawCards(){
  const out=[];
  for(const from in notes){
    const {invite,join:ask}=notes[from];
    const card=(text,yes,type)=>{const c=el('div','invite');c.append(el('p','',text),button('قبول','yes',yes),button('رفض','ghost',()=>drop(from,type)));out.push(c)};
    if(invite&&Date.now()-invite.t<EXPIRE)card(invite.name+' يدعوك إلى غرفته',()=>{drop(from,'invite');join(String(invite.code))},'invite');
    if(ask&&Date.now()-ask.t<EXPIRE)card(ask.name+' يطلب الانضمام إليك',()=>{
      if(!S)return toast('أنشئ غرفة أولًا ثم اقبل الطلب.');
      note(from,'invite',{code:S.code}).then(()=>{drop(from,'join');toast('تم إرسال الدعوة')}).catch(fail);
    },'join');
  }
  cards.replaceChildren(...out);
}

/* ---------- الحظر والإبلاغ والحساب ---------- */
const saveHidden=()=>{try{localStorage.setItem('lpdHidden',JSON.stringify(hidden))}catch{}};
async function block(uid,n){
  if(!started||uid===me||!await ask('حظر '+n+'؟','مش هتشوف رسايله ولا طلباته.','حظر'))return;
  if(!hidden.includes(uid))hidden.push(uid);saveHidden();delete notes[uid];
  F.D.set(R('blocks/'+me+'/'+uid),true).catch(fail);
  if(friends.includes(uid))F.D.update(R(),{['friends/'+me+'/'+uid]:null,['friends/'+uid+'/'+me]:null}).catch(fail);
  if(dmWith===uid)show('friends');
  showLogout();subscribe();draw();toast('تم الحظر');
}
function unblockAll(){F.D.remove(R('blocks/'+me)).catch(fail);hidden.length=0;saveHidden();showLogout();subscribe();toast('تم إلغاء الحظر، والقائمة هتتحدث بعد إعادة فتح الموقع')}
function report(uid,n,text=''){
  if(!started||uid===me)return;
  const send=reason=>F.D.set(F.D.push(R('reports/'+me)),{u:uid,n:String(n).slice(0,40),reason,x:String(text).slice(0,300),t:F.D.serverTimestamp()})
    .then(()=>toast('وصل البلاغ')).catch(fail);
  setTimeout(()=>actions('سبب الإبلاغ',['إساءة أو شتيمة','مضايقة','محتوى غير لائق'].map(r=>[r,()=>send(r)])));
}
async function linkGoogle(){
  try{await F.U.linkWithPopup(F.auth.currentUser,new F.U.GoogleAuthProvider());toast('تم الربط. لو نسيت كلمة المرور ادخل بـ Google');showLogout()}
  catch(e){e.code==='auth/credential-already-in-use'?toast('حساب Google ده مستخدم لحساب تاني'):fail(e)}
}
async function deleteAccount(){
  if(!started)return toast('جارٍ الاتصال، حاول بعد لحظات.');
  const user=F.auth.currentUser;
  if(Date.now()-Date.parse(user.metadata.lastSignInTime)>240000)return toast('للأمان: سجّل خروج وادخل تاني، وبعدين احذف الحساب خلال 4 دقايق.');
  if(!await ask('حذف الحساب نهائيًا؟','مش هتقدر ترجعه.','حذف الحساب'))return;
  const D=F.D,gone=path=>D.remove(R(path));
  try{
    await D.onDisconnect(R('users/'+me+'/online')).cancel();
    for(const id of friends)await D.update(R(),{['friends/'+me+'/'+id]:null,['friends/'+id+'/'+me]:null});
    for(const from in notes)for(const type in notes[from])await gone('notes/'+me+'/'+from+'/'+type);
    if(myCode)await gone('fcodes/'+myCode);
    await gone('private/'+me+'/birth');
    await gone('blocks/'+me);
    await gone('users/'+me);
    await F.U.deleteUser(user);
    try{localStorage.removeItem('lpdAuthed')}catch{}
    location.reload();
  }catch(e){fail(e)}
}

/* ---------- الدردشة ---------- */
const lastMessages=(path,fn)=>F.D.onValue(F.D.query(R(path),F.D.limitToLast(50)),s=>fn(Object.entries(s.val()||{})),fail);
let reply=null;
function setReply(m){
  reply=m?{n:String(m.n).slice(0,14),x:String(m.x).slice(0,80)}:null;
  replyBar.hidden=!reply;
  if(reply){replyText.textContent='رد على '+reply.n+': '+reply.x;input.focus()}
}
// مشغّل واحد برة الرسائل، عشان الصوت ميقطعش لما القائمة تتحدث
const player=new Audio();let playing=null;
// شرايط الصوت: طول كل شريط على حسب قوة الصوت في الجزء ده
const BARS=32,peaks=new Map();let decoder;
async function loadPeaks(src){
  const data=Uint8Array.from(atob(src.slice(src.indexOf(',')+1)),c=>c.charCodeAt(0));
  decoder??=new OfflineAudioContext(1,1,44100);
  const ch=(await decoder.decodeAudioData(data.buffer)).getChannelData(0),size=Math.floor(ch.length/BARS)||1;
  const v=Array.from({length:BARS},(_,n)=>{
    let sum=0;for(let i=n*size;i<(n+1)*size;i++)sum+=(ch[i]||0)**2;
    return Math.sqrt(sum/size);
  });
  const max=Math.max(...v,.01);
  return v.map(x=>x/max);
}
function drawWave(id,src,wave){
  if(!peaks.has(id))peaks.set(id,loadPeaks(src).catch(()=>null));
  peaks.get(id).then(v=>v?.forEach((x,n)=>wave.children[n].style.height=Math.round(4+x*22)+'px'));
}
const voiceCss=el('style',null,`
.msg-row .voice{display:flex;align-items:center;gap:10px}
.pp{width:16px;height:18px;flex:none;background:currentColor;clip-path:polygon(0 0,100% 50%,0 100%)}
.voice.on .pp{clip-path:polygon(0 0,35% 0,35% 100%,0 100%,0 0,65% 0,100% 0,100% 100%,65% 100%,65% 0)}
.wave{display:flex;align-items:center;gap:2px;height:28px}
.wave i{width:3px;height:4px;border-radius:2px;background:var(--mute);opacity:.6}
.wave i.done{background:var(--sun);opacity:1}
.dur{font-size:.8rem;font-variant-numeric:tabular-nums}`);
document.head.append(voiceCss);
function voiceButton(id,m){
  const b=button('','voice',e=>{
    e.stopPropagation();
    if(playing===id&&!player.paused)return player.pause();
    if(playing!==id){playing=id;player.src=m.a}
    player.play().catch(()=>toast('تعذّر تشغيل الرسالة الصوتية على هذا الجهاز.'));
  });
  b.dataset.id=id;b.dataset.sec=Number(m.d)||0;b.dir='ltr';
  const wave=el('span','wave');
  for(let n=0;n<BARS;n++)wave.append(el('i'));
  b.append(el('span','pp'),wave,el('span','dur',clock(m.d||0)));
  drawWave(id,m.a,wave);paintVoice(b);
  return b;
}
const clock=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const paintVoice=b=>{
  const mine=b.dataset.id===playing,on=mine&&!player.paused;
  const done=mine&&!player.ended?player.currentTime/(+b.dataset.sec||1):0;
  b.classList.toggle('on',on);
  b.setAttribute('aria-label',(on?'إيقاف':'تشغيل')+' رسالة صوتية '+clock(+b.dataset.sec));
  b.querySelectorAll('.wave i').forEach((x,n)=>x.classList.toggle('done',n/BARS<done));
};
for(const type of ['play','pause','ended','timeupdate'])player.addEventListener(type,()=>list.querySelectorAll('.voice').forEach(paintVoice));
// سحب الرسالة لليمين للرد
function swipe(row,m){
  let x=null,y=0,dx=0,moved=false;
  const end=ok=>{
    if(x===null)return;
    x=null;row.classList.remove('dragging');row.style.transform='';
    if(ok&&dx>55)setReply(m);
    dx=0;
  };
  row.addEventListener('pointerdown',e=>{x=e.clientX;y=e.clientY;dx=0;moved=false});
  row.addEventListener('pointermove',e=>{
    if(x===null)return;
    const mx=e.clientX-x;
    if(Math.abs(mx)>10&&Math.abs(mx)>Math.abs(e.clientY-y)){
      if(!moved){row.setPointerCapture(e.pointerId);row.classList.add('dragging')}
      moved=true;dx=Math.max(0,mx);row.style.transform='translateX('+90*(1-Math.exp(-dx/90))+'px)';   // مقاومة بتزيد مع السحب
    }
  });
  row.addEventListener('pointerup',()=>end(true));
  row.addEventListener('pointercancel',()=>end(false));
  // بعد السحب منفتحش القائمة
  row.addEventListener('click',e=>{if(moved){e.stopPropagation();moved=false}},true);
}
async function removeMessage(path,id){
  if(await ask('حذف الرسالة؟','هتتحذف عند الجميع.','حذف'))F.D.remove(R(path+'/'+id)).catch(fail);
}
function renderMessages(items){
  const path=chatPath();
  const nearEnd=list.scrollHeight-list.scrollTop-list.clientHeight<80;
  const rows=items.filter(([,m])=>!hidden.includes(m.u)).map(([id,m])=>{
    const row=el('div','msg-row'+(m.u===me?' me':''));
    if(m.u!==me&&!dmWith){
      const who=button(m.n,'who-name',()=>actions(m.n,[
        ['إضافة صديق',()=>request(m.u)],
        ['حظر',()=>block(m.u,m.n)],
        ['إبلاغ',()=>report(m.u,m.n,m.x)]
      ]));
      who.prepend(avatar(m.u,m.n));
      row.append(who);
    }
    if(m.r){const q=el('div','quote');q.append(el('b','',String(m.r.n)),el('span','',String(m.r.x)));row.append(q)}
    const isVoice=typeof m.a==='string'&&m.a.startsWith('data:audio/');
    row.append(isVoice?voiceButton(id,m):el('span','',m.x),el('time','',new Date(m.t).toLocaleTimeString('ar-EG',{hour:'numeric',minute:'2-digit'})));
    swipe(row,m);
    if(m.u===me)row.onclick=()=>actions('رسالتك',[['رد',()=>setReply(m)],['حذف الرسالة',()=>removeMessage(path,id)]]);
    return row;
  });
  list.replaceChildren(...(rows.length?rows:[el('p','empty','لا توجد رسائل بعد')]));
  if(nearEnd||items.at(-1)?.[1].u===me)list.scrollTop=list.scrollHeight;
}
const chatPath=()=>dmWith?'dm/'+pair(dmWith):tab==='room'&&S?'rooms/'+S.code+'/chat':'chat/global';
function subscribe(){
  setReply(null);stopRecord(false);
  if(chatOff){chatOff();chatOff=null}
  if(!started||sheet.hidden||(tab==='friends'&&!dmWith))return;
  list.replaceChildren(el('p','empty','جارٍ التحميل…'));list.scrollTop=0;
  chatOff=lastMessages(chatPath(),renderMessages);
}
let lastSent=0;
const tooSoon=()=>Date.now()-lastSent<2000&&(toast('انتظر ثانيتين بين الرسائل.'),true);
async function post(path,to,data){
  lastSent=Date.now();
  const message={u:me,n:name(),...data,t:F.D.serverTimestamp()},id=F.D.push(R(path)).key;
  const changes={[path+'/'+id]:message};
  changes['chatLast/'+me]=F.D.serverTimestamp();
  await F.D.update(R(''),changes);
  if(to)await note(to,'msg');
}
form.onsubmit=async e=>{
  e.preventDefault();
  if(recorder)return stopRecord(true);
  const x=input.value.trim().slice(0,200);
  if(!x||!started||tooSoon())return;
  const r=reply;input.value='';setReply(null);
  try{await post(chatPath(),dmWith,r?{x,r}:{x})}
  catch(err){input.value=x;fail(err)}
};

/* ---------- التسجيل الصوتي ---------- */
const MAX_SECONDS=30;   // الصوت بيتخزن جوه قاعدة البيانات، فلازم يفضل صغير
let recorder=null,opening=false,micRun=0;
function recordingUI(on){
  input.hidden=mic.hidden=on;recTime.hidden=recCancel.hidden=!on;
}
// نافذة السماح: لو الإذن مرفوض المتصفح مش بيسأل تاني، فبنعرض الخطوات
function micSheet(denied){
  document.querySelector('.micask')?.remove();
  const back=el('div','inst micask'),box=el('div');
  box.style.paddingTop='20px';
  box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','إذن الميكروفون');
  const text=el('p',null,denied
    ?'الميكروفون مقفول للموقع. افتح Chrome، دوس ⋮ ثم Settings ثم Site settings ثم Microphone، واختار bymudex.github.io ودوس Allow. ولو لسه مش شغال، فعّل الميكروفون لتطبيق Chrome من إعدادات الموبايل.'
    :'عشان تبعت رسالة صوتية محتاجين إذن الميكروفون. دوس "سماح" وبعدين Allow.');
  const go=button(denied?'جرّب تاني':'سماح','btn',()=>{back.remove();record(true)});
  box.append(el('h2',null,'اسمح بالميكروفون'),text,go,button('مش دلوقتي','ghost',()=>back.remove()));
  back.append(box);document.body.append(back);go.focus();
}
async function record(asked){
  if(!started||recorder||opening||tooSoon())return;
  if(!navigator.mediaDevices||!window.MediaRecorder)return toast('المتصفح ده مش بيدعم التسجيل.');
  opening=true;const run=micRun;
  if(asked!==true){
    const p=await navigator.permissions?.query({name:'microphone'}).catch(()=>null);
    if(run!==micRun){opening=false;return}
    if(p&&p.state!=='granted'){opening=false;return micSheet(p.state==='denied')}
  }
  let stream;
  try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}
  catch(err){
    opening=false;
    if(err.name==='NotAllowedError')return micSheet(true);
    return toast('مش قادر أشغّل الميكروفون، اتأكد إن مفيش تطبيق تاني بيستخدمه.');
  }
  opening=false;
  const off=()=>stream.getTracks().forEach(t=>t.stop());
  if(run!==micRun)return off();        // الشات اتقفل وهو مستني الإذن
  const path=chatPath(),to=dmWith,chunks=[],start=Date.now();
  const rec=new MediaRecorder(stream,{audioBitsPerSecond:16000});
  const tick=()=>{
    const s=Math.floor((Date.now()-start)/1000);
    recTime.textContent='● جارٍ التسجيل '+clock(Math.min(s,MAX_SECONDS));
    if(s>=MAX_SECONDS)stopRecord(true);
  };
  const timer=setInterval(tick,250);
  rec.ondataavailable=e=>chunks.push(e.data);
  rec.onstop=()=>{
    clearInterval(timer);off();
    if(!rec.sendIt)return;
    const d=Math.max(1,Math.min(MAX_SECONDS,Math.round((Date.now()-start)/1000))),r=reply;
    setReply(null);
    const file=new FileReader();
    file.onload=()=>{
      if(file.result.length>200000)return toast('التسجيل كبير، جرّب تسجيل أقصر.');
      post(path,to,{x:'رسالة صوتية',a:file.result,d,...(r?{r}:{})}).catch(fail);
    };
    file.readAsDataURL(new Blob(chunks,{type:rec.mimeType.split(';')[0]||'audio/webm'}));
  };
  recorder=rec;rec.start();recordingUI(true);tick();
}
function stopRecord(sendIt){
  if(!sendIt)micRun++;
  if(!recorder)return;
  const rec=recorder;recorder=null;rec.sendIt=sendIt;rec.stop();recordingUI(false);
}
addForm.onsubmit=async e=>{
  e.preventDefault();
  const code=addInput.value.replace(/[٠-٩۰-۹]/g,d=>d.charCodeAt(0)&15).trim();
  if(!/^\d{8}$/.test(code))return toast('المعرّف يتكون من 8 أرقام.');
  if(!started)return toast('جارٍ الاتصال، حاول بعد لحظات.');
  try{
    const uid=(await F.D.get(R('fcodes/'+code))).val();
    if(!uid)return toast('لا يوجد لاعب بهذا المعرّف.');
    addInput.value='';await request(uid);
  }catch(err){fail(err)}
};

/* ---------- الرسم ---------- */
function show(next,dm=null){
  start();
  tab=next==='room'&&!S?'global':next;dmWith=dm;
  sheet.hidden=false;
  if(tab==='room')roomUnread=0;
  if(dm&&notes[dm]&&notes[dm].msg)drop(dm,'msg');
  draw();subscribe();
}
function close(){sheet.hidden=true;dmWith=null;subscribe();draw()}
function drawFriends(){
  const asks=Object.entries(notes).filter(([,n])=>n.friend).map(([from,n])=>{
    const row=el('div','friend');row.append(el('b','',n.friend.name+' يريد إضافتك'),button('قبول','yes',()=>accept(from)),button('رفض','ghost',()=>drop(from,'friend')));return row;
  });
  requests.replaceChildren(...(asks.length?[el('h3','','طلبات الصداقة'),...asks]:[]));
  const rows=friends.slice().sort((a,b)=>!!users[b]?.online-!!users[a]?.online).map(uid=>{
    const row=el('div','friend'+(users[uid]?.online?' on':'')),label=el('b','',userName(uid));label.prepend(avatar(uid,userName(uid)));
    if(notes[uid]?.msg)label.append(el('i','','جديد'));
    row.append(label,button('دردشة','yes',()=>show('friends',uid)),
      S?button('دعوة','ghost',()=>note(uid,'invite',{code:S.code}).then(()=>toast('تم إرسال الدعوة')).catch(fail))
       :button('طلب انضمام','ghost',()=>note(uid,'join').then(()=>toast('تم إرسال طلب الانضمام')).catch(fail)),
      ...(users[uid]?.room?[button('دخول غرفته','yes',()=>join(String(users[uid].room)))]:[]),
      button('حذف','ghost del',()=>removeFriend(uid)),
      button('المزيد','ghost',()=>actions(userName(uid),[['حظر',()=>block(uid,userName(uid))],['إبلاغ',()=>report(uid,userName(uid))]])));
    return row;
  });
  friendList.replaceChildren(el('h3','','أصدقائي'),...(rows.length?rows:[el('p','empty','لم تضف أصدقاء بعد. شارك معرّفك معهم.')]));
}
function badge(node,n){node.textContent=n>9?'9+':n||'';node.hidden=!n}
function draw(){
  const values=Object.values(notes),unreadDm=values.filter(n=>n.msg).length;
  badge(chatBadge,roomUnread);badge(friendBadge,values.filter(n=>n.friend).length+unreadDm);
  drawCards();
  if(sheet.hidden)return;
  tabButtons.room.hidden=!S;
  for(const k in tabButtons)tabButtons[k].classList.toggle('on',k===tab);
  const chatting=tab!=='friends'||!!dmWith;
  chatView.hidden=!chatting;friendView.hidden=chatting;
  chatTitle.replaceChildren();chatTitle.hidden=!dmWith;
  if(dmWith)chatTitle.append(button('رجوع','ghost',()=>show('friends')),el('b','',userName(dmWith)));
  if(!chatting)drawFriends();
}

// إضافة صديق بالضغط على اسمه داخل الغرفة
$('players').addEventListener('click',e=>{
  const chip=e.target.closest('.chip');
  if(chip&&chip.dataset.id&&chip.dataset.id!==me)actions(chip.textContent,[...(S&&S.owner?[['طرد من الغرفة',()=>kick(chip.dataset.id)]]:[]),['إضافة صديق',()=>request(chip.dataset.id)],['حظر',()=>block(chip.dataset.id,chip.textContent)],['إبلاغ',()=>report(chip.dataset.id,chip.textContent)]]);
});
// متابعة دردشة الغرفة لإظهار عدد الرسائل الجديدة
setInterval(()=>{
  if(!started){if(navigator.onLine&&!document.hidden&&!(F&&!F.uid))start();return}
  const code=S&&S.joined?S.code:null;
  if(code===roomCode)return;
  if(roomOff){roomOff();roomOff=null}
  roomCode=code;roomSeen=null;roomUnread=0;
  if(code)roomOff=lastMessages('rooms/'+code+'/chat',items=>{
    const last=items.at(-1)?.[0]||'';
    if(roomSeen!==null&&last>roomSeen&&items.at(-1)[1].u!==me&&(sheet.hidden||tab!=='room'))roomUnread++;
    roomSeen=last;draw();
  });
  if(tab==='room'&&!sheet.hidden)show('room');else draw();
},1000);
start();
})();
