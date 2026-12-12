const CACHE_NAME = "zahra-team-app-v3";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./assets/css/fonts.css",
  "./assets/css/app.css",
  "./assets/js/api.js",
  "./assets/js/app.js",
  "./assets/icons/app-icon.svg",
  "./assets/fonts/vazirmatn/Vazirmatn-Light.ttf",
  "./assets/fonts/vazirmatn/Vazirmatn-Regular.ttf",
  "./assets/fonts/vazirmatn/Vazirmatn-Medium.ttf",
  "./assets/fonts/vazirmatn/Vazirmatn-SemiBold.ttf",
  "./assets/fonts/vazirmatn/Vazirmatn-Bold.ttf",
  "./assets/fonts/vazirmatn/Vazirmatn-ExtraBold.ttf",
  "./assets/fonts/vazirmatn/Vazirmatn-Black.ttf",
  "./assets/fonts/ravi/Ravi-Regular.woff2",
  "./assets/fonts/ravi/Ravi-Bold.woff2",
  "./assets/fonts/ravi/Ravi-ExtraBlack.woff2",
  "./assets/fonts/ravi/RaviFaNum-Regular.woff2",
  "./assets/fonts/ravi/RaviFaNum-Bold.woff2",
  "./assets/fonts/ravi/RaviFaNum-ExtraBlack.woff2"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.pathname.startsWith("/api/")) {
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
