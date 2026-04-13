import { getProxied } from "/math.mjs";
import { initPerformance, RequestQueue } from "/src/js/performance.js";

var frame = document.getElementById("frame");
var loader = document.getElementById("loader");
var toolbar = document.getElementById("toolbar");
var homePage = document.getElementById("homePage");
var errorPage = document.getElementById("errorPage");
var errDetail = document.getElementById("errDetail");

var searchHome = document.getElementById("searchHome");
var urlBar = document.getElementById("urlBar");

var settingsPanel = document.getElementById("settingsPanel");
var dockSettings = document.getElementById("dockSettings");
var dockHome = document.getElementById("dockHome");

var cloakSelect = document.getElementById("cloakSelect");
var fxToggle = document.getElementById("fxToggle");
var bgCanvas = document.getElementById("bgCanvas");

var retryBtn = document.getElementById("retryBtn");

var lastURL = "";
var navStack = [];
var navIndex = -1;
var loadTimer = null;
var loadCheckInterval = null;

function obfuscate(url) {
    try {
        return btoa(url).replace(/=+$/, "");
    } catch (e) {
        return btoa(encodeURIComponent(url)).replace(/=+$/, "");
    }
}

function deobfuscate(str) {
    try {
        return atob(str);
    } catch (e) {
        try {
            return decodeURIComponent(atob(str));
        } catch (e2) {
            return null;
        }
    }
}

function clearLoadState() {
    if (loadTimer) {
        clearTimeout(loadTimer);
        loadTimer = null;
    }
    if (loadCheckInterval) {
        clearInterval(loadCheckInterval);
        loadCheckInterval = null;
    }
}

function showError(detail) {
    clearLoadState();
    loader.style.display = "none";
    frame.style.display = "none";
    errorPage.classList.add("visible");

    if (errDetail && detail) {
        errDetail.textContent = detail;
    }
}

function finishLoad() {
    clearLoadState();

    try {
        var doc = frame.contentDocument;
        if (doc) {
            var body = (doc.body && doc.body.innerText) || "";

            if (body.includes("Page Could Not Be Reached")) {
                var msgEl = doc.querySelector(".error-message, .message, p");
                var detail = (msgEl && msgEl.textContent && msgEl.textContent.trim()) || body.slice(0, 120);
                showError(detail);
                return;
            }
            if (body.indexOf("Proxy error:") === 0) {
                showError(body.slice(0, 120));
                return;
            }
            if (body.indexOf("Service worker not active") === 0) {
                showError("Service worker not active — please reload.");
                return;
            }
        }
    } catch (e) {}

    loader.style.display = "none";
    frame.style.display = "block";
}

function showHome() {
    clearLoadState();
    frame.style.display = "none";
    frame.src = "";
    toolbar.style.display = "none";
    homePage.style.display = "";
    errorPage.classList.remove("visible");
    loader.style.display = "none";
    history.pushState(null, "", "/");
}

async function load(url, addToHistory) {
    if (addToHistory === undefined) addToHistory = true;

    try {
        clearLoadState();

        try {
            var parsed = new URL(url);
            if (parsed.hostname === "localhost" || parsed.origin === location.origin) {
                showError("Cannot proxy local addresses.");
                return;
            }
        } catch (e) {}

        lastURL = url;
        errorPage.classList.remove("visible");
        if (errDetail) errDetail.textContent = "";

        loader.style.display = "block";
        frame.style.display = "none";
        toolbar.style.display = "flex";
        homePage.style.display = "none";

        history.pushState(null, "", "/search/" + obfuscate(url));
        urlBar.value = url;

        if (addToHistory) {
            navStack = navStack.slice(0, navIndex + 1);
            navStack.push(url);
            navIndex = navStack.length - 1;
        }

        var proxied;
        try {
            proxied = await getProxied(url);
        } catch (err) {
            console.error("[KRONOS] getProxied failed:", err);
            showError("Proxy init error: " + err.message);
            return;
        }

        frame.onload = function () {
            finishLoad();
        };

        frame.onerror = function () {
            showError("Failed to load page.");
        };

        frame.src = proxied;

        loadTimer = setTimeout(function () {
            showError("Timed out waiting for page to load.");
        }, 30000);

        loadCheckInterval = setInterval(function () {
            try {
                if (frame.contentWindow && frame.contentWindow.document) {
                    var readyState = frame.contentWindow.document.readyState;
                    if (readyState === "complete" || readyState === "interactive") {
                        finishLoad();
                    }
                }
            } catch (e) {
                if (frame.src && frame.src !== "about:blank" && frame.src !== "") {
                    finishLoad();
                }
            }
        }, 500);

    } catch (err) {
        console.error("[KRONOS] load error:", err);
        showError(err.message || "Unknown error");
    }
}

function parseInput(value) {
    var v = value.trim();
    if (!v) return null;

    if (v.indexOf("http://") === 0 || v.indexOf("https://") === 0) {
        return v;
    }

    if (v.indexOf(" ") === -1 && (v.indexOf(".") !== -1 || v.indexOf("localhost") === 0)) {
        return "https://" + v;
    }

    return "https://duckduckgo.com/?q=" + encodeURIComponent(v);
}

searchHome.addEventListener("keydown", function (e) {
    if (e.key !== "Enter") return;
    var url = parseInput(searchHome.value);
    if (url) {
        searchHome.value = "";
        load(url);
    }
});

urlBar.addEventListener("keydown", function (e) {
    if (e.key !== "Enter") return;
    var url = parseInput(urlBar.value);
    if (url) load(url);
});

document.getElementById("btnBack").addEventListener("click", function () {
    if (navIndex > 0) {
        navIndex--;
        load(navStack[navIndex], false);
    }
});

document.getElementById("btnFwd").addEventListener("click", function () {
    if (navIndex < navStack.length - 1) {
        navIndex++;
        load(navStack[navIndex], false);
    }
});

document.getElementById("btnReload").addEventListener("click", function () {
    if (lastURL) load(lastURL, false);
});

document.getElementById("btnFullscreen").addEventListener("click", function () {
    if (document.fullscreenElement) {
        document.exitFullscreen();
    } else {
        frame.requestFullscreen();
    }
});

retryBtn.addEventListener("click", function () {
    if (lastURL) load(lastURL);
});

dockHome.addEventListener("click", showHome);

dockSettings.addEventListener("click", function () {
    settingsPanel.classList.toggle("open");
});

document.addEventListener("click", function (e) {
    if (!settingsPanel.contains(e.target) && e.target !== dockSettings && !dockSettings.contains(e.target)) {
        settingsPanel.classList.remove("open");
    }
});

fxToggle.addEventListener("change", function () {
    bgCanvas.style.opacity = fxToggle.checked ? "" : "0";
});

var cloakPresets = {
    classroom: ["Google Classroom", "https://ssl.gstatic.com/classroom/favicon.ico"],
    khan: ["Khan Academy", "https://www.khanacademy.org/favicon.ico"],
    docs: ["Google Docs", "https://ssl.gstatic.com/docs/documents/images/kix-favicon7.ico"]
};

cloakSelect.addEventListener("change", function () {
    var preset = cloakPresets[cloakSelect.value];
    if (preset) {
        document.title = preset[0];
        document.querySelector("link[rel='icon']").href = preset[1];
    } else {
        document.title = "Clever | Log in";
        document.querySelector("link[rel='icon']").href = "https://assets.clever.com/launchpad/c64d85202/favicon.ico";
    }
});

var linkButtons = document.querySelectorAll(".link-btn");
for (var i = 0; i < linkButtons.length; i++) {
    (function (btn) {
        btn.addEventListener("click", function () {
            load(btn.getAttribute("data-url"));
        });
    })(linkButtons[i]);
}

document.addEventListener("keydown", function (e) {
    if (e.ctrlKey && e.key.toLowerCase() === "q") {
        e.preventDefault();
        window.location.replace("https://www.google.com");
    }
});

var initPath = window.location.pathname;
if (initPath.indexOf("/search/") === 0) {
    var decoded = deobfuscate(initPath.slice(8));
    if (decoded) load(decoded);
}

// Initialize performance optimizations
initPerformance();
