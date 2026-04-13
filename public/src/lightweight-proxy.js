// Lightweight proxy URL encoder - replaces heavy Scramjet library
// This minimal implementation handles basic URL rewriting for the proxy

class LightweightProxyController {
    constructor(options = {}) {
        this.options = options;
        this.initialized = false;
    }

    async init() {
        this.initialized = true;
        return Promise.resolve();
    }

    encodeUrl(url) {
        // Base64 encode the URL and prefix with /scramjet/
        // The service worker will decode and handle the request
        try {
            const encoded = btoa(url).replace(/=+$/, '');
            return `/scramjet/${encoded}`;
        } catch (e) {
            // Fallback if URL encoding fails
            const encoded = btoa(encodeURIComponent(url)).replace(/=+$/, '');
            return `/scramjet/${encoded}`;
        }
    }

    static decodeUrl(encoded) {
        // Decode base64 URL from the service worker side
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
}

// Export for use
if (typeof window !== 'undefined') {
    window.$scramjetLoadController = function() {
        return { ScramjetController: LightweightProxyController };
    };
}
