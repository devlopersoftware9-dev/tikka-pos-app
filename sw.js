// App shell cache so the app opens without internet. Data offline is handled by Firestore's own cache.
const CACHE='tikka-pos-v18';
const SHELL=['./','index.html','css/style.css?v=10','js/app.js?v=15','js/firebase-config.js?v=11','js/photos.js?v=1','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  const same=u.origin===location.origin;
  const cdn=/gstatic\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|images\.unsplash\.com/.test(u.host);
  if(!same&&!cdn)return; // Firestore, Apps Script etc. go straight to network
  if(same&&(r.mode==='navigate')){ // network first for the page, cache when offline
    e.respondWith(fetch(r.url,{cache:'no-store'}).then(res=>{const c=res.clone();caches.open(CACHE).then(x=>x.put('index.html',c));return res}).catch(()=>caches.match('index.html')));return;
  }
  e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{if(res.ok||res.type==='opaque'){const c=res.clone();caches.open(CACHE).then(x=>x.put(r,c))}return res})));
});
