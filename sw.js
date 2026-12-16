// Only keep this tour's public shell and the encrypted chunks requested after unlock.
const prefix='home-tour-shell-',cacheName=prefix+'4dc00b9d8c1b';
const base=new URL('./',self.location.href);
const url=p=>new URL(p,base).href;
const shell=['./','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','gate.js','install.js','room.js?v=4dc00b9d8c1b'];
const allowed=new Set(shell.map(url));
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const db=await caches.open(cacheName);
  await db.addAll(shell.map(s=>new Request(url(s),{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const target=new URL(req.url);
  if(target.origin!==base.origin || !target.href.startsWith(base.href))return;
  const rel=target.href.slice(base.href.length);
  const chunk=/^view-[0-9a-f]{14}\.bin$/.test(rel);
  const path=rel==='index.html'?base.href:target.href;
  if(!allowed.has(path)&&!chunk)return;
  event.respondWith((async()=>{
    const db=await caches.open(cacheName);
    const cached=await db.match(path);
    if(cached&&chunk)return cached;
    try{
      const response=await fetch(req);
      if(response.ok&&response.type==='basic'&&!response.redirected){
        try{await db.put(path,response.clone())}catch{}
      }
      return response;
    }catch(e){
      if(cached)return cached;
      throw e;
    }
  })());
});
