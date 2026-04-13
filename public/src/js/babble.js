(function () {
    var canvas = document.getElementById("bgCanvas");
    if (!canvas) return;

    var ctx = canvas.getContext("2d");

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener("resize", resize);

    var dots = [];
    var dotCount = 90;

    for (var i = 0; i < dotCount; i++) {
        dots.push({
            x: Math.random() * window.innerWidth,
            y: Math.random() * window.innerHeight,
            vx: (Math.random() - 0.5) * 0.15,
            vy: (Math.random() - 0.5) * 0.12,
            r: 0.5 + Math.random() * 1.2,
            alpha: 0.05 + Math.random() * 0.15,
            pulse: Math.random() * Math.PI * 2,
            pulseSpeed: 0.005 + Math.random() * 0.01
        });
    }

    function drawGrid() {
        var spacing = 80;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.012)";
        ctx.lineWidth = 0.5;

        for (var x = 0; x < canvas.width; x += spacing) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, canvas.height);
            ctx.stroke();
        }

        for (var y = 0; y < canvas.height; y += spacing) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
        }
    }

    function render() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        drawGrid();

        for (var i = 0; i < dots.length; i++) {
            var d = dots[i];

            d.x += d.vx;
            d.y += d.vy;
            d.pulse += d.pulseSpeed;

            if (d.x < -10) d.x = canvas.width + 10;
            if (d.x > canvas.width + 10) d.x = -10;
            if (d.y < -10) d.y = canvas.height + 10;
            if (d.y > canvas.height + 10) d.y = -10;

            var flicker = d.alpha + Math.sin(d.pulse) * 0.04;
            if (flicker < 0) flicker = 0;

            ctx.beginPath();
            ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(255, 255, 255, " + flicker + ")";
            ctx.fill();
        }

        for (var a = 0; a < dots.length; a++) {
            for (var b = a + 1; b < dots.length; b++) {
                var dx = dots[a].x - dots[b].x;
                var dy = dots[a].y - dots[b].y;
                var dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < 120) {
                    var lineAlpha = (1 - dist / 120) * 0.03;
                    ctx.beginPath();
                    ctx.moveTo(dots[a].x, dots[a].y);
                    ctx.lineTo(dots[b].x, dots[b].y);
                    ctx.strokeStyle = "rgba(255, 255, 255, " + lineAlpha + ")";
                    ctx.lineWidth = 0.5;
                    ctx.stroke();
                }
            }
        }

        requestAnimationFrame(render);
    }

    render();
})();
