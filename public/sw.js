const CACHE = "flame-1";
const OFFLINE = "/offline.html";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, "/ikony/192.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((nazwy) => Promise.all(nazwy.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

// Stron z danymi osobowymi nie zapisujemy na dysku, w pamięci podręcznej są tylko pliki statyczne.
self.addEventListener("fetch", (e) => {
  const { request } = e;
  const adres = new URL(request.url);
  if (request.method !== "GET" || adres.origin !== location.origin) return;
  if (request.mode === "navigate") {
    e.respondWith(fetch(request).catch(() => caches.match(OFFLINE)));
  } else if (adres.pathname.startsWith("/_next/static/") || adres.pathname.startsWith("/ikony/")) {
    e.respondWith(
      caches.match(request).then(
        (zapisana) =>
          zapisana ??
          fetch(request).then((odp) => {
            if (odp.ok) {
              const kopia = odp.clone();
              e.waitUntil(caches.open(CACHE).then((c) => c.put(request, kopia)));
            }
            return odp;
          }),
      ),
    );
  }
});
