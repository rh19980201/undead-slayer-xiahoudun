// Offline-ready Service Worker for 《幽冥三国》V4.0
// Network-first for HTML navigations (prevents stale hashed bundle refs after deploy),
// cache-first for static immutable art & hashed assets.
const CACHE = "youming-sanguo-v4.3";
const PRECACHE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./assets/city-bg.webp",
  "./assets/map-bg-wide.webp",
  "./assets/arena-stone.webp",
  "./assets/hero-portrait.webp",
  "./assets/boss-zhangjiao.webp",
  "./assets/boss-lubu.webp",
  "./assets/boss-huaxiong.webp",
  "./assets/chibi/icons/sweep.webp",
  "./assets/chibi/icons/thrust.webp",
  "./assets/chibi/icons/whirl.webp",
  "./assets/chibi/icons/rage.webp",
  "./assets/chibi/icons/heal.webp",
  "./assets/chibi/icons/ult.webp",
  "./assets/chibi/icons/swordwave.webp",
  "./assets/chibi/icons/shield.webp",
  "./assets/chibi/icons/dodge.webp",
  "./assets/chibi/icons/thunder.webp",
  "./assets/chibi/icons/p_atk.webp",
  "./assets/chibi/icons/p_blood.webp",
  "./assets/chibi/icons/p_crit.webp",
  "./assets/chibi/icons/p_def.webp",
  "./assets/chibi/icons/p_xp.webp",
  "./assets/chibi/weapons/sword.webp",
  "./assets/chibi/weapons/spear.webp",
  "./assets/chibi/weapons/blade.webp",
  "./assets/chibi/weapons/bow.webp",
  "./assets/chibi/weapons/fan.webp",
  "./assets/chibi/weapons/staff.webp",
];

self.addEventListener("install", (ev) => {
  ev.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(PRECACHE).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isHtml = req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith(".html");
  if (isHtml) {
    ev.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("./index.html", copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match("./index.html"))
    );
    return;
  }

  ev.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match("./index.html"));
    })
  );
});
