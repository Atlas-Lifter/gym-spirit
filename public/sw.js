// GYM SPIRIT 서비스 워커: 홈 화면 앱 설치와 오프라인 대비
// 항상 인터넷에서 최신 화면을 먼저 받고(배포가 바로 반영되도록), 인터넷이 끊겼을 때만 저장해 둔 화면을 보여준다.
// Supabase 같은 다른 주소 요청과 GET 이 아닌 요청은 건드리지 않는다.
const CACHE = 'gymspirit-v5';
const SHELL = ['/', '/index.html', '/app.js', '/index.css', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/favicon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const save = (res) => {
    if (res && res.ok && (res.type === 'basic' || res.type === 'default')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}); }
    return res;
  };
  // 이름에 해시가 붙은 코드 조각(/assets/…)은 내용이 절대 안 바뀌므로 저장본을 바로 쓴다
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(save)));
    return;
  }
  // 그림·3D 모형·데이터는 저장본을 바로 보여 주고, 뒤에서 새것으로 바꿔 둔다 (다음에 열 때 반영)
  if (/\.(webp|png|jpe?g|gif|svg|glb|mp3|mp4|woff2?)$/i.test(url.pathname) && url.pathname !== '/manifest.webmanifest') {
    e.respondWith(caches.match(req).then(hit => {
      const net = fetch(req).then(save).catch(() => hit || Response.error());
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net;
    }));
    return;
  }
  // 화면 뼈대(index.html·app.js·index.css)는 배포가 바로 반영되도록 인터넷 먼저
  e.respondWith(
    fetch(req)
      .then(save)
      .catch(async () => (await caches.match(req)) || (req.mode === 'navigate' ? caches.match('/index.html') : undefined) || Response.error())
  );
});
