// Service worker: rete-prima, con la cache come riserva quando si è offline.
// Così durante lo sviluppo si vede sempre l'ultima versione, ma l'app
// continua ad aprirsi anche senza connessione.
// v3 (dic 2026): prima cachava TUTTO, anche le risposte del database (Supabase) e del login → da offline
// poteva restituire dati vecchi o di un altro utente. Ora solo i file dell'app (stessa origine) e la libreria
// da CDN, solo risposte OK, e una sola copia per file (le versioni ?v= vecchie vengono tolte).
const CACHE = "allenamento-cache-3";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  // elimina le cache vecchie (così non restano in giro build datate) e prendi il controllo subito
  try { const keys = await caches.keys(); await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))); } catch (_) { }
  await self.clients.claim();
})()));

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  const stessaOrigine = url.origin === self.location.origin;
  const cdn = url.hostname === "cdn.jsdelivr.net";
  if (!stessaOrigine && !cdn) return;                          // database, login, API esterne: MAI in cache
  if (stessaOrigine && url.searchParams.has("nc")) return;     // controllo versione (config.js?nc=…): sempre dalla rete
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && (res.type === "basic" || res.type === "cors")) {
          const copia = res.clone();
          caches.open(CACHE).then(async (c) => {
            // una sola copia per file: tolgo le versioni precedenti (stesso percorso, ?v= diverso)
            try { const vecchie = await c.keys(); await Promise.all(vecchie.filter(k => { try { const u = new URL(k.url); return u.origin === url.origin && u.pathname === url.pathname && k.url !== req.url; } catch (_) { return false; } }).map(k => c.delete(k))); } catch (_) { }
            await c.put(req, copia);
          }).catch(() => { });
        }
        return res;
      })
      .catch(() => caches.match(req).then(r => r || caches.match(req, { ignoreSearch: true })))
  );
});

// ---- Notifiche push (promemoria diario) ----
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : "" }; }
  const title = d.title || "Metis Performance";
  const opts = {
    body: d.body || "Hai un promemoria.",
    icon: d.icon || "icon-192.png",
    badge: d.badge || "icon-192.png",
    tag: d.tag || "metis",
    renotify: true,
    data: { url: d.url || "./" }
  };
  e.waitUntil(self.registration.showNotification(title, opts));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) { if ("focus" in c) return c.focus(); }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});
