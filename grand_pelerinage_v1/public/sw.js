const CACHE_NAME = "__BUILD_CACHE_NAME__";
const PRECACHE_ASSETS = [
  "/",
  "/manifest.webmanifest",
  "/favicon.svg",
  "/favicon.ico",
  "/icon-192.png",
  "/icon-512.png",
  /*__PRECACHE_BUILD_ASSETS__*/
].filter(Boolean);

const BYPASS_HOSTS = [
  "firestore.googleapis.com",
  "identitytoolkit.googleapis.com",
  "securetoken.googleapis.com",
  "firebaseinstallations.googleapis.com",
  "fcm.googleapis.com",
  "fcmregistrations.googleapis.com",
  "accounts.google.com",
  "apis.google.com",
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "api.brevo.com",
  "chrome-extension"
];

// 1. Installation : Pré-mise en cache résiliente des ressources critiques + bundles Vite injectés
self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => Promise.allSettled(PRECACHE_ASSETS.map((asset) => cache.add(asset).catch(() => {}))))
      .catch(() => {})
  );
});

// Permet à la bannière applicative de déclencher la bascule proprement
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// 2. Activation : Nettoyage des anciennes versions de cache
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
          return undefined;
        })
      )
    ).then(() => self.clients.claim())
  );
});

// 3. Stratégie de récupération (Fetch) :
// - Réseau strict (jamais caché) pour /api/*, /admin, /sw.js et les APIs Firebase/Auth
// - Network-First avec fallback /index.html pour les navigations
// - Cache-First avec fallback propre 503 pour les assets hashés immuables
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  // Ne JAMAIS intercepter les requêtes cross-origin (Firebase, Google Auth, Google Fonts, extensions)
  if (url.origin !== self.location.origin) {
    return;
  }

  if (
    BYPASS_HOSTS.some((h) => url.hostname.includes(h)) ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/admin") ||
    url.pathname.startsWith("/__/") ||
    url.pathname === "/sw.js" ||
    url.pathname === "/manifest.webmanifest"
  ) {
    return;
  }

  // Navigation HTML principale : Network-First avec repli sur / (compatible cleanUrls Vercel)
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("/", clone));
          }
          return response;
        })
        .catch(() =>
          caches.match("/").then(
            (cached) => cached || new Response("Hors-ligne", { status: 503, statusText: "Offline" })
          )
        )
    );
    return;
  }

  // Assets statiques hashés et polices : Cache-First avec remplissage dynamique et fallback sûr
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request)
        .then((networkResponse) => {
          if (!networkResponse || networkResponse.status !== 200 || networkResponse.type === "opaque") {
            return networkResponse;
          }
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          return networkResponse;
        })
        .catch(() => {
          if (event.request.destination === "image") {
            return caches.match("/favicon.svg").then(
              (fallbackImg) => fallbackImg || new Response("", { status: 503, statusText: "Offline" })
            );
          }
          return new Response("Ressource indisponible hors-ligne", { status: 503, statusText: "Offline" });
        });
    })
  );
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "Le Grand Pèlerinage",
    body: "Une étape ou un verset vous attend aujourd'hui.",
    url: "/?notif=accueil",
    tag: "grand-pelerinage-notif"
  };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = { ...payload, ...(parsed.notification || {}), ...(parsed.data || {}), ...parsed };
    }
  } catch {
    if (event.data) {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title || "Le Grand Pèlerinage", {
      body: payload.body,
      icon: "/icon-192.png",
      badge: "/favicon.svg",
      tag: payload.tag || "grand-pelerinage-notif",
      data: { url: payload.url || "/?notif=accueil" }
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.focus();
          if ("navigate" in client) {
            return client.navigate(targetUrl).catch(() => client);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
