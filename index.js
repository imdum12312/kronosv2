import { server as wisp } from "@mercuryworkshop/wisp-js/server";
import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";

var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);

wisp.options.allow_loopback_ips = true;
wisp.options.allow_private_ips = true;

var app = express();
var port = process.env.PORT || 5001;

app.use(function (req, res, next) {
    if (/\.(js|mjs|css|html|wasm)$/.test(req.path)) {
        res.setHeader("Cache-Control", "no-store");
    }
    next();
});

app.use("/epoxy", express.static(path.join(__dirname, "node_modules/@mercuryworkshop/epoxy-transport/dist")));

app.use("/baremux", express.static(path.join(__dirname, "node_modules/@mercuryworkshop/bare-mux/dist")));

app.get("/bareworker.js", function (req, res) {
    res.sendFile(path.join(__dirname, "node_modules/@mercuryworkshop/bare-mux/dist/worker.js"));
});

app.use(express.static(path.join(__dirname, "./public"), {
    extensions: ["html"],
    setHeaders: function (res, filePath) {
        if (filePath.endsWith(".wasm")) {
            res.setHeader("Content-Type", "application/wasm");
        }
    }
}));

app.use(function (req, res) {
    if (req.path.startsWith("/scramjet/")) {
        res.status(503).send("Service worker not active. Please refresh the page.");
        return;
    }
    res.sendFile(path.join(__dirname, "./public/index.html"));
});

var server = http.createServer(app);

server.on("upgrade", function (request, socket, head) {
    if (request.headers["cookie"]) {
        delete request.headers["cookie"];
    }
    wisp.routeRequest(request, socket, head);
});

process.on("uncaughtException", function (err) {
    console.error("Caught exception:", err);
});

process.on("unhandledRejection", function (reason, promise) {
    console.error("Unhandled Rejection:", promise, reason);
});

server.listen(port, function () {
    console.log("");
    console.log("  KRONOS");
    console.log("  listening on port " + port);
    console.log("");
});
