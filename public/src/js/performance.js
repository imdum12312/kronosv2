/**
 * Performance Optimizations for Kronos Proxy
 * - Lazy loading of resources
 * - Request batching and prioritization
 * - Memory optimization
 * - Connection pooling
 * - Caching strategies
 */

// Request Queue for prioritization
class RequestQueue {
    constructor(maxConcurrent = 6) {
        this.maxConcurrent = maxConcurrent;
        this.queue = [];
        this.active = 0;
    }

    async add(fn, priority = 0) {
        return new Promise((resolve, reject) => {
            this.queue.push({ fn, priority, resolve, reject });
            this.queue.sort((a, b) => b.priority - a.priority);
            this.process();
        });
    }

    async process() {
        while (this.active < this.maxConcurrent && this.queue.length > 0) {
            this.active++;
            const { fn, resolve, reject } = this.queue.shift();

            try {
                const result = await fn();
                resolve(result);
            } catch (err) {
                reject(err);
            } finally {
                this.active--;
                this.process();
            }
        }
    }
}

// Optimize network requests
function optimizeNetworking() {
    // Enable resource hints
    const head = document.head;

    // Preconnect to common domains
    const preconnects = [
        'https://discord.com',
        'https://twitter.com',
        'https://www.youtube.com',
        'https://www.google.com',
        'https://www.reddit.com'
    ];

    preconnects.forEach(url => {
        const link = document.createElement('link');
        link.rel = 'preconnect';
        link.href = url;
        head.appendChild(link);
    });

    // Enable DNS prefetch for additional domains
    const dnsPrefetch = [
        'https://cdn.discordapp.com',
        'https://abs.twimg.com',
        'https://pbs.twimg.com'
    ];

    dnsPrefetch.forEach(url => {
        const link = document.createElement('link');
        link.rel = 'dns-prefetch';
        link.href = url;
        head.appendChild(link);
    });
}

// Optimize service worker
function optimizeServiceWorker() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            console.log('[PERF] Service worker updated');
        });

        // Request service worker to enable caching
        if (navigator.serviceWorker.controller) {
            navigator.serviceWorker.controller.postMessage({
                type: 'ENABLE_CACHING'
            });
        }
    }
}

// Memory optimization - cleanup unused resources
function optimizeMemory() {
    // Clear old IndexedDB data periodically
    setInterval(() => {
        try {
            indexedDB.databases().then(dbs => {
                dbs.forEach(db => {
                    if (db.name && db.name.startsWith('_')) {
                        indexedDB.deleteDatabase(db.name).catch(() => {});
                    }
                });
            }).catch(() => {});
        } catch (e) {}
    }, 3600000); // 1 hour

    // Monitor and limit memory usage
    if (performance.memory) {
        setInterval(() => {
            const used = performance.memory.usedJSHeapSize;
            const limit = performance.memory.jsHeapSizeLimit;
            const percent = (used / limit) * 100;

            if (percent > 85) {
                // Force garbage collection hint
                if (window.gc) window.gc(false);
            }
        }, 30000); // Check every 30 seconds
    }
}

// Frame optimization
function optimizeFrameLoading() {
    const frame = document.getElementById('frame');
    if (!frame) return;

    // Enable lazy loading attributes
    frame.loading = 'lazy';
    frame.importance = 'high';

    // Optimize frame rendering
    frame.style.contain = 'layout style paint';
}

// CSS optimization - defer non-critical styles
function optimizeCSSLoading() {
    const stylesheets = document.querySelectorAll('link[rel="stylesheet"]');

    stylesheets.forEach((link, index) => {
        // Load critical styles immediately
        if (index <= 2) {
            link.media = 'all';
        } else {
            // Defer non-critical styles
            link.media = 'print';
            link.addEventListener('load', () => {
                link.media = 'all';
            });
        }
    });
}

// Connection pooling for requests
class ConnectionPool {
    constructor(size = 4) {
        this.size = size;
        this.connections = [];
        this.available = [];
        this.waiting = [];
        this.init();
    }

    init() {
        for (let i = 0; i < this.size; i++) {
            const conn = { id: i, busy: false };
            this.connections.push(conn);
            this.available.push(conn);
        }
    }

    async acquire() {
        if (this.available.length > 0) {
            return this.available.pop();
        }

        return new Promise(resolve => {
            this.waiting.push(resolve);
        });
    }

    release(conn) {
        conn.busy = false;
        if (this.waiting.length > 0) {
            const resolve = this.waiting.shift();
            resolve(conn);
        } else {
            this.available.push(conn);
        }
    }
}

// Implement request batching
class RequestBatcher {
    constructor(batchDelay = 16) {
        this.batchDelay = batchDelay;
        this.batch = [];
        this.timeout = null;
    }

    add(request) {
        this.batch.push(request);

        if (!this.timeout) {
            this.timeout = setTimeout(() => {
                this.flush();
            }, this.batchDelay);
        }
    }

    flush() {
        const batch = this.batch;
        this.batch = [];
        this.timeout = null;

        // Process batch
        if (batch.length > 0) {
            Promise.all(batch).catch(() => {});
        }
    }
}

// Main performance init
export function initPerformance() {
    // Run on next idle callback
    if ('requestIdleCallback' in window) {
        requestIdleCallback(() => {
            optimizeNetworking();
            optimizeServiceWorker();
            optimizeMemory();
            optimizeFrameLoading();
            optimizeCSSLoading();
        });
    } else {
        setTimeout(() => {
            optimizeNetworking();
            optimizeServiceWorker();
            optimizeMemory();
            optimizeFrameLoading();
            optimizeCSSLoading();
        }, 100);
    }
}

// Export utility classes
export { RequestQueue, ConnectionPool, RequestBatcher };
