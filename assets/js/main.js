/* ═══════════════════════════════════════════════════════════
   Zhang Lab — interactions & generative visuals
   No dependencies. Everything is drawn on <canvas>.
   ═══════════════════════════════════════════════════════════ */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2;

  /* ───────── Theme colors (read from CSS tokens) ───────── */
  let C = {};
  const themeListeners = [];
  function readColors() {
    const cs = getComputedStyle(root);
    const g = (n) => cs.getPropertyValue(n).trim();
    C = { bg: g("--bg"), bg2: g("--bg-2"), text: g("--text"), muted: g("--muted"), faint: g("--faint"),
          red: g("--red"), gold: g("--gold"), teal: g("--teal"), violet: g("--violet"),
          dark: root.dataset.theme !== "light" };
  }
  function hexToRgb(hex) {
    const h = hex.replace("#", "");
    const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgba = (hex, a) => { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; };
  readColors();

  /* ───────── Small utilities ───────── */
  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function gauss(r = Math.random) {
    let u = 0; while (!u) u = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * r());
  }
  function fitCanvas(cv) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = cv.clientWidth, h = cv.clientHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h, dpr };
  }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /* Run `tick` only while `el` is on screen. */
  function whenVisible(el, tick) {
    let raf = 0, on = false, last = 0;
    const loop = (t) => { const dt = Math.min(50, t - (last || t)); last = t; tick(dt, t); if (on) raf = requestAnimationFrame(loop); };
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !on) { on = true; last = 0; raf = requestAnimationFrame(loop); }
      else if (!e.isIntersecting && on) { on = false; cancelAnimationFrame(raf); }
    }, { rootMargin: "80px" }).observe(el);
  }

  /*
   * Marching squares: draws iso-lines of a sampled scalar field.
   * V is a Float32Array of (cols × rows) samples spaced `s` px apart.
   */
  function contour(ctx, V, cols, rows, s, level) {
    ctx.beginPath();
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < cols - 1; i++) {
        const tl = V[j * cols + i], tr = V[j * cols + i + 1];
        const br = V[(j + 1) * cols + i + 1], bl = V[(j + 1) * cols + i];
        const code = (tl > level ? 8 : 0) | (tr > level ? 4 : 0) | (br > level ? 2 : 0) | (bl > level ? 1 : 0);
        if (code === 0 || code === 15) continue;
        const x0 = i * s, y0 = j * s;
        const T = () => [x0 + s * (level - tl) / (tr - tl), y0];
        const R = () => [x0 + s, y0 + s * (level - tr) / (br - tr)];
        const B = () => [x0 + s * (level - bl) / (br - bl), y0 + s];
        const L = () => [x0, y0 + s * (level - tl) / (bl - tl)];
        const seg = (a, b) => { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); };
        switch (code) {
          case 1: case 14: seg(L(), B()); break;
          case 2: case 13: seg(B(), R()); break;
          case 3: case 12: seg(L(), R()); break;
          case 4: case 11: seg(T(), R()); break;
          case 6: case 9: seg(T(), B()); break;
          case 7: case 8: seg(T(), L()); break;
          case 5: seg(T(), L()); seg(B(), R()); break;
          case 10: seg(T(), R()); seg(L(), B()); break;
        }
      }
    }
    ctx.stroke();
  }
  function sampleField(fn, w, h, s) {
    const cols = Math.ceil(w / s) + 1, rows = Math.ceil(h / s) + 1;
    const V = new Float32Array(cols * rows);
    let min = Infinity, max = -Infinity;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const v = fn(i * s, j * s); V[j * cols + i] = v;
      if (v < min) min = v; if (v > max) max = v;
    }
    return { V, cols, rows, min, max };
  }

  /* ═════════════ Chrome: nav, theme, menu, reveal ═════════════ */
  const nav = $("#nav");
  const onScrollNav = () => nav.classList.toggle("scrolled", scrollY > 30);
  addEventListener("scroll", onScrollNav, { passive: true }); onScrollNav();

  $("#themeToggle").addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
    readColors();
    $('meta[name="theme-color"]').setAttribute("content", C.bg);
    themeListeners.forEach((f) => f());
  });

  const menuBtn = $("#menuBtn"), navLinks = $("#navLinks");
  menuBtn.addEventListener("click", () => {
    const open = navLinks.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", open);
  });
  $$("a", navLinks).forEach((a) => a.addEventListener("click", () => { navLinks.classList.remove("open"); menuBtn.setAttribute("aria-expanded", false); }));

  const revealIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); }
  }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  $$(".reveal").forEach((el) => revealIO.observe(el));

  const sections = $$("main .section");
  const activeIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    $$("a", navLinks).forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
  }), { rootMargin: "-45% 0px -50% 0px" });
  sections.forEach((s) => activeIO.observe(s));

  $("#year").textContent = new Date().getFullYear();

  // cursor-following glow on theme cards
  $$(".theme").forEach((el) => el.addEventListener("pointermove", (e) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  }));

  // demo filter chips
  $$(".chip").forEach((c) => c.addEventListener("click", () => {
    $$(".chip").forEach((o) => o.classList.toggle("active", o === c));
  }));

  // news carousel
  const track = $("#newsTrack");
  $$(".news-nav button").forEach((b) => b.addEventListener("click", () => {
    track.scrollBy({ left: Number(b.dataset.dir) * 356, behavior: "smooth" });
  }));

  /* ═════════════ Hero: interactive loss landscape ═════════════ */
  (function landscape() {
    const cv = $("#landscape"), hero = $("#hero"), stat = $("#heroStat");
    // wells: [cx, cy, depth, width] in domain units (y spans roughly ±2.2)
    const wells = [
      [2.3, 0.15, 1.0, 0.85], [-1.0, -1.1, 0.75, 0.7], [0.8, 1.3, 0.6, 0.55], [3.7, -1.3, 0.75, 0.6],
      [-3.3, 1.0, 0.55, 0.8], [1.2, -1.0, 0.5, 0.45], [4.7, 1.25, 0.65, 0.7], [-2.5, -1.6, 0.5, 0.6],
      [5.8, -0.4, 0.55, 0.65], [-5.0, -0.3, 0.5, 0.8]
    ];
    const f = (x, y) => {
      let v = 0.03 * (x * x + 1.6 * y * y) + 0.05 * Math.sin(2.1 * x + 0.4) * Math.cos(1.9 * y - 0.3);
      for (const [cx, cy, a, s] of wells) v -= a * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * s * s));
      return v;
    };
    const grad = (x, y) => { const h = 1e-3; return [(f(x + h, y) - f(x - h, y)) / (2 * h), (f(x, y + h) - f(x, y - h)) / (2 * h)]; };

    let W = 0, H = 0, ctx, base, scale = 1, ox = 0, oy = 0, fmin = 0, fmax = 1;
    const toPx = (x, y) => [ox + x * scale, oy + y * scale];
    const toDom = (px, py) => [(px - ox) / scale, (py - oy) / scale];

    function build() {
      ({ ctx, w: W, h: H } = fitCanvas(cv));
      scale = Math.min(H / 4.6, W / 6.5);
      ox = W * (W > 820 ? 0.55 : 0.5); oy = H * (W > 820 ? 0.5 : 0.36);
      const dpr = Math.min(devicePixelRatio || 1, 2);
      base = document.createElement("canvas");
      base.width = W * dpr; base.height = H * dpr;
      const b = base.getContext("2d"); b.setTransform(dpr, 0, 0, dpr, 0, 0);

      const s = W > 900 ? 5 : 4;
      const F = sampleField((px, py) => f(...toDom(px, py)), W, H, s);
      fmin = F.min; fmax = F.max;

      // glow fill: low loss → warm light
      const img = new ImageData(F.cols, F.rows);
      const bg = hexToRgb(C.bg), red = hexToRgb(C.red), gold = hexToRgb(C.gold);
      for (let k = 0; k < F.V.length; k++) {
        const t = (F.V[k] - F.min) / (F.max - F.min);
        const a = Math.pow(1 - t, 3.2) * (C.dark ? 0.55 : 0.32), g2 = Math.pow(1 - t, 9) * (C.dark ? 0.5 : 0.3);
        for (let c = 0; c < 3; c++) img.data[k * 4 + c] = bg[c] * (1 - a - g2) + red[c] * a + gold[c] * g2;
        img.data[k * 4 + 3] = 255;
      }
      const tmp = document.createElement("canvas"); tmp.width = F.cols; tmp.height = F.rows;
      tmp.getContext("2d").putImageData(img, 0, 0);
      b.imageSmoothingEnabled = true; b.imageSmoothingQuality = "high";
      b.drawImage(tmp, 0, 0, F.cols * s, F.rows * s);

      // iso-lines
      const N = 22;
      for (let l = 1; l < N; l++) {
        const t = l / N, level = F.min + (F.max - F.min) * Math.pow(t, 1.35);
        const major = l % 4 === 0;
        b.strokeStyle = t < 0.22 ? rgba(C.red, major ? 0.55 : 0.32) : rgba(C.text, (major ? 0.16 : 0.075) * (C.dark ? 1 : 1.3));
        b.lineWidth = major ? 1.1 : 0.8;
        contour(b, F.V, F.cols, F.rows, s, level);
      }
      // coordinate ticks along edges
      b.fillStyle = rgba(C.text, 0.22); b.font = "10px JetBrains Mono, monospace";
      for (let x = Math.ceil(toDom(0, 0)[0]); x < toDom(W, 0)[0]; x++) {
        const [px] = toPx(x, 0); b.fillRect(px, H - 6, 1, 6);
      }
    }

    /* optimizers */
    const TYPES = {
      sgd:  { color: () => C.teal },
      mom:  { color: () => C.gold },
      adam: { color: () => C.red }
    };
    let parts = [], minima = [], found = new Set(), iters = 0;
    function spawn(x, y, type) {
      parts.push({ x, y, type, vx: 0, vy: 0, m: [0, 0], v: [0, 0], t: 0, trail: [[x, y]], still: 0, done: false, life: 1 });
    }
    function step(p) {
      const [gx0, gy0] = grad(p.x, p.y);
      let dx = 0, dy = 0;
      p.t++; iters++;
      if (p.type === "sgd") {
        const n = 0.35 / (1 + p.t / 200);
        dx = -0.045 * (gx0 + gauss() * n); dy = -0.045 * (gy0 + gauss() * n);
      } else if (p.type === "mom") {
        p.vx = 0.93 * p.vx + gx0; p.vy = 0.93 * p.vy + gy0;
        dx = -0.0055 * p.vx; dy = -0.0055 * p.vy;
      } else {
        const b1 = 0.9, b2 = 0.999, lr = 0.022 / (1 + p.t / 260);
        p.m[0] = b1 * p.m[0] + (1 - b1) * gx0; p.m[1] = b1 * p.m[1] + (1 - b1) * gy0;
        p.v[0] = b2 * p.v[0] + (1 - b2) * gx0 * gx0; p.v[1] = b2 * p.v[1] + (1 - b2) * gy0 * gy0;
        const c1 = 1 - b1 ** p.t, c2 = 1 - b2 ** p.t;
        dx = -lr * (p.m[0] / c1) / (Math.sqrt(p.v[0] / c2) + 1e-8);
        dy = -lr * (p.m[1] / c1) / (Math.sqrt(p.v[1] / c2) + 1e-8);
      }
      p.x += dx; p.y += dy;
      p.trail.push([p.x, p.y]); if (p.trail.length > 160) p.trail.shift();
      p.still = Math.hypot(dx, dy) < 0.0012 ? p.still + 1 : 0;
      if (p.still > 30 || p.t > 1100) {
        p.done = true;
        const key = minima.findIndex((m) => Math.hypot(m.x - p.x, m.y - p.y) < 0.35);
        if (key < 0) minima.push({ x: p.x, y: p.y, born: performance.now() });
        else minima[key].born = performance.now();
        found.add(key < 0 ? minima.length - 1 : key);
      }
    }
    function randomStart() {
      const [x0] = toDom(W * 0.3, 0), [x1] = toDom(W, 0), [, y0] = toDom(0, 0), [, y1] = toDom(0, H);
      for (let i = 0; i < 20; i++) {
        const x = x0 + Math.random() * (x1 - x0), y = y0 + Math.random() * (y1 - y0);
        if (f(x, y) > fmin + (fmax - fmin) * 0.45) return [x, y];
      }
      return [x0 + Math.random() * (x1 - x0), y0 + Math.random() * (y1 - y0)];
    }

    let mouse = null;
    hero.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); mouse = [e.clientX - r.left, e.clientY - r.top]; });
    hero.addEventListener("pointerleave", () => (mouse = null));
    hero.addEventListener("click", (e) => {
      if (e.target.closest("a, button")) return;
      const r = cv.getBoundingClientRect();
      const [x, y] = toDom(e.clientX - r.left, e.clientY - r.top);
      ["sgd", "mom", "adam"].forEach((t) => spawn(x, y, t));
      if (reduceMotion) { settle(); draw(); }
    });

    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(base, 0, 0, W, H);
      const now = performance.now();

      // minima markers
      for (const m of minima) {
        const [px, py] = toPx(m.x, m.y), age = (now - m.born) / 1000;
        ctx.strokeStyle = rgba(C.text, 0.5); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(px, py, 6, 0, TAU); ctx.stroke();
        if (age < 1.6) {
          ctx.strokeStyle = rgba(C.red, 0.8 * (1 - age / 1.6));
          ctx.beginPath(); ctx.arc(px, py, 6 + age * 26, 0, TAU); ctx.stroke();
        }
        ctx.fillStyle = rgba(C.text, 0.55); ctx.font = "italic 13px Fraunces, serif";
        ctx.fillText("x*", px + 9, py - 8);
      }

      // trails
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (const p of parts) {
        const col = TYPES[p.type].color(), n = p.trail.length;
        for (let i = 1; i < n; i++) {
          const [ax, ay] = toPx(...p.trail[i - 1]), [bx, by] = toPx(...p.trail[i]);
          ctx.strokeStyle = rgba(col, (i / n) * 0.9 * p.life);
          ctx.lineWidth = 0.6 + (i / n) * 1.8;
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        }
        const [hx, hy] = toPx(p.x, p.y);
        ctx.fillStyle = rgba(col, 0.18 * p.life); ctx.beginPath(); ctx.arc(hx, hy, 9, 0, TAU); ctx.fill();
        ctx.fillStyle = rgba(col, p.life); ctx.beginPath(); ctx.arc(hx, hy, 3.2, 0, TAU); ctx.fill();
      }

      // gradient probe under the cursor
      if (mouse && !reduceMotion) {
        const [x, y] = toDom(...mouse), [gx, gy] = grad(x, y), gn = Math.hypot(gx, gy);
        const [mx, my] = mouse, L = Math.min(60, 20 + gn * 60);
        ctx.strokeStyle = rgba(C.text, 0.7); ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(mx, my, 4, 0, TAU); ctx.stroke();
        if (gn > 1e-4) {
          const ux = -gx / gn, uy = -gy / gn, ex = mx + ux * L, ey = my + uy * L;
          ctx.strokeStyle = rgba(C.red, 0.9);
          ctx.beginPath(); ctx.moveTo(mx + ux * 6, my + uy * 6); ctx.lineTo(ex, ey);
          ctx.lineTo(ex - ux * 7 - uy * 4, ey - uy * 7 + ux * 4); ctx.moveTo(ex, ey);
          ctx.lineTo(ex - ux * 7 + uy * 4, ey - uy * 7 - ux * 4); ctx.stroke();
        }
        ctx.font = "11px JetBrains Mono, monospace"; ctx.fillStyle = rgba(C.text, 0.75);
        ctx.fillText(`f = ${f(x, y).toFixed(3)}`, mx + 12, my + 22);
        ctx.fillStyle = rgba(C.text, 0.45);
        ctx.fillText(`‖∇f‖ = ${gn.toFixed(3)}`, mx + 12, my + 36);
      }
      stat.textContent = `minima found · ${found.size}   iterations · ${iters.toLocaleString()}`;
    }

    let spawnClock = 0;
    function tick(dt) {
      spawnClock += dt;
      if (spawnClock > 1600 && parts.filter((p) => !p.done).length < 5) {
        spawnClock = 0;
        const [x, y] = randomStart();
        spawn(x, y, ["sgd", "mom", "adam"][Math.floor(Math.random() * 3)]);
      }
      for (const p of parts) {
        if (!p.done) step(p);
        else p.life -= dt / 4200;
      }
      parts = parts.filter((p) => p.life > 0);
      draw();
    }
    function settle() { for (const p of parts) while (!p.done) step(p); }

    build();
    if (reduceMotion) {
      [[-0.5, -1.9, "sgd"], [4.6, -1.8, "mom"], [0.4, 0.4, "adam"], [3.5, 1.9, "adam"]].forEach(([x, y, t]) => spawn(x, y, t));
      settle(); draw();
    } else {
      for (let i = 0; i < 3; i++) { const [x, y] = randomStart(); spawn(x, y, ["sgd", "mom", "adam"][i]); }
      whenVisible(hero, tick);
    }
    let rt;
    addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { build(); draw(); }, 150); });
    themeListeners.push(() => { build(); draw(); });
    document.fonts && document.fonts.ready.then(() => draw());
  })();

  /* ═════════════ Research visuals ═════════════ */
  const visuals = {
    /* Projected primal–dual iterates on a polytope with elliptic level sets */
    primaldual(cv) {
      let ctx, W, H, base, path = [], k = 0, hold = 0, run = 0;
      const poly = [[0.16, 0.34], [0.52, 0.16], [0.80, 0.40], [0.68, 0.82], [0.26, 0.74]];
      const c = [0.93, 0.08], Q = [[2.4, 1.0], [1.0, 1.2]];
      const cons = poly.map((p, i) => {
        const q = poly[(i + 1) % poly.length];
        let n = [q[1] - p[1], -(q[0] - p[0])]; const L = Math.hypot(...n); n = [n[0] / L, n[1] / L];
        const cen = [0.48, 0.5];
        if (n[0] * (cen[0] - p[0]) + n[1] * (cen[1] - p[1]) > 0) n = [-n[0], -n[1]];
        return { n, b: n[0] * p[0] + n[1] * p[1] };
      });
      const fobj = (x, y) => { const dx = x - c[0], dy = y - c[1]; return 0.5 * (Q[0][0] * dx * dx + 2 * Q[0][1] * dx * dy + Q[1][1] * dy * dy); };
      function solve(start) {
        let [x, y] = start, lam = cons.map(() => 0), out = [[x, y]];
        for (let it = 0; it < 260; it++) {
          const dx = x - c[0], dy = y - c[1];
          let gx = Q[0][0] * dx + Q[0][1] * dy, gy = Q[1][0] * dx + Q[1][1] * dy;
          cons.forEach((cn, i) => { gx += lam[i] * cn.n[0]; gy += lam[i] * cn.n[1]; });
          x -= 0.07 * gx; y -= 0.07 * gy;
          cons.forEach((cn, i) => { lam[i] = Math.max(0, lam[i] + 0.9 * (cn.n[0] * x + cn.n[1] * y - cn.b)); });
          out.push([x, y]);
        }
        return out;
      }
      const P = (x, y) => [x * W, y * H];
      function build() {
        ({ ctx, w: W, h: H } = fitCanvas(cv));
        base = document.createElement("canvas"); base.width = cv.width; base.height = cv.height;
        const b = base.getContext("2d"); const d = cv.width / W; b.setTransform(d, 0, 0, d, 0, 0);
        const F = sampleField((px, py) => fobj(px / W, py / H), W, H, 4);
        for (let l = 1; l < 16; l++) {
          b.strokeStyle = rgba(C.text, l % 3 === 0 ? 0.14 : 0.07); b.lineWidth = 1;
          contour(b, F.V, F.cols, F.rows, 4, F.min + (F.max - F.min) * (l / 16) ** 2);
        }
        b.beginPath(); poly.forEach((p, i) => (i ? b.lineTo : b.moveTo).call(b, ...P(...p))); b.closePath();
        b.fillStyle = rgba(C.red, 0.08); b.fill();
        b.strokeStyle = rgba(C.red, 0.7); b.lineWidth = 1.4; b.stroke();
        b.fillStyle = rgba(C.text, 0.35); b.font = "italic 13px Fraunces, serif";
        b.fillText("𝒳", ...P(0.24, 0.66));
        b.fillText("∇f", ...P(0.86, 0.2));
      }
      function reset() {
        const starts = [[0.25, 0.55], [0.4, 0.68], [0.22, 0.42], [0.55, 0.62], [0.08, 0.9]];
        path = solve(starts[run++ % starts.length]); k = 0; hold = 0;
      }
      function draw() {
        ctx.clearRect(0, 0, W, H); ctx.drawImage(base, 0, 0, W, H);
        const n = Math.min(path.length, Math.floor(k));
        ctx.lineJoin = "round";
        for (let i = 1; i < n; i++) {
          ctx.strokeStyle = rgba(C.red, 0.25 + 0.75 * (i / n)); ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(...P(...path[i - 1])); ctx.lineTo(...P(...path[i])); ctx.stroke();
        }
        for (let i = 0; i < Math.min(n, 40); i += 3) { ctx.fillStyle = rgba(C.text, 0.5); ctx.beginPath(); ctx.arc(...P(...path[i]), 1.6, 0, TAU); ctx.fill(); }
        if (n > 0) {
          const [hx, hy] = P(...path[n - 1]);
          ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(hx, hy, 3.6, 0, TAU); ctx.fill();
          if (n >= path.length) {
            ctx.strokeStyle = rgba(C.red, 0.6); ctx.beginPath(); ctx.arc(hx, hy, 8 + Math.sin(hold / 200) * 2, 0, TAU); ctx.stroke();
            ctx.fillStyle = C.text; ctx.font = "italic 14px Fraunces, serif"; ctx.fillText("x*", hx + 10, hy - 8);
          }
        }
        ctx.font = "11px JetBrains Mono, monospace"; ctx.fillStyle = rgba(C.text, 0.4);
        ctx.fillText(`k = ${String(Math.min(n, path.length - 1)).padStart(3, "0")}`, W - 62, 20);
      }
      build(); reset();
      if (reduceMotion) { k = path.length; draw(); }
      else whenVisible(cv, (dt) => { if (k < path.length) k += dt / 22; else if ((hold += dt) > 2200) reset(); draw(); });
      return () => { build(); draw(); };
    },

    /* Reverse diffusion: Gaussian noise → swiss roll / nabla, and back */
    diffusion(cv) {
      let ctx, W, H, t = 1, phase = 0, clock = 0, shape = 0, pts = [], eps = [];
      const N = 520;
      const shapes = [
        () => { const a = 1.5 * Math.PI * (1 + 2 * Math.random()); return [a * Math.cos(a) / 14 + gauss() * 0.02, a * Math.sin(a) / 14 + gauss() * 0.02]; },
        () => { // ∇ outline
          const V = [[-0.85, -0.7], [0.85, -0.7], [0, 0.8]], e = Math.floor(Math.random() * 3), u = Math.random();
          const a = V[e], b = V[(e + 1) % 3]; return [a[0] + (b[0] - a[0]) * u + gauss() * 0.03, a[1] + (b[1] - a[1]) * u + gauss() * 0.03];
        },
        () => { // two moons
          const up = Math.random() < 0.5, a = Math.PI * Math.random();
          return up ? [Math.cos(a) * 0.7 - 0.3 + gauss() * 0.04, -Math.sin(a) * 0.7 + 0.15 + gauss() * 0.04]
                    : [0.3 - Math.cos(a) * 0.7 + gauss() * 0.04, Math.sin(a) * 0.7 - 0.15 + gauss() * 0.04];
        }
      ];
      function resample() { pts = Array.from({ length: N }, shapes[shape % shapes.length]); eps = Array.from({ length: N }, () => [gauss(), gauss()]); }
      function build() { ({ ctx, w: W, h: H } = fitCanvas(cv)); }
      function draw() {
        ctx.clearRect(0, 0, W, H);
        const S = Math.min(W, H) * 0.36, cx = W / 2, cy = H / 2;
        // faint isotropic Gaussian rings
        ctx.strokeStyle = rgba(C.text, 0.06);
        for (let r = 1; r <= 3; r++) { ctx.beginPath(); ctx.arc(cx, cy, r * S * 0.62 * Math.max(0.15, t), 0, TAU); ctx.stroke(); }
        const ab = Math.cos((Math.PI / 2) * t) ** 2, sa = Math.sqrt(ab), sn = Math.sqrt(1 - ab) * 0.62;
        for (let i = 0; i < N; i++) {
          const x = cx + S * (sa * pts[i][0] + sn * eps[i][0]), y = cy + S * (sa * pts[i][1] + sn * eps[i][1]);
          ctx.fillStyle = i % 7 === 0 ? rgba(C.red, 0.85) : rgba(C.gold, 0.35 + 0.55 * (1 - t));
          ctx.fillRect(x - 1.1, y - 1.1, 2.2, 2.2);
        }
        ctx.font = "11px JetBrains Mono, monospace"; ctx.fillStyle = rgba(C.text, 0.4);
        ctx.fillText(`t = ${t.toFixed(2)}`, W - 66, 20);
        ctx.fillStyle = rgba(C.gold, 0.8); ctx.fillRect(14, 14, (W - 100) * (1 - t), 2);
        ctx.fillStyle = rgba(C.text, 0.1); ctx.fillRect(14 + (W - 100) * (1 - t), 14, (W - 100) * t, 2);
      }
      build(); resample();
      if (reduceMotion) { t = 0; draw(); }
      else whenVisible(cv, (dt) => {
        clock += dt;
        if (phase === 0) { t = 1 - ease(Math.min(1, clock / 3400)); if (clock > 3400) { phase = 1; clock = 0; } }
        else if (phase === 1) { t = 0; if (clock > 1600) { phase = 2; clock = 0; } }
        else { t = ease(Math.min(1, clock / 1400)); if (clock > 1400) { phase = 0; clock = 0; shape++; resample(); } }
        draw();
      });
      return () => { build(); draw(); };
    },

    /* A small power network with energy packets flowing from generators */
    grid(cv) {
      let ctx, W, H, nodes = [], edges = [], adj = [], packets = [], clock = 0;
      const r = rng(7);
      function layout() {
        nodes = []; edges = []; adj = [];
        const cols = W > 520 ? 7 : 5, rows = 4;
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
          nodes.push({ x: (i + 0.5 + (r() - 0.5) * 0.6) / cols * W, y: (j + 0.5 + (r() - 0.5) * 0.6) / rows * H, gen: false, flash: 0 });
        }
        const gens = [1, cols + 4, 2 * cols + 1, 3 * cols + cols - 2].filter((g) => g < nodes.length);
        gens.forEach((g) => (nodes[g].gen = true));
        nodes.forEach(() => adj.push([]));
        const link = (a, b) => { if (a === b || adj[a].includes(b)) return; edges.push([a, b]); adj[a].push(b); adj[b].push(a); };
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
          const k = j * cols + i;
          if (i < cols - 1) link(k, k + 1);
          if (j < rows - 1 && r() < 0.7) link(k, k + cols);
          if (i < cols - 1 && j < rows - 1 && r() < 0.25) link(k, k + cols + 1);
        }
      }
      function build() { ({ ctx, w: W, h: H } = fitCanvas(cv)); layout(); packets = []; }
      function emit() {
        const gens = nodes.map((n, i) => (n.gen ? i : -1)).filter((i) => i >= 0);
        const from = gens[Math.floor(Math.random() * gens.length)], to = adj[from][Math.floor(Math.random() * adj[from].length)];
        packets.push({ from, to, u: 0, hops: 0, prev: -1, speed: 0.0011 + Math.random() * 0.0008 });
      }
      function draw() {
        ctx.clearRect(0, 0, W, H);
        ctx.lineWidth = 1;
        for (const [a, b] of edges) {
          ctx.strokeStyle = rgba(C.text, 0.1);
          ctx.beginPath(); ctx.moveTo(nodes[a].x, nodes[a].y); ctx.lineTo(nodes[b].x, nodes[b].y); ctx.stroke();
        }
        for (const p of packets) {
          const A = nodes[p.from], B = nodes[p.to];
          const x = A.x + (B.x - A.x) * p.u, y = A.y + (B.y - A.y) * p.u;
          const u0 = Math.max(0, p.u - 0.35), tx = A.x + (B.x - A.x) * u0, ty = A.y + (B.y - A.y) * u0;
          const g = ctx.createLinearGradient(tx, ty, x, y);
          g.addColorStop(0, rgba(C.teal, 0)); g.addColorStop(1, rgba(C.teal, 0.9));
          ctx.strokeStyle = g; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
          ctx.fillStyle = C.teal; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TAU); ctx.fill();
        }
        for (const n of nodes) {
          const col = n.gen ? C.gold : C.teal;
          if (n.flash > 0) { ctx.strokeStyle = rgba(col, n.flash * 0.6); ctx.beginPath(); ctx.arc(n.x, n.y, 6 + (1 - n.flash) * 12, 0, TAU); ctx.stroke(); }
          ctx.fillStyle = C.bg2 || C.bg; ctx.strokeStyle = rgba(col, n.gen ? 0.95 : 0.6); ctx.lineWidth = n.gen ? 1.6 : 1.1;
          ctx.beginPath(); ctx.arc(n.x, n.y, n.gen ? 6 : 3.6, 0, TAU); ctx.fill(); ctx.stroke();
          if (n.gen) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(n.x, n.y, 2.2, 0, TAU); ctx.fill(); }
        }
      }
      function tick(dt) {
        clock += dt;
        if (clock > 260 && packets.length < 26) { clock = 0; emit(); }
        for (const p of packets) {
          const A = nodes[p.from], B = nodes[p.to], len = Math.hypot(B.x - A.x, B.y - A.y) || 1;
          p.u += (p.speed * dt * 200) / len;
          if (p.u >= 1) {
            nodes[p.to].flash = 1; p.hops++;
            const opts = adj[p.to].filter((q) => q !== p.from);
            if (!opts.length || p.hops > 5) { p.dead = true; continue; }
            p.from = p.to; p.to = opts[Math.floor(Math.random() * opts.length)]; p.u = 0;
          }
        }
        packets = packets.filter((p) => !p.dead);
        nodes.forEach((n) => (n.flash = Math.max(0, n.flash - dt / 700)));
        draw();
      }
      build();
      if (reduceMotion) { for (let i = 0; i < 14; i++) { emit(); packets[i].u = Math.random(); } draw(); }
      else whenVisible(cv, tick);
      return () => { build(); draw(); };
    }
  };
  const visRebuild = [];
  $$("canvas[data-vis]").forEach((cv) => { const v = visuals[cv.dataset.vis]; if (v) visRebuild.push(v(cv)); });
  let vr;
  addEventListener("resize", () => { clearTimeout(vr); vr = setTimeout(() => visRebuild.forEach((f) => f()), 180); });
  themeListeners.push(() => visRebuild.forEach((f) => f()));

  /* ═════════════ Avatars: every member gets a personal landscape ═════════════ */
  function paintAvatars() {
    $$(".avatar[data-seed]").forEach((el) => {
      let cv = el.querySelector("canvas");
      if (!cv) { cv = document.createElement("canvas"); el.appendChild(cv); }
      const { ctx, w, h } = fitCanvas(cv), r = rng(Number(el.dataset.seed) * 9973);
      const hues = [C.red, C.gold, C.teal, C.violet], hue = hues[Math.floor(r() * hues.length)];
      const wells = Array.from({ length: 3 }, () => [r() * w, r() * h, 0.6 + r(), (0.18 + r() * 0.2) * w]);
      const fn = (x, y) => wells.reduce((v, [cx, cy, a, s]) => v - a * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * s * s)), 0);
      const F = sampleField(fn, w, h, 2);
      ctx.fillStyle = C.bg2; ctx.fillRect(0, 0, w, h);
      for (let l = 1; l < 10; l++) {
        ctx.strokeStyle = l < 4 ? rgba(hue, 0.8) : rgba(C.text, 0.18); ctx.lineWidth = 1;
        contour(ctx, F.V, F.cols, F.rows, 2, F.min + (F.max - F.min) * (l / 10));
      }
      const deepest = wells.reduce((a, b) => (b[2] > a[2] ? b : a));
      ctx.fillStyle = hue; ctx.beginPath(); ctx.arc(deepest[0], deepest[1], 3, 0, TAU); ctx.fill();
    });
  }
  paintAvatars();
  themeListeners.push(paintAvatars);

  /* ═════════════ Join: particles spiralling into x* ═════════════ */
  (function attractor() {
    const cv = $("#attractor"); if (!cv) return;
    let ctx, W, H, ps = [], mouse = [0, 0], cur = [0, 0];
    const N = 320;
    const born = () => ({ a: Math.random() * TAU, r: 0.55 + Math.random() * 0.75, w: 0.5 + Math.random() * 0.8, c: Math.random() < 0.18 });
    function build() { ({ ctx, w: W, h: H } = fitCanvas(cv)); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); ps = Array.from({ length: N }, born); }
    cv.parentElement.addEventListener("pointermove", (e) => {
      const r = cv.getBoundingClientRect(); mouse = [(e.clientX - r.left) / W - 0.5, (e.clientY - r.top) / H - 0.5];
    });
    function frame(dt) {
      cur[0] += (mouse[0] - cur[0]) * 0.04; cur[1] += (mouse[1] - cur[1]) * 0.04;
      ctx.fillStyle = rgba(C.bg, 0.12); ctx.fillRect(0, 0, W, H);
      const cx = W / 2 + cur[0] * 60, cy = H / 2 + cur[1] * 40, R = Math.max(W, H) * 0.55;
      for (const p of ps) {
        const x0 = cx + Math.cos(p.a) * p.r * R, y0 = cy + Math.sin(p.a) * p.r * R * 0.62;
        p.a += (0.0009 * dt * p.w) / Math.max(0.08, p.r);
        p.r *= 1 - 0.00032 * dt * p.w;
        const x1 = cx + Math.cos(p.a) * p.r * R, y1 = cy + Math.sin(p.a) * p.r * R * 0.62;
        ctx.strokeStyle = p.c ? rgba(C.red, 0.7) : rgba(C.text, 0.22 + 0.4 * (1 - p.r));
        ctx.lineWidth = p.c ? 1.4 : 1;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        if (p.r < 0.025) Object.assign(p, born());
      }
      ctx.strokeStyle = rgba(C.red, 0.5);
      for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.ellipse(cx, cy, 10 * k, 6.2 * k, 0, 0, TAU); ctx.stroke(); }
      ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(cx, cy, 3, 0, TAU); ctx.fill();
    }
    build();
    if (reduceMotion) { for (let i = 0; i < 120; i++) frame(16); }
    else whenVisible(cv, frame);
    let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(build, 200); });
    themeListeners.push(build);
  })();

  /* ═════════════ Scroll progress as a convergence curve ═════════════ */
  (function converge() {
    const box = $("#converge"), curve = $("#cvCurve"), done = $("#cvDone"), dot = $("#cvDot");
    const K = 100, r = rng(42);
    const pts = Array.from({ length: K + 1 }, (_, k) => {
      const L = 0.94 * Math.exp(-k / 17) + 0.04 + (r() - 0.5) * 0.12 * Math.exp(-k / 28);
      return [2 + 44 * Math.min(1, Math.max(0, L)), k * 2.2];
    });
    const d = (n) => pts.slice(0, n + 1).map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("");
    curve.setAttribute("d", d(K));
    const kEl = $("#cvK"), sEl = $("#cvSec"), hero = $("#hero");
    function update() {
      const max = document.documentElement.scrollHeight - innerHeight;
      const prog = Math.min(1, Math.max(0, scrollY / max)), k = Math.round(prog * K);
      done.setAttribute("d", d(k));
      dot.setAttribute("cx", pts[k][0]); dot.setAttribute("cy", pts[k][1]);
      kEl.textContent = `k=${String(k).padStart(3, "0")}`;
      let label = "hero";
      for (const s of sections) if (s.getBoundingClientRect().top < innerHeight * 0.5) label = s.dataset.label;
      sEl.textContent = label;
      box.classList.toggle("show", scrollY > hero.offsetHeight * 0.6);
    }
    box.addEventListener("click", (e) => {
      const r = box.querySelector("svg").getBoundingClientRect(), frac = (e.clientY - r.top) / r.height;
      scrollTo({ top: Math.max(0, Math.min(1, frac)) * (document.documentElement.scrollHeight - innerHeight), behavior: "smooth" });
    });
    addEventListener("scroll", update, { passive: true }); addEventListener("resize", update); update();
  })();
})();
