/* Cache same-origin public readings only. Never store classroom parameters,
   redirects, partial responses, failed requests or third-party resources. */
const CACHE = 'andrianarivelo-readings-v1';
const page = /^\/(?:fr\/)?(?:index\.html|guide\.html|read\/(?:index\.html)?)?$|^\/blog\/(?:[a-z]+\.html)?$|^\/accessibility\/$/;
const asset = /^\/(?:assets|blog|js|css|reading)\/[^?]*\.(?:png|webp|avif|jpe?g|svg|ico|css|js|woff2|json)$|^\/(?:manifest\.webmanifest|apple-touch-icon\.png|favicon\.ico|andrianarivelo\.bib)$/;
function key(value) {
  const url = new URL(value,self.location.origin);
  if (url.origin !== self.location.origin) return;
  if (page.test(url.pathname)) return url.origin + url.pathname;
  if (asset.test(url.pathname)) {
    const rev = url.searchParams.get('v');
    return url.origin + url.pathname + (rev && /^[\w.-]{1,48}$/.test(rev) ? '?v='+rev : '');
  }
}
async function store(cache, id, response) {
  if (response.status===200 && response.type==='basic' && !response.redirected &&
      !/no-store|private/.test(response.headers.get('cache-control')||'')) {
    await cache.put(id,response);
  }
}
self.addEventListener('activate', e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message', e=>{
  if (!e.source?.url || !Array.isArray(e.data?.seen)) return;
  e.waitUntil((async()=>{
    const cache = await caches.open(CACHE);
    const ids = new Set([e.source.url,...e.data.seen].map(key).filter(Boolean));
    await Promise.allSettled([...ids].map(async id=>{
      if (!await cache.match(id)) {
        const response = await fetch(id,{cache:'force-cache',credentials:'omit'});
        await store(cache,id,response);
      }
    }));
  })());
});
self.addEventListener('fetch', e=>{
  const request = e.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const id = key(request.url);
  if (!id) return;
  const cache = caches.open(CACHE);
  const hit = cache.then(c=>c.match(id)).catch(()=>undefined);
  // Serve visited content immediately. Refresh the saved version for the next
  // visit. A failed refresh leaves the previous complete response intact.
  const network = fetch(request);
  e.waitUntil(network.then(response=> {
    const copy = response.clone();
    return cache.then(c=>store(c,id,copy));
  }).catch(()=>{}));
  e.respondWith(hit.then(found=>found || network).catch(async()=>{
    if (request.mode !== 'navigate') return Response.error();
    const saved = await caches.open(CACHE);
    const fallback = await saved.match('/') || await saved.match('/fr/');
    return fallback || new Response('Offline. Reopen a page you have visited.',{
      status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  }));
});
