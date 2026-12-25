/* =========================================================================
 * Service Worker KoncoTani (PWA Offline-Ready untuk GitHub Pages)
 * -------------------------------------------------------------------------
 * Menangani cache aset inti, file logo/audio opsional (termasuk Range/206
 * untuk Chrome Android & Safari iOS), serta menjaga API cuaca tetap live.
 * ========================================================================= */
const CACHE_NAME = "koncotani-static-v2";
const RUNTIME_CACHE = "koncotani-runtime-v1";

// Aset inti aplikasi (path relatif agar aman untuk subpath GitHub Pages)
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json"
];

// Aset logo & audio opsional (tidak menggagalkan instalasi SW bila belum diunggah)
const OPTIONAL_ASSETS = [
  "./logo.png",
  "./icon-192.png",
  "./icon-512.png",
  "./backsound.mp3"
];

// Ekstensi file audio yang butuh penanganan Byte-Range (status 206) saat offline
const AUDIO_EXTENSIONS = /\.(mp3|m4a|ogg|wav)$/i;

// Ekstensi file gambar opsional
const IMAGE_EXTENSIONS = /\.(png|jpg|jpeg|webp|svg|ico)$/i;

// Host CDN eksternal yang diizinkan disimpan sementara untuk tampilan offline
const ALLOWED_CDN_HOSTS = new Set([
  "cdn.tailwindcss.com",
  "fonts.googleapis.com",
  "fonts.gstatic.com"
]);

/**
 * Mengunduh dan menyimpan satu aset ke cache dengan aman tanpa melempar error
 * ketika aset belum diunggah atau server mengembalikan halaman HTML 404.
 */
async function cacheAssetSafely(cache, asset) {
  try {
    const response = await fetch(asset, { cache: "no-cache" });
    if (!response || response.status !== 200) return;

    const contentType = (response.headers.get("Content-Type") || "").toLowerCase();
    // Hindari menyimpan halaman fallback HTML sebagai file audio atau gambar
    if (AUDIO_EXTENSIONS.test(asset) && contentType.includes("text/html")) return;
    if (IMAGE_EXTENSIONS.test(asset) && contentType.includes("text/html")) return;

    await cache.put(asset, response);
  } catch {
    // Abaikan kegagalan aset opsional / jaringan agar instalasi SW tetap sukses
  }
}

// Tahap Install: simpan aset inti & aset opsional lalu aktifkan SW baru
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE_NAME);
        await Promise.allSettled(
          CORE_ASSETS.map((asset) => cacheAssetSafely(cache, asset))
        );
        await Promise.allSettled(
          OPTIONAL_ASSETS.map((asset) => cacheAssetSafely(cache, asset))
        );
      } catch {
        // Jangan gagalkan registrasi jika Cache API terbatas
      }
      await self.skipWaiting();
    })()
  );
});

// Tahap Activate: hapus cache versi lama agar penyimpanan HP tetap ringan
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME && key !== RUNTIME_CACHE) {
              return caches.delete(key);
            }
            return undefined;
          })
        );
      } catch {}
      await self.clients.claim();
    })()
  );
});

/**
 * Strategi Network-First untuk navigasi HTML agar pembaruan segera diterima
 * saat online, namun tetap bisa dibuka dari cache saat di lahan tanpa sinyal.
 */
async function handleNavigationRequest(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const networkResponse = await fetch(request);
    if (networkResponse && networkResponse.status === 200) {
      cache.put("./index.html", networkResponse.clone()).catch(() => {});
    }
    return networkResponse;
  } catch {
    const cached =
      (await cache.match(request, { ignoreSearch: true })) ||
      (await cache.match("./index.html")) ||
      (await cache.match("./"));
    if (cached) return cached;

    return new Response(
      "<!DOCTYPE html><html lang='id'><head><meta charset='UTF-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>KoncoTani Offline</title></head><body style='font-family:sans-serif;text-align:center;padding:2rem;background:#f0fdf4;color:#14532d'><h2>KoncoTani sedang offline</h2><p>Buka kembali saat terhubung internet agar aplikasi tersimpan di HP Anda.</p></body></html>",
      {
        status: 503,
        statusText: "Offline",
        headers: { "Content-Type": "text/html; charset=utf-8" }
      }
    );
  }
}

/**
 * Menangani pemutaran audio (termasuk permintaan Range/206 dari Chrome & Safari iOS)
 * agar backsound tetap berjalan mulus saat offline tanpa error cache.put().
 */
async function handleAudioRequest(request) {
  const cache = await caches.open(CACHE_NAME);
  const cachedFull =
    (await cache.match(request.url)) ||
    (await cache.match(request.url, { ignoreSearch: true }));
  const rangeHeader = request.headers.get("range");

  if (cachedFull && cachedFull.status === 200) {
    if (!rangeHeader) return cachedFull;
    try {
      const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
      if (match) {
        const arrayBuffer = await cachedFull.clone().arrayBuffer();
        const total = arrayBuffer.byteLength;
        let start;
        let end;

        if (match[1] === "" && match[2] !== "") {
          // Suffix byte range (contoh: bytes=-500)
          const suffixLen = Number(match[2]);
          start = Math.max(0, total - suffixLen);
          end = total - 1;
        } else {
          start = match[1] ? Number(match[1]) : 0;
          end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
        }

        if (total > 0 && Number.isFinite(start) && Number.isFinite(end) && start <= end && start < total) {
          return new Response(arrayBuffer.slice(start, end + 1), {
            status: 206,
            statusText: "Partial Content",
            headers: {
              "Content-Type": cachedFull.headers.get("Content-Type") || "audio/mpeg",
              "Content-Range": `bytes ${start}-${end}/${total}`,
              "Content-Length": String(end - start + 1),
              "Accept-Ranges": "bytes"
            }
          });
        }

        return new Response("", {
          status: 416,
          statusText: "Range Not Satisfiable",
          headers: { "Content-Range": `bytes */${total}` }
        });
      }
    } catch {
      return cachedFull;
    }
  }

  try {
    const networkResponse = await fetch(request);
    if (networkResponse && networkResponse.status === 200 && !rangeHeader) {
      const contentType = (networkResponse.headers.get("Content-Type") || "").toLowerCase();
      if (!contentType.includes("text/html")) {
        cache.put(request.url, networkResponse.clone()).catch(() => {});
      }
    }
    return networkResponse;
  } catch {
    if (cachedFull) return cachedFull;
    return new Response("", { status: 503, statusText: "Offline" });
  }
}

/**
 * Strategi Stale-While-Revalidate untuk file statis & CDN Tailwind/Fonts
 * agar aplikasi terasa cepat sekaligus memperbarui cache di latar belakang.
 */
async function handleStaticAsset(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cachedResponse = await cache.match(request);
  const fallbackStatic = cachedResponse || (await caches.match(request));

  const networkPromise = fetch(request)
    .then((networkResponse) => {
      if (
        networkResponse &&
        (networkResponse.status === 200 || networkResponse.type === "opaque")
      ) {
        cache.put(request, networkResponse.clone()).catch(() => {});
      }
      return networkResponse;
    })
    .catch(() => null);

  if (fallbackStatic) {
    return fallbackStatic;
  }

  const networkResult = await networkPromise;
  if (networkResult) return networkResult;

  return new Response("", { status: 503, statusText: "Offline" });
}

// Tahap Fetch: arahkan permintaan sesuai jenis sumber daya
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Hanya tangani protokol http/https
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  // Jangan simpan cache API cuaca agar suhu selalu real-time
  if (url.hostname === "api.open-meteo.com") return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigationRequest(request));
    return;
  }

  const isSameOrigin = url.origin === self.location.origin;
  const isAllowedCdn = ALLOWED_CDN_HOSTS.has(url.hostname);

  if (isSameOrigin && AUDIO_EXTENSIONS.test(url.pathname)) {
    event.respondWith(handleAudioRequest(request));
    return;
  }

  if (isSameOrigin || isAllowedCdn) {
    event.respondWith(handleStaticAsset(request));
  }
});