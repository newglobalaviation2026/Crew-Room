// Network-first application shell. Branding assets are generated locally by the portal.
const scope = new URL(self.registration.scope);
const brandCache = 'skyops-brand-'+scope.pathname;
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const file = url.pathname.slice(scope.pathname.length);
  if (['manifest.webmanifest','brand-192.png','brand-512.png'].includes(file)) {
    event.respondWith((async()=>{const cache=await caches.open(brandCache);return await cache.match(event.request,{ignoreSearch:true}) || fetch(event.request);})());
  } else if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request,{cache:'no-store'}).catch(()=>new Response('<!doctype html><meta name="viewport" content="width=device-width"><body style="background:#141210;color:#d4af65;font:18px system-ui;padding:30px">Offline · Please connect to the internet and reopen E-Crew.</body>',{headers:{'Content-Type':'text/html'}})));
  }
});
