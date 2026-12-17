// On the first visit the worker cannot see requests made before it took
// control. Prime the cache with those resources from the browser HTTP cache.
if ('serviceWorker' in navigator && isSecureContext) {
  addEventListener('load', async () => {
    try {
      const first = !navigator.serviceWorker.controller;
      await navigator.serviceWorker.register('/sw.js');
      if (first) {
        const ready = await navigator.serviceWorker.ready;
        ready.active.postMessage({seen:performance.getEntriesByType('resource').map(e=>e.name)});
      }
    } catch { /* Private browsing and restrictive storage settings are fine. */ }
  },{once:true});
}
