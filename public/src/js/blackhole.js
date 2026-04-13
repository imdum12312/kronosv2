(function () {
    var canvas = document.getElementById("blackholeCanvas");
    if (!canvas) return;

    var ctx = canvas.getContext("2d");
    var w = canvas.width;
    var h = canvas.height;
    var cx = w / 2;
    var cy = h / 2;

    var time = 0;
    var particles = [];
    var particleCount = 350;
    var running = true;

    for (var i = 0; i < particleCount; i++) {
        var angle = Math.random() * Math.PI * 2;
        var dist = 32 + Math.random() * 120;
        var speed = (0.4 + Math.random() * 0.8) / dist * 9;
        var drift = (Math.random() - 0.5) * 0.1;
        var layer = Math.random();

        particles.push({
            angle: angle,
            dist: dist,
            speed: speed,
            drift: drift,
            size: layer < 0.3 ? 0.3 + Math.random() * 0.5 : 0.5 + Math.random() * 1.4,
            brightness: 0.2 + Math.random() * 0.8,
            tilt: 0.32 + Math.random() * 0.12,
            trail: []
        });
    }

    function drawBlackHole() {
        ctx.clearRect(0, 0, w, h);
        time += 0.01;

        var glowLayers = 6;
        for (var g = glowLayers; g >= 1; g--) {
            var radius = 30 + g * 10;
            var alpha = 0.015 + (0.03 / g);
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(255, 255, 255, " + alpha + ")";
            ctx.lineWidth = 1;
            ctx.stroke();
        }

        var softGlow = ctx.createRadialGradient(cx, cy, 28, cx, cy, 100);
        softGlow.addColorStop(0, "rgba(255, 255, 255, 0)");
        softGlow.addColorStop(0.3, "rgba(255, 255, 255, 0.012)");
        softGlow.addColorStop(0.6, "rgba(255, 255, 255, 0.006)");
        softGlow.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.beginPath();
        ctx.arc(cx, cy, 100, 0, Math.PI * 2);
        ctx.fillStyle = softGlow;
        ctx.fill();

        ctx.save();
        ctx.translate(cx, cy);

        var backParticles = [];
        var frontParticles = [];

        for (var i = 0; i < particles.length; i++) {
            var p = particles[i];

            p.angle += p.speed;
            p.dist += p.drift;

            if (p.dist > 36) {
                p.dist -= 0.015;
            }

            if (p.dist < 20) {
                p.dist = 50 + Math.random() * 100;
                p.angle = Math.random() * Math.PI * 2;
                p.trail = [];
            }

            if (p.dist > 155) {
                p.drift = -Math.abs(p.drift);
            }
            if (p.dist < 30) {
                p.drift = Math.abs(p.drift) * 0.3;
            }

            var px = Math.cos(p.angle) * p.dist;
            var py = Math.sin(p.angle) * p.dist * p.tilt;

            var depthFactor = (Math.sin(p.angle) + 1) / 2;
            var distFade = 1 - ((p.dist - 28) / 130);
            distFade = Math.max(0.05, Math.min(1, distFade));

            var innerBoost = p.dist < 50 ? 1.3 : 1;
            var alpha = p.brightness * distFade * (0.3 + depthFactor * 0.7) * innerBoost;
            alpha = Math.min(alpha, 1);

            var data = { p: p, px: px, py: py, alpha: alpha, depth: depthFactor };

            if (Math.sin(p.angle) < 0) {
                backParticles.push(data);
            } else {
                frontParticles.push(data);
            }
        }

        function drawParticleSet(set) {
            for (var j = 0; j < set.length; j++) {
                var d = set[j];
                var p = d.p;

                p.trail.push({ x: d.px, y: d.py, a: d.alpha });
                if (p.trail.length > 5) {
                    p.trail.shift();
                }

                for (var t = 0; t < p.trail.length - 1; t++) {
                    var seg = p.trail[t];
                    var trailAlpha = seg.a * (t / p.trail.length) * 0.3;
                    ctx.beginPath();
                    ctx.arc(seg.x, seg.y, p.size * 0.5, 0, Math.PI * 2);
                    ctx.fillStyle = "rgba(255, 255, 255, " + trailAlpha + ")";
                    ctx.fill();
                }

                ctx.beginPath();
                ctx.arc(d.px, d.py, p.size, 0, Math.PI * 2);
                ctx.fillStyle = "rgba(255, 255, 255, " + d.alpha + ")";
                ctx.fill();

                if (p.size > 1 && d.alpha > 0.5) {
                    ctx.beginPath();
                    ctx.arc(d.px, d.py, p.size * 2.5, 0, Math.PI * 2);
                    ctx.fillStyle = "rgba(255, 255, 255, " + (d.alpha * 0.06) + ")";
                    ctx.fill();
                }
            }
        }

        drawParticleSet(backParticles);

        ctx.restore();

        var ehSize = 26;
        var gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, ehSize + 6);
        gradient.addColorStop(0, "rgba(0, 0, 0, 1)");
        gradient.addColorStop(0.75, "rgba(0, 0, 0, 1)");
        gradient.addColorStop(1, "rgba(0, 0, 0, 0.9)");
        ctx.beginPath();
        ctx.arc(cx, cy, ehSize, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();

        var rimPulse = 0.08 + Math.sin(time * 1.8) * 0.04;
        ctx.beginPath();
        ctx.arc(cx, cy, ehSize + 1, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255, 255, 255, " + rimPulse + ")";
        ctx.lineWidth = 0.6;
        ctx.stroke();

        var photonPulse = 0.06 + Math.sin(time * 3 + 1) * 0.02;
        ctx.beginPath();
        ctx.arc(cx, cy, ehSize + 4, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255, 255, 255, " + photonPulse + ")";
        ctx.lineWidth = 0.4;
        ctx.stroke();

        ctx.save();
        ctx.translate(cx, cy);
        drawParticleSet(frontParticles);
        ctx.restore();

        if (running) {
            requestAnimationFrame(drawBlackHole);
        }
    }

    drawBlackHole();

    var bootText = document.getElementById("bootText");
    var bootBar = document.getElementById("bootBar");
    var bootScreen = document.getElementById("bootScreen");

    var dotCount = 0;
    var dotTimer = setInterval(function () {
        dotCount = (dotCount + 1) % 4;
        var dots = "";
        for (var d = 0; d < dotCount; d++) dots += ".";
        bootText.textContent = "loading" + dots;
    }, 400);

    var totalSteps = 3 + Math.floor(Math.random() * 2);
    var stepDelays = [];
    for (var s = 0; s < totalSteps; s++) {
        if (s === 0) {
            stepDelays.push(80 + Math.floor(Math.random() * 120));
        } else if (s === totalSteps - 1) {
            stepDelays.push(150 + Math.floor(Math.random() * 150));
        } else {
            stepDelays.push(100 + Math.floor(Math.random() * 200));
        }
    }

    var stepIndex = 0;

    function advanceBoot() {
        if (stepIndex >= totalSteps) {
            bootBar.style.width = "100%";
            clearInterval(dotTimer);
            setTimeout(function () {
                bootScreen.classList.add("done");
                running = false;

                var bg = document.getElementById("bgCanvas");
                var app = document.getElementById("app");
                if (bg) bg.classList.add("visible");
                if (app) app.classList.add("visible");
            }, 200);
            return;
        }

        var rawProgress = ((stepIndex + 1) / totalSteps) * 100;
        var jitter = (Math.random() - 0.5) * 6;
        var progress = Math.min(98, Math.max(5, rawProgress + jitter));
        bootBar.style.width = progress + "%";

        stepIndex++;
        setTimeout(advanceBoot, stepDelays[stepIndex - 1]);
    }

    setTimeout(advanceBoot, 150 + Math.floor(Math.random() * 150));

})();
