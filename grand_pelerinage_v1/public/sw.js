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

// 1. Installation : Pré-mise en cache résiliente sans skipWaiting() brutal (évite ChunkLoadError sur onglets ouverts)
self.addEventListener("install", (event) => {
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
    url.pathname.startsWith("/auth/") ||
    url.pathname.startsWith("/__/") ||
    /AdminPortal/i.test(url.pathname) ||
    url.pathname === "/sw.js" ||
    url.pathname === "/manifest.webmanifest"
  ) {
    return;
  }

  // Ne jamais cacher les ressources demandées depuis le portail /admin
  if (event.request.referrer) {
    try {
      const refUrl = new URL(event.request.referrer);
      if (refUrl.pathname.startsWith("/admin")) return;
    } catch {}
  }

  // Navigation HTML principale : Network-First avec repli sur / (compatible cleanUrls Vercel)
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const cc = String(response?.headers?.get("cache-control") || "").toLowerCase();
          const ct = String(response?.headers?.get("content-type") || "").toLowerCase();
          if (response && response.status === 200 && ct.includes("text/html") && !cc.includes("no-store") && !cc.includes("private")) {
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

  // Assets statiques hashés et polices : Cache-First avec protection anti-empoisonnement SPA HTML
  const expectsStaticAsset = /\.(js|mjs|css|json|svg|png|jpg|jpeg|webp|ico|woff2?)(\?|$)/i.test(url.pathname);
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
          const cc = String(networkResponse.headers.get("cache-control") || "").toLowerCase();
          const ct = String(networkResponse.headers.get("content-type") || "").toLowerCase();
          if (cc.includes("no-store") || cc.includes("private")) {
            return networkResponse;
          }
          if (expectsStaticAsset && ct.includes("text/html")) {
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
  const rawUrl = (event.notification.data && event.notification.data.url) || "/";
  let targetUrl = "/";
  try {
    const parsed = new URL(rawUrl, self.location.origin);
    if (parsed.origin === self.location.origin) {
      targetUrl = parsed.pathname + parsed.search + parsed.hash;
    }
  } catch {}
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
