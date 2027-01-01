/* অফলাইনে অ্যাপের পাতা খুলতে: শুধু স্ট্যাটিক ফাইল ক্যাশ হয়। API-র উত্তর (লেখা/ব্যক্তিগত তথ্য) কখনো এখানে রাখা হয় না। */
const CACHE = "shell-v1";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add("/")).catch(() => undefined));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/collab") || url.pathname.startsWith("/uploads/")) return;

  // হ্যাশযুক্ত অ্যাসেট ও অভিধান: ক্যাশ-ফার্স্ট
  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/dict/")) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })),
    );
    return;
  }
  // পেজ নেভিগেশন: নেটওয়ার্ক-ফার্স্ট, অফলাইনে ক্যাশ করা "/" (SPA)
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put("/", copy)); }
        return res;
      }).catch(() => caches.match("/")),
    );
  }
});
