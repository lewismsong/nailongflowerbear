(() => {
  "use strict";

  const COLORS = ["#2F62A8", "#5B9BD8", "#A9D4F5", "#FFFFFF", "#FFD166", "#8A5A38"];
  const MAX_PIECES = 700;
  const GRAVITY = 1150;
  const AIM = -58 * Math.PI / 180;
  const SPREAD = 50 * Math.PI / 180;
  let canvas = null;
  let context = null;
  let pieces = [];
  let previousTime = 0;

  function resize() {
    if (!canvas) return;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * scale);
    canvas.height = Math.round(window.innerHeight * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
  }

  function createCanvas() {
    canvas = document.createElement("canvas");
    canvas.className = "burst-canvas";
    canvas.setAttribute("aria-hidden", "true");
    context = canvas.getContext("2d");
    document.body.append(canvas);
    resize();
  }

  function draw(piece) {
    context.save();
    context.globalAlpha = Math.min(1, piece.life / 0.5);
    context.translate(piece.x, piece.y);
    context.rotate(piece.angle);
    // squash one axis so flat paper appears to flip as it falls.
    context.scale(1, Math.cos(piece.flip));
    context.fillStyle = piece.color;
    if (piece.round) {
      context.beginPath();
      context.arc(0, 0, piece.size * 0.5, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillRect(-piece.size / 2, -piece.size * 0.3, piece.size, piece.size * 0.6);
    }
    context.restore();
  }

  function frame(time) {
    const elapsed = Math.min((time - previousTime) / 1000, 0.04);
    previousTime = time;
    const width = window.innerWidth;
    const height = window.innerHeight;
    context.clearRect(0, 0, width, height);
    pieces = pieces.filter(piece => {
      const drag = Math.exp(-piece.drag * elapsed);
      piece.vx *= drag;
      piece.vy = piece.vy * drag + GRAVITY * elapsed;
      piece.sway += elapsed * 5;
      piece.x += (piece.vx + Math.sin(piece.sway) * 26) * elapsed;
      piece.y += piece.vy * elapsed;
      // bounce off the sides so narrow screens still get the whole shot.
      if ((piece.x < 0 && piece.vx < 0) || (piece.x > width && piece.vx > 0)) piece.vx *= -0.55;
      piece.angle += piece.spin * elapsed;
      piece.flip += piece.tumble * elapsed;
      piece.life -= elapsed;
      if (piece.life <= 0 || piece.y > height + 20) return false;
      draw(piece);
      return true;
    });
    if (pieces.length) {
      requestAnimationFrame(frame);
    } else {
      canvas.remove();
      canvas = null;
    }
  }

  window.launchBurst = (x, y, count = 130) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const idle = !canvas;
    if (idle) createCanvas();
    const power = Math.min(1900, 1100 + window.innerHeight * 0.75);
    const total = Math.min(count, MAX_PIECES - pieces.length);
    for (let index = 0; index < total; index++) {
      const direction = AIM + (Math.random() + Math.random() - 1) * SPREAD;
      const speed = power * (0.35 + Math.random() * 0.65);
      pieces.push({
        x, y,
        vx: Math.cos(direction) * speed,
        vy: Math.sin(direction) * speed,
        drag: 2 + Math.random() * 1.6,
        size: 7 + Math.random() * 7,
        color: COLORS[index % COLORS.length],
        round: index % 5 === 0,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 9,
        flip: Math.random() * Math.PI,
        tumble: 4 + Math.random() * 9,
        sway: Math.random() * Math.PI * 2,
        life: 2.6 + Math.random() * 1.6,
      });
    }
    if (idle) {
      previousTime = performance.now();
      requestAnimationFrame(frame);
    }
  };

  window.addEventListener("resize", resize);
})();
