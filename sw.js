// Crew Room: network-first shell and app-private branding cache.
const scope = new URL(self.registration.scope);
const identity='/Crew-Room/';
const brandCache = 'skyops-brand-'+scope.pathname;
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
async function ownManifest(cache,canonical){
  const cached=await cache.match(canonical);
  if(cached){
    try {
      const m=await cached.json();
      // Keep unique Crew Room identity and branding; cover the same-origin suite without expanding service-worker scope.
      if(m && Array.isArray(m.icons) && m.icons.length){
        const own={...m,id:identity,start_url:identity,scope:'/'};
        return new Response(JSON.stringify(own),{headers:{'Content-Type':'application/manifest+json','Cache-Control':'no-cache'}});
      }
    }catch(_){}
  }
  return fetch(canonical,{cache:'no-store'});
}
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const file = url.pathname.slice(scope.pathname.length);
  if (['manifest.webmanifest','brand-192.png','brand-512.png'].includes(file)) {
    event.respondWith((async()=>{const cache=await caches.open(brandCache);const canonical=new URL(file,scope).href;
      if(file==='manifest.webmanifest')return ownManifest(cache,canonical);
      const cached=await cache.match(event.request);
      if(cached)return cached;
      if(!url.search){const alias=await cache.match(canonical);if(alias)return alias;}
      return fetch(canonical,{cache:'no-store'});
    })());
  } else if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request,{cache:'no-store'}).catch(()=>new Response('<!doctype html><meta name="viewport" content="width=device-width"><body style="background:#141210;color:#d4af65;font:18px system-ui;padding:30px">Offline · Please connect to the internet and reopen E-Crew.</body>',{headers:{'Content-Type':'text/html'}})));
  }
});
