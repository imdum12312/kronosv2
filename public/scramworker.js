importScripts("/scram/scramjet.all.js");

const { ScramjetServiceWorker } = $scramjetLoadWorker();
const sw = new ScramjetServiceWorker();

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
    let shouldHandle = false;
    if (configReady && sw.config) {
        try {
            shouldHandle = sw.route(event);
        } catch (e) {
            shouldHandle = event.request.url.includes("/scramjet/");
        }
    } else {
        shouldHandle = event.request.url.includes("/scramjet/");
    }

    if (!shouldHandle) return;

    event.respondWith((async () => {
        await Promise.race([
            waitForConfig(),
            new Promise(r => setTimeout(r, 10000))
        ]);
        return sw.fetch(event);
    })().catch(err => {
        console.error("[SW] proxy error:", err);
        return new Response("Proxy error: " + err.message, { status: 500 });
    }));
});
