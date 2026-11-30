/**
 * sw.js — Service Worker Mode Offline Zona 3T untuk GravLab Edu
 * Kompatibel untuk mode pengembangan (js/*.js) maupun produksi dist/ (js/app.bundle.min.js)
 */

const CACHE_NAME = "gravlab-edu-offline-v1";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./assets/style.css",
  "./assets/vendor/three.min.js",
  "./assets/vendor/OrbitControls.js",
  "./assets/physics_3d_data.json",
  "./assets/GRAV-LAB EDU.jpg",
  "./assets/bg_space.jpg",
  "./assets/handbook_gravlab_edu.pdf",
  "./assets/game/bimasakti.jpg",
  "./assets/game/Gugus Bintang 1.jpg",
  "./assets/game/Gugus Bintang 2.jpg",
  "./assets/game/karakter game.jpg",
  "./assets/game/Objek Angkasa.jpg",
  "./assets/game/Tata Surya.jpg",
  "./assets/game/Wahana Antariksa.jpg",
  // Mode dev & produksi (yang tidak ada akan diabaikan otomatis tanpa menggagalkan install)
  "./js/app.bundle.min.js",
  "./js/security_guard.js",
  "./js/firebase_sync.js",
  "./js/data_logger_csv.js",
  "./js/lab3d_engine.js",
  "./js/poe_controller.js",
  "./js/space_game_nat.js",
  "./js/grav_ai_tutor.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map((url) =>
          fetch(encodeURI(url), { cache: "no-cache" })
            .then((res) => {
              if (res && res.ok) return cache.put(encodeURI(url), res);
            })
            .catch(() => null)
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Jangan pernah cache API database, autentikasi, atau AI proxy
  if (
    url.hostname.includes("firestore.googleapis.com") ||
    url.hostname.includes("identitytoolkit.googleapis.com") ||
    url.hostname.includes("securetoken.googleapis.com") ||
    url.hostname.includes("firebaseio.com") ||
    url.hostname.includes("workers.dev")
  ) {
    return;
  }

  // Cache-first untuk aset lokal, Firebase SDK (gstatic), dan Google Fonts
  const isSameOrigin = url.origin === self.location.origin;
  const isCacheableExternal =
    url.hostname === "www.gstatic.com" ||
    url.hostname === "fonts.googleapis.com" ||
    url.hostname === "fonts.gstatic.com";

  if (!isSameOrigin && !isCacheableExternal) return;

  // Untuk dokumen HTML (navigasi halaman): Network-first dengan fallback cache
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", clone));
          }
          return networkRes;
        })
        .catch(() => caches.match("./index.html").then((r) => r || caches.match("./")))
    );
    return;
  }

  // Untuk aset statis & SDK: Cache-first, lalu perbarui di latar belakang
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetchPromise = fetch(req)
        .then((networkRes) => {
          if (networkRes && (networkRes.ok || networkRes.type === "opaque")) {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          }
          return networkRes;
        })
        .catch(() => cached);

      return cached || fetchPromise;
    })
  );
});