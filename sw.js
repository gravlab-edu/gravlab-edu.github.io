/**
 * sw.js — Service Worker PWA GravLab Edu (Mode Offline Zona 3T + v4.5)
 * Posisi File: Grav-edu-lab/sw.js
 */

const CACHE_NAME = "gravlab-edu-offline-v3";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./assets/style.css",
  "./assets/vendor/three.min.js",
  "./assets/vendor/OrbitControls.js",
  "./assets/GRAV-LAB EDU.jpg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/bg_space.jpg",
  "./assets/physics_3d_data.json",
  "./assets/handbook_gravlab_edu.pdf",
  "./js/app.bundle.min.js",
  "./js/security_guard.js",
  "./js/firebase_sync.js",
  "./js/data_logger_csv.js",
  "./js/lab3d_engine.js",
  "./js/poe_controller.js",
  "./js/space_game_nat.js",
  "./js/grav_ai_tutor.js",
  "./js/live_graph.js"
];

const BYPASS_HOSTS = [
  "firestore.googleapis.com",
  "identitytoolkit.googleapis.com",
  "securetoken.googleapis.com",
  "firebaseio.com",
  "workers.dev"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map((url) =>
          fetch(new Request(url, { cache: "reload" }))
            .then((res) => (res && res.ok ? cache.put(url, res) : null))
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
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  let url;
  try {
    url = new URL(req.url);
  } catch (_) {
    return;
  }

  // Abaikan protokol non-web (chrome-extension://, data:, blob:, dll.) agar tidak memicu error Cache.put
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return;
  }

  // Jangan cegat permintaan API cloud (Firestore, Auth, Cloudflare Worker AI)
  if (BYPASS_HOSTS.some((host) => url.hostname.includes(host))) {
    return;
  }

  // File kode & halaman di origin sendiri: Network-First, fallback ke cache saat offline
  const isSameOrigin = url.origin === self.location.origin;
  const isCodeOrDoc =
    req.mode === "navigate" ||
    /\.(html|js|css|json)$/i.test(url.pathname) ||
    url.pathname === "/" ||
    url.pathname.endsWith("/");

  if (isSameOrigin && isCodeOrDoc) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy).catch(() => {}));
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((cached) => cached || caches.match("./index.html"))
        )
    );
    return;
  }

  // Aset statis lain (gambar, PDF, ikon, Three.js lokal): Cache-First
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          if (res && res.status === 200 && (res.type === "basic" || res.type === "cors")) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy).catch(() => {}));
          }
          return res;
        })
        .catch(() => cached);
    })
  );
});