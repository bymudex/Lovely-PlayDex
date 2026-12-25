// لما تعدّل ملفات الموقع مش محتاج تغيّر حاجة: النت الأول، والكاش لو مفيش نت
const CACHE='playdex-v17';
const FILES=['./','index.html','social.js','games.js','manifest.webmanifest','favicon-48.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c=>Promise.all(FILES.map(f=>c.add(f).catch(()=>{})))));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('playdex-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window'}).then(l=>l[0]?l[0].focus():self.clients.openWindow('./')));
});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);   // بيانات اللعب متتخزنش
  if(u.origin!==location.origin&&!/^(www|fonts)\.(gstatic|googleapis)\.com$/.test(u.hostname))return;
  // no-cache: نسأل السيرفر كل مرة، عشان التعديلات تظهر على طول
  e.respondWith(fetch(e.request,u.origin===location.origin?{cache:'no-cache'}:undefined).then(res=>{
    if(res.ok||res.type==='opaque'){const copy=res.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(e.request,copy)))}
    return res;
  }).catch(async()=>(await caches.match(e.request,{ignoreSearch:true}))||(e.request.mode==='navigate'?caches.match('index.html'):Response.error())));
});
