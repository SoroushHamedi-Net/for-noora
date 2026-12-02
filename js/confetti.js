// ============================================================
// Custom Canvas Confetti & Sparkles
// Draws Pastel Hearts, Mini Strawberries, Satin Bows & Chrome Stars
// ============================================================

export function createConfettiSystem(canvas) {
  const ctx = canvas ? canvas.getContext('2d') : null;
  let particles = [];
  let rafId = null;
  let W = 0;
  let H = 0;
  let DPR = 1;

  const COLORS = [
    '#ff7eb9', // pastel vivid pink
    '#ffd1ea', // blush pink
    '#b8e7ff', // baby sky-blue
    '#d6c4ff', // soft lavender
    '#ffffff', // chrome highlight
    '#ff4f8b', // strawberry berry
  ];

  const SHAPES = ['heart', 'strawberry', 'bow', 'star'];

  function resize() {
    if (!canvas || !ctx) return;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  window.addEventListener('resize', resize);
  resize();

  function drawHeart(c, s) {
    c.beginPath();
    c.moveTo(0, s * 0.35);
    c.bezierCurveTo(-s * 0.65, -s * 0.2, -s * 0.65, -s * 0.78, 0, -s * 0.35);
    c.bezierCurveTo(s * 0.65, -s * 0.78, s * 0.65, -s * 0.2, 0, s * 0.35);
    c.closePath();
    c.fill();
  }

  function drawStrawberry(c, s) {
    // Berry body
    c.beginPath();
    c.moveTo(0, -s * 0.45);
    c.bezierCurveTo(-s * 0.55, -s * 0.45, -s * 0.52, s * 0.25, 0, s * 0.62);
    c.bezierCurveTo(s * 0.52, s * 0.25, s * 0.55, -s * 0.45, 0, -s * 0.45);
    c.fillStyle = '#ff4d88';
    c.fill();
    // Leaf cap
    c.beginPath();
    c.moveTo(-s * 0.35, -s * 0.42);
    c.lineTo(0, -s * 0.65);
    c.lineTo(s * 0.35, -s * 0.42);
    c.closePath();
    c.fillStyle = '#7ad48e';
    c.fill();
  }

  function drawBow(c, s) {
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(-s * 0.65, -s * 0.48, -s * 0.72, s * 0.42, 0, 0);
    c.bezierCurveTo(s * 0.72, s * 0.42, s * 0.65, -s * 0.48, 0, 0);
    c.fill();
    c.beginPath();
    c.arc(0, 0, s * 0.14, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();
  }

  function drawStar(c, s) {
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      c.lineTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62);
      const b = a + Math.PI / 4;
      c.lineTo(Math.cos(b) * s * 0.2, Math.sin(b) * s * 0.2);
    }
    c.closePath();
    c.fill();
  }

  function burst({ count = 75, originX = 0.5, originY = 0.48, spread = 1.0 } = {}) {
    if (!ctx) return;
    resize();
    const ox = W * originX;
    const oy = H * originY;

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (2.6 + Math.random() * 8.2) * spread;
      particles.push({
        x: ox + (Math.random() - 0.5) * 32,
        y: oy + (Math.random() - 0.5) * 24,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.6,
        gravity: 0.14 + Math.random() * 0.08,
        drag: 0.982,
        size: 8 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.16,
        alpha: 1,
        decay: 0.0085 + Math.random() * 0.006,
        color: COLORS[(Math.random() * COLORS.length) | 0],
        shape: SHAPES[(Math.random() * SHAPES.length) | 0],
      });
    }

    if (rafId === null) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function tick() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      p.alpha -= p.decay;

      if (p.alpha <= 0 || p.y > H + 40) {
        particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      if (p.shape === 'heart') drawHeart(ctx, p.size);
      else if (p.shape === 'strawberry') drawStrawberry(ctx, p.size);
      else if (p.shape === 'bow') drawBow(ctx, p.size);
      else drawStar(ctx, p.size);

      ctx.restore();
    }

    if (particles.length > 0) {
      rafId = requestAnimationFrame(tick);
    } else {
      ctx.clearRect(0, 0, W, H);
      rafId = null;
    }
  }

  return { burst };
}
