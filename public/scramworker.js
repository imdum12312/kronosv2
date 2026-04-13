// Lightweight service worker proxy handler
const configReady = true;

function decodeProxyUrl(encoded) {
    try {
        return atob(encoded);
    } catch (e) {
        try {
            return decodeURIComponent(atob(encoded));
        } catch (e2) {
            return null;
        }
    }
}

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", event => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", event => {
    const url = event.request.url;

    // Only handle /scramjet/ URLs
    if (!url.includes("/scramjet/")) return;

    event.respondWith((async () => {
        try {
            // Extract and decode the target URL
            const match = url.match(/\/scramjet\/([^/?#]+)/);
            if (!match) {
                return new Response("Invalid proxy URL", { status: 400 });
            }

            const targetUrl = decodeProxyUrl(match[1]);
            if (!targetUrl) {
                return new Response("Failed to decode URL", { status: 400 });
            }

            // Fetch the target URL
            const response = await fetch(targetUrl, {
                method: event.request.method,
                headers: event.request.headers,
                body: event.request.body,
                credentials: 'omit' // Don't send credentials by default
            });

            // Clone response to modify headers if needed
            const cloned = response.clone();
            const headers = new Headers(cloned.headers);

            // Add CORS headers to allow iframe access
            headers.set('Access-Control-Allow-Origin', '*');
            headers.set('Access-Control-Allow-Methods', '*');
            headers.set('Access-Control-Allow-Headers', '*');
            headers.set('X-Content-Type-Options', 'nosniff');

            return new Response(cloned.body, {
                status: cloned.status,
                statusText: cloned.statusText,
                headers: headers
            });
        } catch (err) {
            console.error("[SW] proxy error:", err);
            return new Response("Proxy error: " + err.message, { status: 500 });
        }
    })());
});
