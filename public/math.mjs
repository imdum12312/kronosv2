import { BareMuxConnection } from "/baremux/index.mjs";

var KRONOS_VERSION = "9";

async function clearOldSW() {
    if ("serviceWorker" in navigator) {
        var regs = await navigator.serviceWorker.getRegistrations();
        for (var i = 0; i < regs.length; i++) {
            await regs[i].unregister();
        }
    }
    await new Promise(function (r) { setTimeout(r, 300); });
}

if (window.self === window.top) {
    var storedVer = localStorage.getItem("kronos-version");
    var resetFlag = localStorage.getItem("sw-reset");

    if (storedVer !== KRONOS_VERSION || resetFlag === "true") {
        console.log("[KRONOS] Version change, clearing SW and IDB...");
        await clearOldSW();
        await new Promise(function (resolve) {
            var req = indexedDB.deleteDatabase("$scramjet");
            req.onsuccess = resolve;
            req.onerror = resolve;
            req.onblocked = function () { setTimeout(resolve, 500); };
        });
        localStorage.setItem("kronos-version", KRONOS_VERSION);
        localStorage.removeItem("sw-reset");
        console.log("[KRONOS] Cleared.");
    }
}

async function registerSW() {
    if (!navigator.serviceWorker) {
        throw new Error("Service workers not supported.");
    }

    var existing = await navigator.serviceWorker.getRegistration("/");
    if (existing) {
        existing.update().catch(function () {});
    } else {
        await navigator.serviceWorker.register("/scramworker.js", {
            scope: "/",
            updateViaCache: "none"
        });
    }

    await Promise.race([
        navigator.serviceWorker.ready,
        new Promise(function (_, rej) {
            setTimeout(function () {
                rej(new Error("SW ready timeout"));
            }, 10000);
        })
    ]);

    if (!navigator.serviceWorker.controller) {
        await new Promise(function (resolve) {
            navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true });
            setTimeout(resolve, 3000);
        });
    }
}

if (window.self === window.top) {
    try {
        await registerSW();
        console.log("[KRONOS] Service worker ready.");
    } catch (e) {
        console.warn("[KRONOS] SW registration failed:", e.message);
        localStorage.setItem("sw-reset", "true");
    }
}

var connection = new BareMuxConnection("/bareworker.js");

var EPOXY_URL = "/epoxy/index.mjs";

function makeTransportCode() {
    return '\
const { default: EpoxyBase } = await import("' + EPOXY_URL + '");\
function fixHeaders(h) {\
    if (!h) return h;\
    if (typeof h[Symbol.iterator] === "function") return h;\
    return Object.entries(h);\
}\
function entriesToObj(h) {\
    if (!h || typeof h !== "object") return h;\
    if (!Array.isArray(h)) return h;\
    var obj = {};\
    for (var i = 0; i < h.length; i++) {\
        var pair = h[i];\
        if (Array.isArray(pair) && pair.length >= 2) {\
            var key = pair[0].toLowerCase();\
            obj[key] = obj[key] ? obj[key] + ", " + pair[1] : pair[1];\
        }\
    }\
    return obj;\
}\
class EpoxyWrapped extends EpoxyBase {\
    async request(remote, method, body, headers, signal) {\
        var resp = await super.request(remote, method, body, fixHeaders(headers), signal);\
        resp.headers = entriesToObj(resp.headers);\
        return resp;\
    }\
    connect(url, protocols, reqHeaders, onopen, onmessage, onclose, onerror) {\
        return super.connect(url, protocols, fixHeaders(reqHeaders), onopen, onmessage, onclose, onerror);\
    }\
}\
return [EpoxyWrapped, "' + EPOXY_URL + '"];';
}

var _transportReady = Promise.resolve();

if (window.self === window.top) {
    var wispProto = location.protocol === "https:" ? "wss:" : "ws:";
    var wispUrl = wispProto + "//" + location.host + "/wisp/";

    _transportReady = (async function () {
        var code = makeTransportCode();
        var opts = [{ wisp: wispUrl }];

        var attempt = function () {
            return connection.setManualTransport(code, opts);
        };

        try {
            await Promise.race([
                attempt(),
                new Promise(function (_, r) {
                    setTimeout(function () { r(new Error("timeout")); }, 8000);
                })
            ]);
            console.log("[KRONOS] Epoxy transport ready.");
        } catch (e) {
            console.warn("[KRONOS] Transport failed, retrying:", e.message);
            await new Promise(function (r) { setTimeout(r, 500); });
            try {
                await Promise.race([
                    attempt(),
                    new Promise(function (_, r) {
                        setTimeout(function () { r(new Error("timeout")); }, 8000);
                    })
                ]);
                console.log("[KRONOS] Epoxy transport ready (retry).");
            } catch (e2) {
                console.error("[KRONOS] Transport failed permanently:", e2.message);
            }
        }
    })();
}

async function loadScramjetScript() {
    if (window.$scramjetLoadController) return;
    await new Promise(function (res, rej) {
        var s = document.createElement("script");
        s.src = "/scram/scramjet.all.js";
        s.async = true;
        s.onload = res;
        s.onerror = rej;
        document.head.appendChild(s);
    });
}

function buildController() {
    var loader = window.$scramjetLoadController();
    return new loader.ScramjetController({
        files: {
            wasm: "/scram/scramjet.wasm.wasm",
            all: "/scram/scramjet.all.js",
            sync: "/scram/scramjet.sync.js"
        },
        // Site-specific configuration for aggressive rewriting
        siteFlags: {
            "https://discord.com.*": { aggressive: true, handleWebSockets: true },
            "https://www.twitter.com.*": { aggressive: true },
            "https://twitter.com.*": { aggressive: true },
            "https://www.youtube.com.*": { rewriteUrls: true }
        }
    });
}

async function initScramjet() {
    var sc = buildController();
    try {
        await sc.init();
        window.__scramjet = sc;

        // Notify service worker that config is ready
        if (navigator.serviceWorker && navigator.serviceWorker.controller) {
            navigator.serviceWorker.controller.postMessage({
                scramjet$type: "loadConfig"
            });
        }

        console.log("[KRONOS] Scramjet ready.");
        return;
    } catch (e) {
        console.warn("[KRONOS] Scramjet init failed, resetting IDB:", e.message);
    }

    try { if (sc.db) sc.db.close(); } catch (x) {}
    await new Promise(function (resolve) {
        var req = indexedDB.deleteDatabase("$scramjet");
        req.onsuccess = resolve;
        req.onerror = resolve;
        req.onblocked = function () { setTimeout(resolve, 500); };
    });

    sc = buildController();
    try {
        await sc.init();
        window.__scramjet = sc;

        // Notify service worker that config is ready
        if (navigator.serviceWorker && navigator.serviceWorker.controller) {
            navigator.serviceWorker.controller.postMessage({
                scramjet$type: "loadConfig"
            });
        }

        console.log("[KRONOS] Scramjet ready (after IDB reset).");
    } catch (e) {
        console.error("[KRONOS] Scramjet init failed permanently:", e);
        throw e;
    }
}

if (window.self === window.top) {
    (async function () {
        try {
            console.log("[KRONOS] Loading Scramjet script...");
            await loadScramjetScript();
            console.log("[KRONOS] Scramjet script loaded, initializing...");

            if ("locks" in navigator) {
                await navigator.locks.request("kronos-scramjet", initScramjet);
            } else {
                await initScramjet();
            }

            console.log("[KRONOS] Scramjet initialization complete");
        } catch (e) {
            console.error("[KRONOS] Scramjet init failed:", e);
            localStorage.setItem("sw-reset", "true");
        }
    })();
}

function waitFor(fn, ms) {
    if (!ms) ms = 30000; // Increased timeout for WASM loading
    return new Promise(function (resolve, reject) {
        if (fn()) return resolve();
        var deadline = setTimeout(function () {
            clearInterval(t);
            reject(new Error("Proxy not ready (timeout)"));
        }, ms);
        var t = setInterval(function () {
            if (fn()) {
                clearInterval(t);
                clearTimeout(deadline);
                resolve();
            }
        }, 80);
    });
}

export function waitForScramjet() {
    return waitFor(function () { return !!window.__scramjet; });
}

export async function getProxied(url) {
    await Promise.all([waitForScramjet(), _transportReady]);
    return window.__scramjet.encodeUrl(url);
}
