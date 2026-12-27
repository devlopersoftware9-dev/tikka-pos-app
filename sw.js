// App shell cache so the app opens without internet. Data offline is handled by Firestore's own cache.
const CACHE='tikka-pos-v19';
const SHELL=['./','index.html','css/style.css?v=10','js/app.js?v=16','js/firebase-config.js?v=11','js/photos.js?v=1','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||(r.cache==='no-store'&&r.mode!=='navigate'))return; // no-store = the app's version check
  const u=new URL(r.url);
  const same=u.origin===location.origin;
  const cdn=/gstatic\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|images\.unsplash\.com/.test(u.host);
  if(!same&&!cdn)return; // Firestore, Apps Script etc. go straight to network
  if(same&&(r.mode==='navigate')){ // network first for the page. Offline: the page saved at install, so page, CSS and JS are always the same version
    e.respondWith(fetch(r.url,{cache:'no-store'}).then(res=>res.ok?res:caches.match('index.html').then(h=>h||res)).catch(()=>caches.match('index.html')));return;
  }
  e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{if(res.ok||res.type==='opaque'){const c=res.clone();caches.open(CACHE).then(x=>x.put(r,c))}return res})));
});
