/* 청음연습 PWA — 오프라인 서비스 워커 (v11)
   HTML(문서 이동)·매니페스트(*.webmanifest)는 network-first + 캐시 fallback,
   아이콘 등 정적 자산은 cache-first. 요청 URL(쿼리 포함)을 정확히 매칭한다. */
var CACHE_NAME = 'ear-training-v11';
var ASSETS = [
  './',
  './index.html',
  './manifest-v2.webmanifest?v=2',
  './et-icon.svg?v=1',
  './et-icon-192.png?v=1',
  './et-icon-512.png?v=1',
  './et-apple-touch-icon.png?v=1'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k.indexOf('ear-training-') === 0 && k !== CACHE_NAME;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  var isDocument = req.mode === 'navigate' || req.destination === 'document';
  var isManifest = url.pathname.slice(-12) === '.webmanifest';

  if (isDocument) {
    /* HTML: network-first — 항상 네트워크에서 최신본을 받아 캐시 갱신, 오프라인일 때만 캐시 fallback */
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            return cache.put('./index.html', copy);
          }).catch(function () {});
        }
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (hit) {
          return hit || caches.match('./');
        });
      })
    );
    return;
  }

  if (isManifest) {
    /* 매니페스트: network-first — 요청 URL(쿼리 포함) 그대로 캐시 키로 사용 (쿼리 무시 옵션 미사용) */
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            return cache.put(req, copy);
          }).catch(function () {});
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match('./manifest-v2.webmanifest?v=2');
        });
      })
    );
    return;
  }

  /* 아이콘 등 정적 자산: cache-first (정확한 URL 매칭 — 쿼리 무시 옵션 미사용) */
  event.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            return cache.put(req, copy);
          }).catch(function () {});
        }
        return res;
      }).catch(function () {
        return caches.match('./index.html');
      });
    })
  );
});
