/* =========================================================
   Akte Null – Service Worker (Offline-Cache für PWA)
   ========================================================= */

const CACHE_NAME = "akte-null-v6";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.json",
  "./data/case01.js",
  "./assets/scenes/buero.jpg",
  "./assets/scenes/tatort_lobby.jpg",
  "./assets/scenes/zugangsschleuse_ug.jpg",
  "./assets/scenes/tatort_server.jpg",
  "./assets/scenes/leitstelle.jpg",
  "./assets/scenes/usv_technikraum.jpg",
  "./assets/scenes/labor_rack.jpg",
  "./assets/scenes/labor_mikroskopie.jpg",
  "./assets/scenes/labor_rfid.jpg",
  "./assets/scenes/labor_ballistik.jpg",
  "./assets/scenes/labor_toxikologie.jpg",
  "./assets/scenes/labor_dna.jpg",
  "./assets/scenes/labor_audio.jpg",
  "./assets/scenes/verhoerraum.jpg",
  "./assets/scenes/akte_detail.jpg",
  "./assets/scenes/pc_terminal.jpg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(CORE_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const isHtmlRequest =
    event.request.mode === "navigate" ||
    (event.request.headers.get("accept") || "").includes("text/html");

  if (isHtmlRequest) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
          }
          return response;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;

      return fetch(event.request)
        .then((response) => {
          if (
            !response ||
            response.status !== 200 ||
            response.type !== "basic"
          ) {
            return response;
          }
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, copy);
          });
          return response;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});
