/** Registers the offline service worker only on the published site, never in preview/dev/iframes. */
export async function setupPwa() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  const host = window.location.hostname.toLowerCase();
  const first = host.split(".")[0] ?? "";
  const lovableHost = /\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host);
  let inIframe = true;
  try { inIframe = window.self !== window.top; } catch { /* cross-origin */ }
  const refuse =
    !import.meta.env.PROD ||
    inIframe ||
    (lovableHost && (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(first) || /^project--.+-dev$/.test(first))) ||
    host === "lovableproject.com" || host.endsWith(".lovableproject.com") ||
    host === "lovableproject-dev.com" || host.endsWith(".lovableproject-dev.com") ||
    host === "beta.lovable.dev" || host.endsWith(".beta.lovable.dev") ||
    new URLSearchParams(window.location.search).has("sw");
  if (refuse) {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.filter((r) => r.active?.scriptURL.endsWith("/sw.js")).map((r) => r.unregister()));
    return;
  }
  const { registerSW } = await import("virtual:pwa-register");
  registerSW({ immediate: true });
  const registration = await navigator.serviceWorker.ready;
  try {
    const cache = await caches.open(`workbox-runtime-${registration.scope}`);
    if (!await cache.match(location.pathname)) await cache.add(location.pathname);
  } catch { /* The first online visit can be retried later. */ }
  const pointers = import.meta.glob<{ url: string }>("/src/assets/**/*.asset.json", { eager: true, import: "default" });
  const cache = await caches.open("images");
  await Promise.allSettled(Object.values(pointers).map(async ({ url }) => {
    if (await cache.match(url)) return;
    const response = await fetch(url, { mode: "same-origin" });
    if (response.ok) await cache.put(url, response);
  }));
}
