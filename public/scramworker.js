try {
    importScripts("/scram/scramjet.all.js");
} catch (e) {
    console.error("[SW] Failed to import Scramjet:", e);
}

let sw = null;
let initError = null;

try {
    if (typeof $scramjetLoadWorker === 'function') {
        const { ScramjetServiceWorker } = $scramjetLoadWorker();
        sw = new ScramjetServiceWorker();
    } else {
        throw new Error("$scramjetLoadWorker not available");
    }
} catch (e) {
    console.error("[SW] Failed to initialize Scramjet:", e);
    initError = e;
}

let configReady = false;
const configWaiters = [];
let cacheEnabled = false;
const CACHE_NAME = 'kronos-v9';
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

function resolveConfig() {
    if (configReady) return;
    configReady = true;
    configWaiters.splice(0).forEach(r => r());
}

function waitForConfig() {
    if (configReady) return Promise.resolve();
    return new Promise(resolve => configWaiters.push(resolve));
}

self.addEventListener("message", async event => {
    if (event.data?.type === "ENABLE_CACHING") {
        cacheEnabled = true;
        return;
    }

    if (event.data?.scramjet$type !== "loadConfig") return;

    try {
        if (!sw) {
            console.error("[SW] Scramjet not initialized");
            resolveConfig();
            return;
        }
        sw.config = null;
        await sw.loadConfig();
    } catch (err) {
        console.error("[SW] loadConfig() failed:", err);
    }

    resolveConfig();
});

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", event => {
    event.waitUntil((async () => {
        await self.clients.claim();
        // Clean old caches
        const cacheNames = await caches.keys();
        await Promise.all(
            cacheNames.map(name => {
                if (name !== CACHE_NAME) {
                    return caches.delete(name);
                }
            })
        );
    })());
});

self.addEventListener("fetch", event => {
    const url = event.request.url;
    let shouldHandle = false;

    if (url.includes("/scramjet/")) {
        shouldHandle = true;
    } else if (configReady && sw && sw.config) {
        try {
            shouldHandle = sw.route(event);
        } catch (e) {
            console.warn("[SW] route check failed:", e);
            shouldHandle = false;
        }
    }

    if (!shouldHandle) return;

    event.respondWith((async () => {
        try {
            // Wait for Scramjet to be ready
            await Promise.race([
                (async () => {
                    // Wait for config to be ready
                    for (let i = 0; i < 100; i++) {
                        if (configReady && sw && sw.fetch) break;
                        await new Promise(r => setTimeout(r, 50));
                    }
                })(),
                new Promise((_, r) => setTimeout(() => r(new Error("timeout")), 10000))
            ]);

            if (!sw || !sw.fetch) {
                console.error("[SW] Scramjet not ready");
                return new Response("Service worker not ready", { status: 503 });
            }

            return await sw.fetch(event);
        } catch (err) {
            console.error("[SW] proxy error:", err);
            return new Response("Proxy error: " + err.message, { status: 500 });
        }
    })());
});
