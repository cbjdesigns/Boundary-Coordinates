// Keeps a copy of the program on the phone so it opens with no signal.
const C='bpf-v1';
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['/','/icon-192.png','/manifest.webmanifest'])));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.pathname.startsWith('/.netlify/'))return;
 if(u.origin===location.origin){e.respondWith(fetch(e.request).then(r=>{const k=r.clone();caches.open(C).then(c=>c.put(e.request,k));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('/'))));return}
 if(/cdnjs\.cloudflare\.com|arcgisonline\.com/.test(u.host))e.respondWith(caches.open(C).then(c=>c.match(e.request).then(hit=>{const f=fetch(e.request).then(r=>{if(r.ok||r.type==='opaque')c.put(e.request,r.clone());return r});return hit||f})));
});
