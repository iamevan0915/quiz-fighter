/* 知識對決 — sw.js：公開網站版的離線小幫手（第 77 版；build.ps1 會複製到 public\sw.js，要和 index.html 放在同一層）
   網頁：先問網路，4 秒內沒回應或連不上才用存好的那一份 → 有網路時一定是最新版。
   圖片、語音：先用存好的，沒有才去網路拿。整包下載由 site-boot.js 做（孩子或家長按了才開始）；平常看過的圖也會順便留下來。
   同一個網站上的其他網頁（例如打字練習）不歸它管，照舊直接連網路。 */
var HOME = new URL('./', self.location).href, PAGE = 'qf-page', FILES = 'qf-files';

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(fetch(HOME, { cache: 'no-cache' }).then(function (r) {
    return r.ok && !r.redirected ? caches.open(PAGE).then(function (c) { return c.put(HOME, r); }) : null;
  }).catch(function () { /* 下次開網頁時會再存 */ }));
});
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET' || r.url.indexOf(HOME) !== 0) return;
  var cut = r.url.slice(HOME.length).split('#')[0].split('?'), path = cut[0];
  if (r.mode === 'navigate' && (path === '' || path === 'index.html')) { e.respondWith(page(e)); return; }
  // 後面帶 ?h=… 的是「整包下載」自己在抓新檔，不可以拿舊的給它
  if (!cut[1] && /^(art\/[\w-]+\.webp|audio\/[\w-]+\.(js|mp3))$/.test(path)) e.respondWith(file(r, HOME + path));
});

function page(e) {
  var save = null;
  var net = fetch(e.request).then(function (r) {
    if (r.ok && !r.redirected) { var copy = r.clone(); save = caches.open(PAGE).then(function (c) { return c.put(HOME, copy); }); }
    return r;
  });
  e.waitUntil(net.then(function () { return save; }).catch(function () { /* 沒有網路 */ }));
  return caches.open(PAGE).then(function (c) { return c.match(HOME); }).then(function (old) {
    if (!old) return net;
    return new Promise(function (ok) {
      var t = setTimeout(function () { ok(old); }, 4000);
      net.then(function (r) { clearTimeout(t); ok(r.status >= 500 ? old : r); }, function () { clearTimeout(t); ok(old); });
    });
  });
}

function file(r, key) {
  return caches.open(FILES).then(function (c) {
    return c.match(key).then(function (hit) {
      return hit || fetch(r).then(function (res) {
        if (res.ok && res.type === 'basic' && /\.webp$/.test(key)) c.put(key, res.clone()).catch(function () { /* 空間不夠就不留 */ });
        return res;
      });
    });
  });
}
