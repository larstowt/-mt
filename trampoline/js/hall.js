// Klubhallen: hal med rigtigt perspektiv, FIG-trampolin og en springer med krop, hænder, fødder og ansigt.
// Spillets plan er z = 0. z > 0 ligger længere væk, z < 0 nærmere kameraet. Mål i meter, y = 0 er dugen.
(function (G) {
  'use strict';
  const TR = G.TR;
  const B = TR.Body, I = B.IDX, BED = TR.BED;
  const TAU = Math.PI * 2, F = BED.floor;
  const DIST = 14; // afstand fra kameraet til springeren
  const ROOM = { x: 14, back: 11, near: -8.5, top: 9.2 };
  const WALL_H = ROOM.top - F;

  // ---------- Hjælpere ----------
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const css = (c, a) => (a == null ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
  const lerp = TR.lerp, clamp = TR.clamp;
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }

  // Perspektiv oven på spillets kamera: i z = 0 er det præcis cam.sx/cam.sy.
  function view(cam) {
    const eye = cam.bottom + 3.1, ey = cam.sy(eye), cx = cam.sx(0), ppm = cam.ppm;
    const f = (z) => DIST / (DIST + z);
    return {
      cam, eye, ey, cx, ppm, f,
      X: (x, z) => cx + x * ppm * f(z),
      Y: (y, z) => ey - (y - eye) * ppm * f(z),
      // Kamera til en figur, der står i dybden z
      at: (x0, z) => ({ ppm: ppm * f(z), sx: (x) => cx + (x + x0) * ppm * f(z), sy: (y) => ey - (y - eye) * ppm * f(z) }),
    };
  }
  function quad(ctx, v, pts) {
    ctx.beginPath();
    pts.forEach(([x, y, z], i) => (i ? ctx.lineTo(v.X(x, z), v.Y(y, z)) : ctx.moveTo(v.X(x, z), v.Y(y, z))));
    ctx.closePath();
  }
  // Kasse med synlig top, forside og den side, der vender ind mod midten
  function box(ctx, v, x0, x1, y0, y1, z0, z1, top, front, side) {
    const sx = x0 > 0 ? x0 : x1 < 0 ? x1 : null;
    if (sx != null) { quad(ctx, v, [[sx, y0, z0], [sx, y1, z0], [sx, y1, z1], [sx, y0, z1]]); ctx.fillStyle = side; ctx.fill(); }
    if (v.eye > y1) { quad(ctx, v, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]); ctx.fillStyle = top; ctx.fill(); }
    const a = v.Y(y1, z0), b = v.Y(y0, z0), l = v.X(x0, z0), r = v.X(x1, z0);
    if (Array.isArray(front)) { const g = ctx.createLinearGradient(0, a, 0, b); front.forEach((c, i) => g.addColorStop(i / (front.length - 1), c)); front = g; }
    ctx.fillStyle = front; ctx.fillRect(l, a, r - l, b - a);
  }
  function softEllipse(ctx, x, y, rx, ry, alpha) {
    if (rx < 0.5 || ry < 0.5) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(20,12,8,${alpha})`); g.addColorStop(0.55, `rgba(20,12,8,${alpha * 0.6})`); g.addColorStop(1, 'rgba(20,12,8,0)');
    ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  }

  // ---------- Teksturer (tegnes én gang) ----------
  const WINDOWS = [-10.4, -5.2, 0, 5.2, 10.4];
  const WIN = { w: 3.6, y0: 6.5, y1: 8.9 }; // højder over gulvet
  let tex = null;

  function wallTexture() {
    const T = 72, w = ROOM.x * 2 * T, h = WALL_H * T, c = canvas(w, h), o = c.getContext('2d'), r = rng(4);
    const X = (x) => (x + ROOM.x) * T, Y = (y) => (WALL_H - y) * T;
    const rect = (x, y, ww, hh, col) => { o.fillStyle = col; o.fillRect(X(x), Y(y + hh), ww * T, hh * T); };
    // Malede mursten
    let g = o.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#5d7382'); g.addColorStop(0.45, '#7890a0'); g.addColorStop(1, '#6d8494');
    o.fillStyle = g; o.fillRect(0, 0, w, h);
    const bh = 0.2, bw = 0.5;
    for (let j = 0; j * bh < WALL_H; j++) for (let i = -1; i * bw < ROOM.x * 2; i++) {
      const x = -ROOM.x + i * bw + (j % 2) * bw / 2, k = r();
      rect(x, j * bh, bw, bh, k > 0.5 ? `rgba(255,255,255,${(k - 0.5) * 0.09})` : `rgba(10,25,40,${(0.5 - k) * 0.11})`);
      rect(x, j * bh, bw, 0.014, 'rgba(25,42,56,.28)'); rect(x, j * bh, 0.014, bh, 'rgba(25,42,56,.2)');
    }
    // Klubfarver som bånd rundt i hallen
    rect(-ROOM.x, 3.0, ROOM.x * 2, 0.34, '#1d4f9e'); rect(-ROOM.x, 3.4, ROOM.x * 2, 0.08, '#f0b93a');
    // Vinduer med himmel, trætoppe og sprosser
    for (const x of WINDOWS) {
      const x0 = x - WIN.w / 2, hh = WIN.y1 - WIN.y0;
      rect(x0 - 0.14, WIN.y0 - 0.14, WIN.w + 0.28, hh + 0.28, '#34434f');
      g = o.createLinearGradient(0, Y(WIN.y1), 0, Y(WIN.y0));
      g.addColorStop(0, '#79a9cf'); g.addColorStop(0.7, '#b3d0de'); g.addColorStop(1, '#d9dccb');
      o.fillStyle = g; o.fillRect(X(x0), Y(WIN.y1), WIN.w * T, hh * T);
      o.save(); o.beginPath(); o.rect(X(x0), Y(WIN.y1), WIN.w * T, hh * T); o.clip();
      for (let k = 0; k < 26; k++) {
        o.fillStyle = `rgba(${70 + r() * 40},${105 + r() * 35},${80 + r() * 20},.5)`;
        o.beginPath(); o.arc(X(x0 + r() * WIN.w), Y(WIN.y0 + r() * 0.5), (0.2 + r() * 0.3) * T, 0, TAU); o.fill();
      }
      o.restore();
      for (let k = 1; k < 4; k++) rect(x0 + (WIN.w * k) / 4 - 0.035, WIN.y0, 0.07, hh, '#43535f');
      rect(x0, WIN.y0 + hh * 0.62, WIN.w, 0.06, '#43535f');
      rect(x0 - 0.24, WIN.y0 - 0.24, WIN.w + 0.48, 0.12, '#a9b8c1');
    }
    // Træpanel forneden
    for (let i = 0; i < (ROOM.x * 2) / 0.14; i++) {
      const k = r(), x = -ROOM.x + i * 0.14;
      rect(x, 0, 0.14, 2.7, css(mix(hex('#94663c'), hex('#b98654'), k)));
      rect(x, 0, 0.018, 2.7, 'rgba(50,26,10,.5)');
      if (k > 0.6) rect(x + 0.05, r() * 1.8, 0.012, 0.4 + r() * 0.6, 'rgba(70,38,14,.18)');
    }
    rect(-ROOM.x, 2.7, ROOM.x * 2, 0.09, '#c99a66'); rect(-ROOM.x, 2.64, ROOM.x * 2, 0.06, 'rgba(40,20,8,.45)');
    rect(-ROOM.x, 0, ROOM.x * 2, 0.16, '#4a3323');
    // Ribber
    for (const base of [-12.6, -11.65, -10.7, 9.8, 10.75, 11.7]) {
      rect(base + 0.05, 0.05, 0.98, 2.65, 'rgba(35,18,6,.35)');
      for (let k = 0; k < 14; k++) {
        const y = 0.25 + k * 0.172;
        rect(base, y - 0.035, 0.92, 0.03, 'rgba(40,20,8,.55)'); rect(base, y, 0.92, 0.045, '#e2b67c');
      }
      for (const q of [0, 0.86]) { rect(base + q, 0.02, 0.08, 2.68, '#c08a50'); rect(base + q, 0.02, 0.02, 2.68, '#e6bd88'); }
    }
    // Hallens navn på muren
    o.font = `900 ${1.02 * T}px 'Arial Black', Impact, system-ui, sans-serif`; o.textAlign = 'center'; o.textBaseline = 'middle';
    o.fillStyle = 'rgba(190,212,224,.3)'; o.fillText('KLUBHALLEN', X(0.03), Y(4.74));
    o.fillStyle = '#2f5578'; o.fillText('KLUBHALLEN', X(0), Y(4.78));
    // Bannere
    const banner = (x, a, b, draw) => {
      rect(x - 0.52, 3.72, 1.1, 2.38, 'rgba(12,25,38,.3)'); rect(x - 0.55, 3.78, 1.1, 2.36, a);
      rect(x - 0.55, 3.78, 1.1, 0.3, b); rect(x - 0.6, 6.1, 1.2, 0.07, '#d8dde0'); draw(x);
    };
    const star = (x, y, rad, col) => { o.fillStyle = col; o.beginPath(); for (let k = 0; k < 10; k++) { const q = (k % 2 ? 0.42 : 1) * rad * T, an = -Math.PI / 2 + (k * Math.PI) / 5; o.lineTo(X(x) + Math.cos(an) * q, Y(y) + Math.sin(an) * q); } o.fill(); };
    banner(-7.6, '#a92f38', '#e9e4da', (x) => star(x, 5.1, 0.36, '#f2c14e'));
    banner(-6.2, '#1d4f9e', '#f0b93a', (x) => star(x, 5.1, 0.36, '#eef2f5'));
    banner(6.2, '#1d4f9e', '#f0b93a', (x) => star(x, 5.1, 0.36, '#eef2f5'));
    // Dannebrog
    rect(7.0, 4.02, 2.2, 1.66, 'rgba(12,25,38,.3)'); rect(6.95, 4.08, 2.2, 1.66, '#b52c36');
    rect(7.55, 4.08, 0.24, 1.66, '#eceae4'); rect(6.95, 4.79, 2.2, 0.24, '#eceae4');
    // Ur
    o.fillStyle = '#26343f'; o.beginPath(); o.arc(X(-4.2), Y(5.0), 0.42 * T, 0, TAU); o.fill();
    o.fillStyle = '#e9edee'; o.beginPath(); o.arc(X(-4.2), Y(5.0), 0.36 * T, 0, TAU); o.fill();
    o.strokeStyle = '#26343f'; o.lineCap = 'round'; o.lineWidth = 0.05 * T;
    o.beginPath(); o.moveTo(X(-4.2), Y(5.24)); o.lineTo(X(-4.2), Y(5)); o.lineTo(X(-4.02), Y(4.92)); o.stroke();
    // Dør
    rect(6.5, 0, 1.9, 2.35, '#3a4a55'); rect(6.58, 0, 0.84, 2.27, '#5a7180'); rect(7.48, 0, 0.84, 2.27, '#5a7180');
    rect(6.76, 1.2, 0.48, 0.8, '#a9c3cf'); rect(7.66, 1.2, 0.48, 0.8, '#a9c3cf');
    rect(7.05, 2.42, 0.8, 0.24, '#2f9e63');
    // Bænk med tilskuere
    const cols = ['#b8474f', '#e0a93d', '#3a6fb0', '#e6e6e2', '#3f8f74', '#584a7c', '#d1743e'];
    const skins = ['#d9a077', '#efc09a', '#9c6845', '#e2ae86'], hairs = ['#3a2718', '#1d1613', '#b58a4c', '#6d4325'];
    rect(-5.4, 0, 9.6, 0.42, 'rgba(30,15,5,.42)');
    for (let i = 0; i < 11; i++) {
      const x = -4.95 + i * 0.86 + (r() - 0.5) * 0.24, tall = 0.92 + r() * 0.14, sk = skins[i % 4], leg = i % 3 ? '#2b3647' : '#59616d';
      if (i === 6) continue;
      o.lineCap = 'round'; o.lineJoin = 'round';
      o.strokeStyle = leg; o.lineWidth = 0.15 * T;
      for (const q of [-0.1, 0.1]) { o.beginPath(); o.moveTo(X(x + q), Y(0.5)); o.lineTo(X(x + q * 1.4), Y(0.42)); o.lineTo(X(x + q * 1.4), Y(0.08)); o.stroke(); }
      o.fillStyle = cols[i % cols.length]; o.beginPath(); o.roundRect(X(x - 0.21), Y(0.4 + 0.62 * tall), 0.42 * T, 0.6 * tall * T, [0.17 * T, 0.17 * T, 0.05 * T, 0.05 * T]); o.fill();
      o.strokeStyle = cols[i % cols.length]; o.lineWidth = 0.11 * T;
      for (const q of [-1, 1]) { o.beginPath(); o.moveTo(X(x + q * 0.18), Y(0.9 * tall)); o.lineTo(X(x + q * 0.25), Y(0.66)); o.lineTo(X(x + q * 0.12), Y(0.52)); o.stroke(); }
      o.fillStyle = sk; o.fillRect(X(x - 0.05), Y(1.12 * tall), 0.1 * T, 0.14 * T);
      o.beginPath(); o.ellipse(X(x), Y(1.21 * tall), 0.098 * T, 0.125 * T, 0, 0, TAU); o.fill();
      o.fillStyle = hairs[(i * 3 + 1) % 4]; o.beginPath(); o.ellipse(X(x), Y(1.25 * tall), 0.108 * T, 0.1 * T, 0, Math.PI, TAU); o.fill();
    }
    rect(-5.4, 0.36, 9.6, 0.09, '#d3a368'); for (const x of [-5.1, -0.7, 3.8]) rect(x, 0, 0.12, 0.36, '#5b4330');
    // Lys: lyskegler ovenfra og mørkere hjørner
    o.globalCompositeOperation = 'soft-light';
    for (const x of [-9, -3, 3, 9]) { g = o.createRadialGradient(X(x), Y(8.6), 0, X(x), Y(6.4), 6 * T); g.addColorStop(0, 'rgba(255,240,205,.75)'); g.addColorStop(1, 'rgba(255,240,205,0)'); o.fillStyle = g; o.fillRect(0, 0, w, h); }
    o.globalCompositeOperation = 'source-over';
    g = o.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(12,18,30,.5)'); g.addColorStop(0.22, 'rgba(12,18,30,0)'); g.addColorStop(0.78, 'rgba(12,18,30,0)'); g.addColorStop(1, 'rgba(12,18,30,.5)');
    o.fillStyle = g; o.fillRect(0, 0, w, h);
    g = o.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(12,18,30,.45)'); g.addColorStop(0.2, 'rgba(12,18,30,.04)'); g.addColorStop(0.85, 'rgba(12,18,30,.05)'); g.addColorStop(1, 'rgba(12,18,30,.35)');
    o.fillStyle = g; o.fillRect(0, 0, w, h);
    // Let dis og dybdeuskarphed, så springeren står skarpt foran
    o.fillStyle = 'rgba(120,140,155,.12)'; o.fillRect(0, 0, w, h);
    const small = canvas(w * 0.55, h * 0.55), s = small.getContext('2d'); s.imageSmoothingQuality = 'high'; s.drawImage(c, 0, 0, small.width, small.height);
    // Meget lille udgave = sløret spejling i gulvet
    const mirror = canvas(w / 14, h / 9), m = mirror.getContext('2d'); m.imageSmoothingQuality = 'high'; m.drawImage(small, 0, 0, mirror.width, mirror.height);
    return { wall: small, mirror };
  }

  function floorTexture() {
    const T = 52, w = ROOM.x * 2 * T, L = ROOM.back - ROOM.near, h = L * T, c = canvas(w, h), o = c.getContext('2d'), r = rng(21);
    const X = (x) => (x + ROOM.x) * T, Z = (z) => (ROOM.back - z) * T;
    // Stavgulv på langs af hallen
    const a = hex('#b57a43'), b = hex('#d9a468');
    for (let j = 0; j * 0.15 < L; j++) {
      let x = -r() * 2.4 * T;
      while (x < w) {
        const len = (1.4 + r() * 1.4) * T, y = j * 0.15 * T;
        o.fillStyle = css(mix(a, b, r())); o.fillRect(x, y, len, 0.15 * T + 1);
        o.fillStyle = 'rgba(75,38,12,.35)'; o.fillRect(x, y, 1.2, 0.15 * T);
        o.fillStyle = 'rgba(75,38,12,.13)'; o.fillRect(x + len * r() * 0.5, y + 2 + r() * 4, len * 0.4, 1);
        x += len;
      }
      o.fillStyle = 'rgba(75,38,12,.3)'; o.fillRect(0, j * 0.15 * T, w, 1);
    }
    // Banestreger
    const line = (x0, z0, x1, z1, col) => { o.fillStyle = col; o.fillRect(X(Math.min(x0, x1)), Z(Math.max(z0, z1)), Math.max(3.5, Math.abs(x1 - x0) * T), Math.max(3.5, Math.abs(z1 - z0) * T)); };
    line(-12.5, 9.2, 12.5, 9.27, '#e9ece8'); line(-12.5, -6, -12.43, 9.2, '#e9ece8'); line(12.5, -6, 12.57, 9.2, '#e9ece8'); line(-12.5, -3, 12.5, -2.93, '#e9ece8');
    line(-10, 7.6, 10, 7.67, '#23569f'); line(-10, -5, -9.93, 7.6, '#23569f'); line(10, -5, 10.07, 7.6, '#23569f');
    line(-ROOM.x, 4.4, ROOM.x, 4.46, '#b8323c');
    o.strokeStyle = '#e9ece8'; o.lineWidth = 0.07 * T;
    for (const s of [-1, 1]) { o.beginPath(); o.arc(X(s * 12.5), Z(2.5), 4 * T, 0, TAU); o.stroke(); }
    // Solpletter fra vinduerne
    o.globalCompositeOperation = 'soft-light';
    for (const x of WINDOWS) for (let k = 0; k < 4; k++) {
      const x0 = x - WIN.w / 2 + (k * WIN.w) / 4 + 0.05, x1 = x0 + WIN.w / 4 - 0.1, sh = 2.6;
      o.fillStyle = 'rgba(255,244,205,.6)'; o.beginPath();
      o.moveTo(X(x0 + sh), Z(5.6)); o.lineTo(X(x1 + sh), Z(5.6)); o.lineTo(X(x1 + sh + 1.1), Z(3)); o.lineTo(X(x0 + sh + 1.1), Z(3)); o.fill();
    }
    o.globalCompositeOperation = 'source-over';
    let g = o.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(25,12,5,.5)'); g.addColorStop(0.1, 'rgba(25,12,5,.18)'); g.addColorStop(0.6, 'rgba(25,12,5,0)'); g.addColorStop(1, 'rgba(25,12,5,.35)');
    o.fillStyle = g; o.fillRect(0, 0, w, h);
    g = o.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(20,10,5,.55)'); g.addColorStop(0.25, 'rgba(20,10,5,0)'); g.addColorStop(0.75, 'rgba(20,10,5,0)'); g.addColorStop(1, 'rgba(20,10,5,.55)');
    o.fillStyle = g; o.fillRect(0, 0, w, h);
    return { c, T };
  }

  // ---------- Hallen ----------
  function room(ctx, v) {
    const { cam } = v, { W, H } = cam, R = ROOM;
    if (!tex) tex = { ...wallTexture(), floor: floorTexture() };
    const wl = v.X(-R.x, R.back), wr = v.X(R.x, R.back), wt = v.Y(R.top, R.back), wb = v.Y(F, R.back);
    ctx.fillStyle = '#2b3742'; ctx.fillRect(0, 0, W, H);
    ceiling(ctx, v, wt);
    // Sidevægge
    for (const s of [-1, 1]) {
      const x = s * R.x, xa = v.X(x, R.back), xb = v.X(x, R.near);
      if (s < 0 ? xa < 0 : xa > W) continue;
      const g = ctx.createLinearGradient(xa, 0, lerp(xa, xb, 0.25), 0); g.addColorStop(0, '#4d606e'); g.addColorStop(1, '#6b8190');
      quad(ctx, v, [[x, F, R.back], [x, R.top, R.back], [x, R.top, R.near], [x, F, R.near]]); ctx.fillStyle = g; ctx.fill();
      quad(ctx, v, [[x, F, R.back], [x, F + 2.7, R.back], [x, F + 2.7, R.near], [x, F, R.near]]); ctx.fillStyle = '#7d5532'; ctx.fill();
      quad(ctx, v, [[x, F + 3, R.back], [x, F + 3.34, R.back], [x, F + 3.34, R.near], [x, F + 3, R.near]]); ctx.fillStyle = '#1a4484'; ctx.fill();
      for (let z = 8.5; z > R.near; z -= 3) { quad(ctx, v, [[x, F, z], [x, R.top, z], [x, R.top, z - 0.35], [x, F, z - 0.35]]); ctx.fillStyle = '#8d9ba4'; ctx.fill(); }
    }
    ctx.imageSmoothingQuality = 'low'; // teksturerne vises tæt på 1:1, og det er langt hurtigere
    ctx.drawImage(tex.wall, wl, wt, wr - wl, wb - wt);
    // Gulvet i smalle striber (perspektiv)
    const { c, T } = tex.floor, k = (v.eye - F) * v.ppm, STEP = 2;
    for (let y = Math.max(0, wb); y < H; y += STEP) {
      const f0 = (y - v.ey) / k, f1 = (y + STEP - v.ey) / k;
      const z0 = DIST / f0 - DIST, z1 = DIST / f1 - DIST;
      const v0 = clamp((R.back - z0) * T, 0, c.height - 1), vh = clamp((z0 - z1) * T, 0.5, c.height - v0);
      const hw = R.x * v.ppm * (f0 + f1) / 2;
      ctx.drawImage(c, 0, v0, c.width, vh, v.cx - hw, y, hw * 2, STEP + 0.6);
    }
    // Spejling af væggen i det blanke gulv
    if (wb < H) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, wb, W, H - wb); ctx.clip();
      ctx.globalAlpha = 0.2; ctx.translate(0, wb * 2); ctx.scale(1, -1); ctx.drawImage(tex.mirror, wl, wt, wr - wl, wb - wt);
      ctx.restore();
    }
  }

  function ceiling(ctx, v, wt) {
    const R = ROOM;
    if (wt <= 0) return; // bagvæggen dækker hele vejen op
    quad(ctx, v, [[-R.x, R.top, R.back], [R.x, R.top, R.back], [R.x, R.top, R.near], [-R.x, R.top, R.near]]);
    const g = ctx.createLinearGradient(0, wt, 0, wt - 4 * v.ppm); g.addColorStop(0, '#6d5139'); g.addColorStop(1, '#a5805a'); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(45,25,10,.35)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = -R.x; x <= R.x; x += 0.7) { ctx.moveTo(v.X(x, R.back), v.Y(R.top, R.back)); ctx.lineTo(v.X(x, R.near), v.Y(R.top, R.near)); }
    ctx.stroke();
    // Limtræsbjælker og lamper
    for (let z = 9; z > R.near + 1; z -= 3) {
      const yb = R.top - 0.62;
      if (v.eye < yb) { quad(ctx, v, [[-R.x, yb, z], [R.x, yb, z], [R.x, yb, z + 0.3], [-R.x, yb, z + 0.3]]); ctx.fillStyle = '#6b4526'; ctx.fill(); }
      const a = v.Y(R.top, z), b = v.Y(yb, z);
      if (b < 0) break;
      const q = ctx.createLinearGradient(0, a, 0, b); q.addColorStop(0, '#a87746'); q.addColorStop(1, '#c8955c');
      ctx.fillStyle = q; ctx.fillRect(v.X(-R.x, z), a, v.X(R.x, z) - v.X(-R.x, z), b - a);
      ctx.fillStyle = 'rgba(60,32,12,.25)';
      for (let i = 1; i < 5; i++) ctx.fillRect(v.X(-R.x, z), a + ((b - a) * i) / 5, v.X(R.x, z) - v.X(-R.x, z), 1);
      for (const x of [-9, -3, 3, 9]) {
        const lz = z - 1.5, ly = R.top - 0.35, cx = v.X(x, lz), cy = v.Y(ly, lz), rr = 1.9 * v.ppm * v.f(lz);
        const gl = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr); gl.addColorStop(0, 'rgba(255,244,214,.42)'); gl.addColorStop(1, 'rgba(255,244,214,0)');
        ctx.fillStyle = gl; ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
        quad(ctx, v, [[x - 0.8, ly, lz - 0.25], [x + 0.8, ly, lz - 0.25], [x + 0.8, ly, lz + 0.25], [x - 0.8, ly, lz + 0.25]]);
        ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.strokeStyle = '#7e8890'; ctx.lineWidth = Math.max(1, 0.03 * v.ppm); ctx.stroke();
      }
    }
  }

  const MOTES = (() => { const r = rng(9); return Array.from({ length: 40 }, () => [r() * 18 - 9, r() * 7, r() * 8 + 1, r() * 6.28, 0.3 + r() * 0.7]); })();
  // Strålerne tegnes i en lille udgave og forstørres: bløde kanter og næsten gratis på en telefon
  let shaftC = null;
  function lightShafts(main, v, t) {
    const { W, H } = v.cam, K = 1 / 10, w0 = Math.ceil(W * K), h0 = Math.ceil(H * K);
    if (!shaftC) shaftC = canvas(1, 1);
    if (shaftC.width !== w0 || shaftC.height !== h0) { shaftC.width = w0; shaftC.height = h0; }
    let ctx = shaftC.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w0, h0); ctx.setTransform(w0 / W, 0, 0, h0 / H, 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    WINDOWS.forEach((x, i) => {
      const y1 = F + WIN.y1, y0 = F + WIN.y0, z = ROOM.back, w = WIN.w / 2, a = 0.03 + 0.005 * Math.sin(t * 0.35 + i * 1.7);
      const g = ctx.createLinearGradient(v.X(x, z), v.Y(y0, z), v.X(x + 3.2, 4), v.Y(F, 4));
      g.addColorStop(0, `rgba(255,238,196,${a})`); g.addColorStop(1, 'rgba(255,238,196,0)'); ctx.fillStyle = g;
      for (const q of [-0.45, -0.25, -0.05, 0.15]) { // flere lag giver bløde kanter
        ctx.beginPath(); ctx.moveTo(v.X(x - w - q, z), v.Y(y1, z)); ctx.lineTo(v.X(x + w + q, z), v.Y(y1, z));
        ctx.lineTo(v.X(x + w + 3.7 + q * 2, 3), v.Y(F, 3)); ctx.lineTo(v.X(x - w + 2.6 - q * 2, 5.6), v.Y(F, 5.6)); ctx.closePath(); ctx.fill();
      }
    });
    ctx.restore(); ctx = main;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(shaftC, 0, 0, W, H);
    ctx.fillStyle = '#fff3d6';
    for (const [x, y, z, p, s] of MOTES) {
      ctx.globalAlpha = 0.16 * s * (0.6 + 0.4 * Math.sin(t * 0.8 + p));
      ctx.beginPath(); ctx.arc(v.X(x + Math.sin(t * 0.12 + p) * 0.8, z), v.Y(y + Math.sin(t * 0.17 + p * 2) * 0.6, z), Math.max(0.6, 0.013 * v.ppm * s), 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  // Redskaber og folk mellem bagvæggen og trampolinen
  function props(R, ctx, v, t) {
    const sh = (x, z, rx, a) => softEllipse(ctx, v.X(x, z), v.Y(F, z), rx * v.ppm * v.f(z), rx * 0.22 * v.ppm * v.f(z), a);
    // Stak af måtter
    sh(10, 8, 2.1, 0.5);
    for (let i = 0; i < 4; i++) box(ctx, v, 8.7 + (i % 2) * 0.08, 11.2 + (i % 2) * 0.08, F + i * 0.24, F + i * 0.24 + 0.22, 7.6, 9, '#4479bd', i % 2 ? ['#b04049', '#7e2a33'] : ['#2f65ab', '#1d437a'], '#1b3b6b');
    // Plint
    sh(-6.4, 7.2, 1.3, 0.5);
    for (let i = 0; i < 5; i++) {
      const q = 0.8 - i * 0.045; box(ctx, v, -6.4 - q, -6.4 + q, F + i * 0.2, F + i * 0.2 + 0.19, 6.9, 7.5, '#c99055', ['#d8a468', '#b07a44'], '#8a5c30');
      if (i % 2 === 1) { ctx.fillStyle = 'rgba(50,25,8,.7)'; ctx.fillRect(v.X(-6.55, 6.9), v.Y(F + i * 0.2 + 0.13, 6.9), 0.3 * v.ppm * v.f(6.9), 0.05 * v.ppm * v.f(6.9)); }
    }
    box(ctx, v, -7.02, -5.78, F + 1, F + 1.16, 6.86, 7.54, '#e3d5bd', ['#dccbb0', '#a8957a'], '#a08d72');
    // Trampolin nr. 2
    sh(6.1, 5.6, 2.8, 0.35);
    trampFrame(ctx, v, 6.1, 5.6, '#a8434b', '#7a2b35'); trampBed(R, ctx, v, null, 6.1, 5.6, 1); trampPads(ctx, v, 6.1, 5.6, '#b84a53', '#7e2f39');
    // Træner og to, der venter på tur
    for (const p of PEOPLE) { sh(p.x, p.z, 0.45, 0.5); person(R, ctx, v, p, t); }
  }

  const PEOPLE = [
    { x: -4.3, z: 3.4, psi: 0.35, hand: [0.2, -0.27, -0.2], c: { suit: '#27364d', sleeve: '#27364d', pants: '#1f2937', band: '#e8b84a', band2: '#e8ecf2', hair: '#8b8378', shoe: '#e9ecef' } },
    { x: -5.5, z: 4.4, psi: 0.75, hand: [0.04, -0.58, 0.06], c: { suit: '#a9343e', band: '#f1eee6', band2: '#e8b84a', hair: '#b98a4a', skin: '#edbb93' } },
    { x: 8.4, z: 3.6, psi: 2.5, hand: [0.05, -0.57, 0.08], c: { suit: '#1b4fb3', band: '#ffd166', band2: '#f2f5fa', hair: '#1d1613', skin: '#9a6643' } },
  ];
  function person(R, ctx, v, p, t) {
    const b = Math.sin(t * 1.6 + p.x) * 0.012;
    p.body = B.solve({ hip: 0.03, knee: 0.05, hand: [p.hand[0], p.hand[1] + b, p.hand[2]] }, p.body);
    p.W = B.toWorld(p.body, p.psi + Math.sin(t * 0.4 + p.z) * 0.12, 0, 0, 0, p.W);
    const lift = F + 0.075 - Math.min(p.W[I.ankleL * 3 + 1], p.W[I.ankleR * 3 + 1]);
    for (let i = 1; i < p.W.length; i += 3) p.W[i] += lift;
    R.hallAthlete(ctx, v.at(p.x, p.z), p.W, { flat: 1, c: p.c });
  }

  // ---------- Trampolinen ----------
  function tube(ctx, v, a, b, w) {
    const x0 = v.X(a[0], a[2]), y0 = v.Y(a[1], a[2]), x1 = v.X(b[0], b[2]), y1 = v.Y(b[1], b[2]), k = v.ppm * v.f(a[2]);
    for (const [col, ww, off] of [['#39424d', w, 0], ['#7f8b98', w * 0.66, -0.12], ['#dbe3ea', w * 0.2, -0.24]]) {
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.6, ww * k); ctx.beginPath(); ctx.moveTo(x0 + off * w * k, y0 + off * w * k); ctx.lineTo(x1 + off * w * k, y1 + off * w * k); ctx.stroke();
    }
  }
  function trampFrame(ctx, v, ox, oz) {
    const fw = BED.frameWidth - 0.08, P = (x, y, z) => [ox + x, y, oz + z];
    ctx.lineCap = 'round';
    for (const z of [fw, -fw]) {
      for (const s of [-1, 1]) {
        tube(ctx, v, P(s * 2.42, -0.1, z), P(s * 2.28, F + 0.07, z), 0.065);
        tube(ctx, v, P(s * 1.72, -0.1, z), P(s * 1.9, F + 0.07, z), 0.065);
        tube(ctx, v, P(s * 2.36, F + 0.42, z), P(s * 1.83, F + 0.42, z), 0.045);
        for (const x of [2.28, 1.9]) { const k = v.ppm * v.f(oz + z); ctx.fillStyle = '#20262d'; ctx.beginPath(); ctx.arc(v.X(ox + s * x, oz + z), v.Y(F + 0.055, oz + z), 0.055 * k, 0, TAU); ctx.fill(); }
      }
      tube(ctx, v, P(-2.5, -0.07, z), P(2.5, -0.07, z), 0.06);
      if (z > 0) for (const s of [-1, 1]) for (const [x, y] of [[2.28, F + 0.07], [1.9, F + 0.07]]) tube(ctx, v, P(s * x, y, fw), P(s * x, y, -fw), 0.05);
    }
  }

  // Dugen som flade: side = 1 er den bageste halvdel, side = -1 den forreste (let gennemsigtig vævning)
  function trampBed(R, ctx, v, a, ox, oz, side) {
    const NX = 40, NZ = 5, hw = BED.width, full = a == null;
    const prof = []; for (let i = 0; i <= NX; i++) prof.push(a ? R.bedProfile(-BED.half + (2 * BED.half * i) / NX, a) : 0);
    const row = (z) => { const q = Math.pow(Math.max(0, 1 - Math.abs(z) / hw), 0.75); return prof.map((d, i) => { const x = -BED.half + (2 * BED.half * i) / NX; return [v.X(ox + x, oz + z), v.Y(-d * q, oz + z)]; }); };
    const zs = []; for (let i = 0; i <= NZ * (full ? 2 : 1); i++) zs.push(full ? hw - (hw * i) / NZ : side > 0 ? hw - (hw * i) / NZ : -(hw * i) / NZ);
    const rows = zs.map(row);
    // Fjedre
    if (side > 0) springs(ctx, v, ox, oz, 1); if (side < 0 || full) springs(ctx, v, ox, oz, -1);
    ctx.save();
    if (side < 0) ctx.globalAlpha = 0.72;
    const p = new Path2D(), A = rows[0], Z = rows[rows.length - 1];
    A.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); for (let i = NX; i >= 0; i--) p.lineTo(Z[i][0], Z[i][1]); p.closePath();
    const y0 = v.Y(0, oz + hw), y1 = v.Y(0, oz - hw), g = ctx.createLinearGradient(0, y0, 0, Math.max(y0 + 1, y1 + (a ? a.bedDepth * v.ppm : 0)));
    g.addColorStop(0, '#454d5b'); g.addColorStop(0.5, '#2a303a'); g.addColorStop(1, '#191d24');
    ctx.fillStyle = g; ctx.fill(p);
    // Vævning
    ctx.strokeStyle = 'rgba(190,205,230,.13)'; ctx.lineWidth = Math.max(0.6, 0.008 * v.ppm); ctx.beginPath();
    rows.forEach((r) => r.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))));
    for (let i = 0; i <= NX; i++) rows.forEach((r, j) => (j ? ctx.lineTo(r[i][0], r[i][1]) : ctx.moveTo(r[i][0], r[i][1])));
    ctx.stroke();
    // Røde felter som på en FIG-dug
    ctx.strokeStyle = '#d8404a'; ctx.lineWidth = Math.max(1, 0.022 * v.ppm * v.f(oz)); ctx.lineJoin = 'round';
    const at = (x, z) => { const q = Math.pow(Math.max(0, 1 - Math.abs(z) / hw), 0.75), d = a ? R.bedProfile(x, a) : 0; return [v.X(ox + x, oz + z), v.Y(-d * q, oz + z)]; };
    const ln = (x0, z0, x1, z1) => { for (let i = 0; i <= 16; i++) { const q = at(lerp(x0, x1, i / 16), lerp(z0, z1, i / 16)); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } };
    ctx.beginPath();
    for (const s of full ? [1, -1] : [side]) { ln(-1.075, s * 0.54, 1.075, s * 0.54); for (const x of [-1.075, -0.54, 0.54, 1.075]) ln(x, 0, x, s * 0.54); ln(0, 0, 0, s * 0.2); }
    ctx.stroke();
    ctx.beginPath(); ln(-0.35, 0, 0.35, 0); ctx.stroke();
    ctx.restore();
  }
  function springs(ctx, v, ox, oz, s) {
    ctx.strokeStyle = '#aab5c0'; ctx.lineWidth = Math.max(0.7, 0.013 * v.ppm * v.f(oz)); ctx.beginPath();
    for (let i = 0; i <= 44; i++) { const x = ox - BED.half + (2 * BED.half * i) / 44; ctx.moveTo(v.X(x, oz + s * BED.width), v.Y(0, oz + s * BED.width)); ctx.lineTo(v.X(x, oz + s * 1.4), v.Y(0, oz + s * 1.4)); }
    for (const e of [-1, 1]) for (let i = 0; i <= 9; i++) { const z = oz + s * (BED.width * i) / 9; ctx.moveTo(v.X(ox + e * BED.half, z), v.Y(0, z)); ctx.lineTo(v.X(ox + e * 2.5, z), v.Y(0, z)); }
    ctx.stroke();
  }
  // side: 1 = bageste langside, -1 = forreste langside og ender, undefined = alt
  function trampPads(ctx, v, ox, oz, light, dark, side) {
    const w0 = 1.2, w1 = BED.frameWidth + 0.06, x1 = 2.62, h = 0.05;
    const q = (x0, xx, z0, z1) => box(ctx, v, ox + x0, ox + xx, -h, h, oz + z0, oz + z1, light, [light, dark], dark);
    if (side !== -1) q(-x1, x1, w0, w1);
    if (side !== 1) {
      for (const s of [-1, 1]) {
        const a = s < 0 ? -x1 : 2.24, b = s < 0 ? -2.24 : x1;
        quad(ctx, v, [[ox + a, h, oz - w1], [ox + b, h, oz - w1], [ox + b, h, oz + w1], [ox + a, h, oz + w1]]); ctx.fillStyle = light; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1; ctx.stroke();
      }
      q(-x1, x1, -w1, -w0);
      // syninger og hvid kant på den forreste pude
      const ya = v.Y(h, oz - w1), yb = v.Y(-h, oz - w1);
      ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(v.X(ox - x1, oz - w1), ya, v.X(ox + x1, oz - w1) - v.X(ox - x1, oz - w1), Math.max(1, 0.012 * v.ppm));
      ctx.fillStyle = 'rgba(5,15,40,.4)'; for (const x of [-1.57, -0.52, 0.52, 1.57]) ctx.fillRect(v.X(ox + x, oz - w1), ya, Math.max(1, 0.012 * v.ppm), yb - ya);
    }
  }
  function floorMats(ctx, v) {
    softEllipse(ctx, v.X(0, 0), v.Y(F, 0), 3.4 * v.ppm, 0.36 * v.ppm, 0.6);
    for (const s of [-1, 1]) {
      const a = s < 0 ? -5.4 : 2.85, b = s < 0 ? -2.85 : 5.4;
      softEllipse(ctx, v.X((a + b) / 2, -1.5), v.Y(F, -1.5), 1.6 * v.ppm, 0.16 * v.ppm, 0.5);
      box(ctx, v, a, b, F, F + 0.17, -1.45, 1.45, '#4a83c8', ['#3a70b6', '#1f4a86'], '#1b4076');
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(v.X(a, -1.45), v.Y(F + 0.17, -1.45), v.X(b, -1.45) - v.X(a, -1.45), Math.max(1, 0.012 * v.ppm));
      const m = (a + b) / 2; ctx.strokeStyle = 'rgba(10,30,70,.4)'; ctx.lineWidth = Math.max(1, 0.012 * v.ppm);
      ctx.beginPath(); ctx.moveTo(v.X(m, 1.45), v.Y(F + 0.17, 1.45)); ctx.lineTo(v.X(m, -1.45), v.Y(F + 0.17, -1.45)); ctx.lineTo(v.X(m, -1.45), v.Y(F, -1.45)); ctx.stroke();
    }
  }

  // ---------- Springeren ----------
  // Farver: [lys, mellem, skygge]
  const ramp = (h, lo = 0.5, hi = 0.35) => { const m = hex(h); return [mix(m, [255, 250, 238], hi), m, mix(m, [22, 24, 52], lo)]; };
  const ramps = {};
  const col = (h, lo, hi) => ramps[h] || (ramps[h] = ramp(h, lo, hi));
  const tone = (r, t) => (t >= 0 ? mix(r[1], r[0], Math.min(1, t)) : mix(r[1], r[2], Math.min(1, -t)));
  const LIGHT = [-0.45, 0.89]; // lyset kommer ovenfra til venstre
  // Konturer pr. kropsdel: [andel af længden, foran, bagpå, halv bredde set forfra] i meter
  const SHAPE = {
    thigh: [[-0.1, 0.05, 0.06, 0.05], [0.03, 0.084, 0.098, 0.083], [0.3, 0.09, 0.086, 0.084], [0.65, 0.074, 0.066, 0.068], [0.94, 0.058, 0.05, 0.054], [1.06, 0.05, 0.04, 0.046]],
    shank: [[-0.06, 0.05, 0.038, 0.044], [0.05, 0.052, 0.05, 0.051], [0.28, 0.044, 0.069, 0.057], [0.55, 0.038, 0.054, 0.046], [0.88, 0.033, 0.035, 0.034], [1.03, 0.032, 0.034, 0.032]],
    foot: [[-0.12, 0.026, 0.026, 0.026], [0.06, 0.036, 0.038, 0.034], [0.45, 0.03, 0.026, 0.038], [0.8, 0.018, 0.02, 0.034], [1.0, 0.008, 0.012, 0.018]],
    upper: [[-0.16, 0.034, 0.034, 0.03], [0.02, 0.06, 0.056, 0.053], [0.25, 0.054, 0.054, 0.054], [0.6, 0.047, 0.046, 0.043], [0.95, 0.036, 0.038, 0.037], [1.07, 0.028, 0.032, 0.03]],
    fore: [[-0.08, 0.028, 0.032, 0.03], [0.05, 0.038, 0.037, 0.038], [0.28, 0.043, 0.038, 0.043], [0.7, 0.029, 0.029, 0.032], [1.0, 0.021, 0.023, 0.026]],
    hand: [[-0.1, 0.02, 0.021, 0.022], [0.22, 0.028, 0.026, 0.035], [0.5, 0.027, 0.024, 0.037], [0.8, 0.019, 0.018, 0.029], [1.0, 0.01, 0.01, 0.014]],
    torso: [[-0.13, 0.05, 0.065, 0.085], [-0.03, 0.09, 0.118, 0.152], [0.14, 0.09, 0.106, 0.158], [0.38, 0.083, 0.07, 0.126], [0.6, 0.104, 0.088, 0.15], [0.8, 0.116, 0.104, 0.178], [0.95, 0.088, 0.094, 0.18], [1.05, 0.056, 0.062, 0.11], [1.1, 0.042, 0.046, 0.06]],
    neck: [[-0.35, 0.05, 0.056, 0.062], [0.1, 0.045, 0.05, 0.05], [0.6, 0.044, 0.048, 0.047], [1, 0.044, 0.048, 0.047]],
  };
  // Hovedet set fra siden og forfra (samme antal punkter, så det kan drejes jævnt). Enhed = hovedets radius.
  const FACE_SIDE = [[0, 1.06], [0.5, 0.94], [0.82, 0.58], [0.9, 0.26], [0.84, 0.1], [1.12, -0.18], [0.92, -0.3], [0.96, -0.48], [0.86, -0.62], [0.86, -0.86], [0.6, -1.0], [0.12, -0.78], [-0.3, -0.6], [-0.66, -0.58], [-0.99, 0.05], [-0.76, 0.68]];
  const FACE_FRONT = [[0, 1.06], [0.45, 0.94], [0.73, 0.58], [0.79, 0.26], [0.79, 0.1], [0.78, -0.16], [0.75, -0.32], [0.68, -0.5], [0.58, -0.7], [0.36, -0.95], [0, -1.04], [-0.36, -0.95], [-0.64, -0.6], [-0.77, -0.2], [-0.8, 0.22], [-0.7, 0.66]];

  // Lukket blød kurve gennem punkter
  function smooth(pts) {
    const p = new Path2D(), n = pts.length;
    p.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; p.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    p.closePath(); return p;
  }

  const HERO = { suit: '#1b4fb3', pants: '#eef1f7', band: '#ffd166', band2: '#f2f5fa', skin: '#dc9e74', hair: '#3a2718', shoe: '#fbfcfe' };

  // cam: kamera med sx/sy/ppm. W: ledpositioner i 3D. opts.flat: 0 = strakte vrister, 1 = flade fødder på dugen
  function hallAthlete(o, cam, W, opts) {
    const flat = (opts && opts.flat) || 0, C = { ...HERO, ...((opts && opts.c) || {}) }, ppm = cam.ppm;
    const J = (i) => [W[i * 3], W[i * 3 + 1], W[i * 3 + 2]];
    const S = (x, y) => [cam.sx(x), cam.sy(y)];
    const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const norm = (a) => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
    const mid3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    const hip = J(I.hip), sh = J(I.sh), up = norm(sub(sh, hip)), right = norm(sub(J(I.shR), J(I.shL)));
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const fwd = cross(up, right); // kroppens "fremad"
    const u2 = Math.hypot(up[0], up[1]) || 1, fx = up[1] / u2, fy = -up[0] / u2; // skærmens "højre", når kroppen er oprejst
    const s = clamp(right[2], -1, 1), c = clamp(fwd[2], -1, 1); // s: set fra siden, c: ansigtet mod os
    const as = Math.abs(s);

    // Kropsdel mellem A og B. dirSign = 1: retning væk fra kroppen (ben/arme), -1: opad (overkrop/hals)
    const part = (A, Bp, shape, r, dirSign, k = 1) => {
      let dx = Bp[0] - A[0], dy = Bp[1] - A[1]; const L = Math.hypot(dx, dy), T3 = Math.hypot(L, Bp[2] - A[2]);
      if (L > 1e-4) { dx /= L; dy /= L; } else { dx = fy * dirSign; dy = -fx * dirSign; }
      const nx = -dy * dirSign, ny = dx * dirSign, P = [], Q = [];
      const ext = Math.max(L, 0.35 * Math.min(T3, 0.1)); // peger lemmet lige mod os, bliver det en kort klump
      for (const [t, fr, bk, half] of SHAPE[shape]) {
        const a = lerp(half, s >= 0 ? fr : bk, as) * k, b = lerp(half, s >= 0 ? bk : fr, as) * k, cx = A[0] + dx * ext * t, cy = A[1] + dy * ext * t;
        P.push(S(cx + nx * a, cy + ny * a)); Q.push(S(cx - nx * b, cy - ny * b));
      }
      const mx = (A[0] + Bp[0]) / 2, my = (A[1] + Bp[1]) / 2, w = SHAPE[shape].reduce((m, q) => Math.max(m, lerp(q[3], (q[1] + q[2]) / 2, as)), 0) * k;
      return { path: smooth(P.concat(Q.reverse())), r, g0: S(mx + nx * w, my + ny * w), g1: S(mx - nx * w, my - ny * w), l: nx * LIGHT[0] + ny * LIGHT[1] };
    };
    const paint = (p, dim) => {
      const g = o.createLinearGradient(p.g0[0], p.g0[1], p.g1[0], p.g1[1]), d = dim || 0;
      g.addColorStop(0, css(tone(p.r, p.l * 0.95 - 0.3 - d))); g.addColorStop(clamp(0.5 - p.l * 0.2, 0.2, 0.8), css(tone(p.r, 0.32 - d)));
      g.addColorStop(1, css(tone(p.r, -p.l * 0.95 - 0.3 - d)));
      o.fillStyle = g; o.fill(p.path);
    };
    const LW = Math.max(0.9, 0.013 * ppm);
    const group = (parts, line, dim) => { o.lineJoin = 'round'; o.lineWidth = LW * 2; o.strokeStyle = line; for (const p of parts) o.stroke(p.path); for (const p of parts) paint(p, dim); };

    const skin = col(C.skin, 0.52, 0.42), pants = col(C.pants, 0.36, 0.7), suit = col(C.suit, 0.6, 0.4), shoe = col(C.shoe, 0.36, 0.7), sleeve = C.sleeve ? col(C.sleeve, 0.6, 0.4) : skin;
    const INK = 'rgba(18,22,44,.62)';

    // Ben med fod
    const leg = (h, k, a) => {
      const H = J(h), K = J(k), A = J(a), d = norm(sub(A, K));
      // spids fod: i forlængelse af skinnebenet. flad fod: frem ad med sålen på dugen
      const f0 = mid3(add(A, mul(d, 0.01)), add(add(A, mul(fwd, -0.045)), mul(up, -0.032)), flat);
      const f1 = mid3(add(A, mul(d, 0.2)), add(add(A, mul(fwd, 0.19)), mul(up, -0.048)), flat);
      const [hx, hy] = S(H[0], H[1]), [kx, ky] = S(lerp(H[0], K[0], 0.45), lerp(H[1], K[1], 0.45));
      let line = INK;
      if (Math.hypot(kx - hx, ky - hy) > 2) { line = o.createLinearGradient(hx, hy, kx, ky); line.addColorStop(0, 'rgba(18,22,44,.06)'); line.addColorStop(0.5, 'rgba(18,22,44,.2)'); line.addColorStop(1, INK); }
      const th = part(H, K, 'thigh', pants, 1), sk = part(K, A, 'shank', pants, 1), ft = part(f0, f1, 'foot', shoe, 1);
      return { z: (H[2] + K[2] * 2 + A[2]) / 4, draw: (dim) => {
        group([ft, th, sk], line, dim);
        // pressefold i bukserne
        o.strokeStyle = 'rgba(90,105,140,.28)'; o.lineWidth = Math.max(0.7, 0.008 * ppm); o.beginPath();
        const q = 0.03 * s, n1 = norm(sub(K, H)), a0 = S(lerp(H[0], K[0], 0.3) - n1[1] * q, lerp(H[1], K[1], 0.3) + n1[0] * q), a1 = S(K[0] - n1[1] * q, K[1] + n1[0] * q), a2 = S(A[0], A[1]);
        o.moveTo(a0[0], a0[1]); o.lineTo(a1[0], a1[1]); o.lineTo(a2[0], a2[1]); o.stroke();
        o.save(); o.clip(ft.path); const e0 = S(f0[0], f0[1]), e1 = S(f1[0], f1[1]); o.strokeStyle = 'rgba(60,75,115,.5)'; o.lineWidth = 0.014 * ppm;
        o.beginPath(); o.moveTo(e0[0], e0[1] + 0.028 * ppm); o.lineTo(e1[0], e1[1] + 0.012 * ppm); if (flat > 0.5) o.stroke(); o.restore();
      } };
    };
    // Arm med hånd
    const arm = (a, b, h) => {
      const A = J(a), E = J(b), Hd = J(h), d = norm(sub(Hd, E)), wr = mid3(E, Hd, 0.76), tip = add(Hd, mul(d, 0.085));
      const th0 = mid3(wr, tip, 0.2), th1 = add(mid3(wr, tip, 0.62), mul(fwd, 0.045));
      const ua = part(A, E, 'upper', sleeve, 1), fo = part(E, wr, 'fore', sleeve, 1), ha = part(wr, tip, 'hand', skin, 1), tm = part(th0, th1, 'hand', skin, 1, 0.42);
      return { z: (A[2] + E[2] * 2 + Hd[2] * 2) / 5, paths: [ua.path, fo.path, ha.path], draw: (dim) => group([tm, ha, fo, ua], INK, dim) };
    };
    const torso = () => {
      const bodyP = part(hip, sh, 'torso', suit, -1);
      // omridset toner ud ved hofterne, så krop og ben hænger sammen
      const h0 = S(hip[0], hip[1]), h1 = S(lerp(hip[0], sh[0], 0.35), lerp(hip[1], sh[1], 0.35)), edge = o.createLinearGradient(h0[0], h0[1], h1[0], h1[1]);
      edge.addColorStop(0, 'rgba(18,22,44,.05)'); edge.addColorStop(1, INK);
      o.lineJoin = 'round'; o.lineWidth = LW * 2; o.strokeStyle = edge; o.stroke(bodyP.path); paint(bodyP);
      o.save(); o.clip(bodyP.path);
      const T = B.LEN.torso, ring = (u, th) => { // punkt på overkroppens overflade
        const lat = 0.165 * Math.sin(th), fr = 0.108 * Math.cos(th), p = add(add(hip, mul(up, u * T)), add(mul(right, lat), mul(fwd, fr)));
        return [S(p[0], p[1]), Math.sin(th) * right[2] / 0.165 + Math.cos(th) * c / 0.108];
      };
      const band = (u0, u1, color) => {
        const p = new Path2D(), N = 36;
        for (let i = 0; i < N; i++) {
          const t0 = (i / N) * TAU, t1 = ((i + 1) / N) * TAU, a = ring(u0(t0), t0), b = ring(u0(t1), t1), e = ring(u1(t1), t1), d = ring(u1(t0), t0);
          if (a[1] + b[1] < -0.4) continue;
          p.moveTo(a[0][0], a[0][1]); p.lineTo(b[0][0], b[0][1]); p.lineTo(e[0][0], e[0][1]); p.lineTo(d[0][0], d[0][1]); p.closePath();
        }
        o.fillStyle = color; o.strokeStyle = color; o.lineWidth = 0.7; o.fill(p, 'nonzero'); o.stroke(p);
      };
      // V på bryst og ryg – drejer med rundt i skruen
      const V = (b) => (t) => b + 0.3 * Math.abs(Math.sin(t));
      band(V(0.5), V(0.565), C.band2); band(V(0.585), V(0.68), C.band);
      // bukselinning
      const a = 0.09, w = 0.3;
      const L = [hip[0] + up[0] * a * T - fx * w, hip[1] + up[1] * a * T - fy * w], Rr = [hip[0] + up[0] * a * T + fx * w, hip[1] + up[1] * a * T + fy * w];
      const l = S(L[0], L[1]), r = S(Rr[0], Rr[1]), l2 = S(L[0] - up[0] * 0.4, L[1] - up[1] * 0.4), r2 = S(Rr[0] - up[0] * 0.4, Rr[1] - up[1] * 0.4);
      const pg = o.createLinearGradient(bodyP.g0[0], bodyP.g0[1], bodyP.g1[0], bodyP.g1[1]), pl = bodyP.l;
      pg.addColorStop(0, css(tone(pants, pl * 0.95 - 0.3))); pg.addColorStop(0.5, css(tone(pants, 0.32))); pg.addColorStop(1, css(tone(pants, -pl * 0.95 - 0.3)));
      o.beginPath(); o.moveTo(l[0], l[1]); o.lineTo(r[0], r[1]); o.lineTo(r2[0], r2[1]); o.lineTo(l2[0], l2[1]); o.closePath(); o.fillStyle = pg; o.fill();
      o.strokeStyle = 'rgba(20,30,70,.45)'; o.lineWidth = Math.max(0.8, 0.012 * ppm); o.beginPath(); o.moveTo(l[0], l[1]); o.lineTo(r[0], r[1]); o.stroke();
      // skygge/lys over hele overkroppen, så striberne følger formen
      const sg = o.createLinearGradient(bodyP.g0[0], bodyP.g0[1], bodyP.g1[0], bodyP.g1[1]);
      const e = (k) => (k > 0 ? `rgba(255,250,235,${0.2 * k})` : `rgba(12,14,45,${-0.42 * k})`);
      sg.addColorStop(0, e(pl - 0.35)); sg.addColorStop(0.5, 'rgba(12,14,45,0)'); sg.addColorStop(1, e(-pl - 0.35)); o.fillStyle = sg; o.fill(bodyP.path);
      o.restore();
      return bodyP;
    };
    const head = () => {
      const hc = J(I.head), nk = J(I.neck), r = B.LEN.head;
      let ux = hc[0] - nk[0], uy = hc[1] - nk[1]; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
      const gx = uy, gy = -ux, H = (x, y) => S(hc[0] + (gx * x + ux * y) * r, hc[1] + (gy * x + uy * y) * r);
      const sg = s < 0 ? -1 : 1, w = Math.pow(as, 1.3);
      // Halsen
      const nb = add(sh, mul(up, -0.02)); group([part(nb, hc, 'neck', skin, -1)], INK, 0.22);
      const face = smooth(FACE_SIDE.map((q, i) => H(sg * lerp(FACE_FRONT[i][0], q[0], w), lerp(FACE_FRONT[i][1], q[1], w))));
      o.lineWidth = LW * 2; o.strokeStyle = INK; o.stroke(face);
      const lx = LIGHT[0] * gx + LIGHT[1] * gy, ly = LIGHT[0] * ux + LIGHT[1] * uy, [ax, ay] = H(lx * 0.5, ly * 0.5), [bx, by] = H(0, 0), R = r * ppm;
      const fg = o.createRadialGradient(ax, ay, R * 0.1, bx, by, R * 1.35); fg.addColorStop(0, css(tone(skin, 0.6))); fg.addColorStop(0.55, css(tone(skin, 0.05))); fg.addColorStop(1, css(tone(skin, -0.75)));
      o.fillStyle = fg; o.fill(face);
      // Ansigt: punkter på hovedet i 3D, der drejer med rundt: [skærmpunkt, dybde]
      const hu = norm(sub(hc, nk)), hf = cross(hu, right);
      const on = (lat, f, y) => { const p = add(add(mul(right, lat), mul(hf, f)), mul(hu, y)); return [S(hc[0] + p[0] * r, hc[1] + p[1] * r), p[2]]; };
      const ang = Math.atan2(cam.sy(uy) - cam.sy(0), cam.sx(ux) - cam.sx(0)) + Math.PI / 2;
      const el = (p, wx, hy, color, rot) => { o.fillStyle = color; o.beginPath(); o.ellipse(p[0], p[1], Math.max(0.4, wx * R), Math.max(0.4, hy * R), ang + (rot || 0), 0, TAU); o.fill(); };
      o.save(); o.clip(face);
      for (const q of [-1, 1]) {
        const [p, d] = on(q * 0.34, 0.8, 0.1); if (d < -0.12) continue;
        const vis = clamp(0.45 + d * 0.7, 0.35, 1), ex = p;
        el(ex, 0.15 * vis, 0.1, '#f5f2ee'); el(on(q * 0.34, 0.86, 0.1)[0], 0.082 * Math.max(0.7, vis), 0.1, '#22211f');
        const b0 = on(q * 0.17, 0.9, 0.34)[0], b1 = on(q * 0.54, 0.68, 0.29)[0]; o.strokeStyle = C.hair; o.lineCap = 'round'; o.lineWidth = Math.max(0.7, 0.065 * R); o.beginPath(); o.moveTo(b0[0], b0[1]); o.lineTo(b1[0], b1[1]); o.stroke();
      }
      if (c > -0.25) { const m0 = on(-0.24, 0.84, -0.52)[0], m1 = on(0, 0.96, -0.55)[0], m2 = on(0.24, 0.84, -0.52)[0]; o.strokeStyle = 'rgba(125,50,40,.75)'; o.lineWidth = Math.max(0.7, 0.07 * R); o.beginPath(); o.moveTo(m0[0], m0[1]); o.quadraticCurveTo(m1[0], m1[1], m2[0], m2[1]); o.stroke(); }
      if (c > 0.3) { const n0 = on(0.0, 1.05, -0.02)[0], n1 = on(0.12, 1.0, -0.24)[0]; o.strokeStyle = css(skin[2], 0.55 * c); o.lineWidth = Math.max(0.6, 0.06 * R); o.beginPath(); o.moveTo(n0[0], n0[1]); o.lineTo(n1[0], n1[1]); o.stroke(); }
      o.restore();
      // Hår som en kalot i 3D: følger hovedet hele vejen rundt
      const ha = [-0.5, 0.866], hb = [0.866, 0.5], hp = (th, a) => {
        const q = Math.sin(th), f = ha[0] * Math.cos(th) + hb[0] * q * Math.cos(a), u = ha[1] * Math.cos(th) + hb[1] * q * Math.cos(a), lat = q * Math.sin(a);
        return on(lat * 0.86, f * 1.05, 0.05 + u * 1.09);
      };
      const hair = new Path2D(), NA = 24, NT = 6, lim = (a) => 1.42 + 0.16 * (1 - Math.cos(a)) + 0.035 * Math.sin(a * 6) - 0.06 * Math.abs(Math.sin(a));
      for (let i = 0; i < NA; i++) for (let j = 0; j < NT; j++) {
        const a0 = (i / NA) * TAU, a1 = ((i + 1) / NA) * TAU, q = [hp((lim(a0) * j) / NT, a0), hp((lim(a1) * j) / NT, a1), hp((lim(a1) * (j + 1)) / NT, a1), hp((lim(a0) * (j + 1)) / NT, a0)];
        if (q[0][1] + q[1][1] + q[2][1] + q[3][1] < -0.25) continue;
        q.forEach(([p], k) => (k ? hair.lineTo(p[0], p[1]) : hair.moveTo(p[0], p[1]))); hair.closePath();
      }
      const hr = col(C.hair, 0.5, 0.35), hg = o.createRadialGradient(ax, ay, 0, bx, by, R * 1.2); hg.addColorStop(0, css(tone(hr, 0.85))); hg.addColorStop(0.6, css(hr[1])); hg.addColorStop(1, css(tone(hr, -0.6)));
      o.fillStyle = hg; o.strokeStyle = hg; o.lineWidth = 0.8; o.fill(hair); o.stroke(hair);
      // hårstrå fra issen og ud
      if (R > 9) {
        o.strokeStyle = css(tone(hr, 0.75), 0.5); o.lineWidth = Math.max(0.5, 0.035 * R); o.beginPath();
        for (let i = 0; i < 26; i++) { const an = (i / 26) * TAU, q0 = hp(0.35 + 0.25 * (i % 3) / 2, an), q1 = hp(lim(an) * (0.78 + 0.08 * (i % 3)), an + 0.12); if (q0[1] < 0 || q1[1] < 0) continue; o.moveTo(q0[0][0], q0[0][1]); o.lineTo(q1[0][0], q1[0][1]); }
        o.stroke();
      }
      // Ører
      for (const q of [-1, 1]) {
        const [p, d] = on(q * 0.82, -0.06, 0.0); if (d < -0.3) continue;
        const wx = 0.07 + 0.11 * clamp(d, 0, 1); el(p, wx + 0.03, 0.24, css(tone(skin, -0.5))); el(p, wx, 0.21, css(tone(skin, 0.1))); if (d > 0.4) el(p, wx * 0.45, 0.11, css(tone(skin, -0.55)));
      }
    };

    const legs = [leg(I.hipL, I.kneeL, I.ankleL), leg(I.hipR, I.kneeR, I.ankleR)], arms = [arm(I.shL, I.elbowL, I.handL), arm(I.shR, I.elbowR, I.handR)];
    let tp = null;
    const list = [
      { z: 0, draw: () => { tp = torso(); head(); } },
      ...legs.map((g) => ({ z: g.z - hip[2] + 0.012, draw: () => g.draw(g.z - hip[2] < -0.03 ? 0.3 : 0) })),
      ...arms.map((g) => ({ z: g.z - hip[2] + 0.02, draw: () => {
        if (tp) { // armens skygge på trøjen
          o.save(); o.clip(tp.path); o.translate(0.018 * ppm, 0.03 * ppm); o.fillStyle = 'rgba(8,10,35,.26)'; for (const p of g.paths) o.fill(p); o.restore();
        }
        g.draw(g.z - hip[2] < -0.05 ? 0.3 : 0);
      } })),
    ].sort((a, b) => a.z - b.z);
    o.save(); for (const l of list) l.draw(); o.restore();
  }

  // Kan enheden ikke følge med (under ca. 40 billeder/s i halvandet sekund), sænkes opløsningen et trin
  function adaptQuality(dt) {
    if (!(dt > 0)) return;
    this.slow = dt > 0.025 ? (this.slow || 0) + dt : Math.max(0, (this.slow || 0) - dt * 2);
    if (this.slow < 1.5 || this.dpr <= 1) return;
    this.slow = 0; this.maxDpr = Math.max(1, this.dpr - 0.5); this.resize();
  }

  // ---------- Hele billedet ----------
  function renderHall(game, ctx, cam, a, dt) {
    const v = view(cam);
    room(ctx, v);
    props(this, ctx, v, this.t);
    lightShafts(ctx, v, this.t);
    // Lidt mørkere kanter samler blikket om springeren
    const vg = ctx.createRadialGradient(cam.W / 2, cam.H * 0.5, Math.min(cam.W, cam.H) * 0.35, cam.W / 2, cam.H * 0.5, Math.hypot(cam.W, cam.H) * 0.62);
    vg.addColorStop(0, 'rgba(10,14,26,0)'); vg.addColorStop(1, 'rgba(10,14,26,.5)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, cam.W, cam.H);
    this.heightMeter(ctx, cam);
    floorMats(ctx, v);
    const k = 1 / (1 + Math.max(0, a.y) * 0.4), over = Math.abs(a.x) < BED.half + 0.1;
    if (!over) softEllipse(ctx, cam.sx(a.x), v.Y(F + (Math.abs(a.x) > 2.85 ? 0.17 : 0), 0), 0.8 * cam.ppm * k, 0.12 * cam.ppm, 0.55 * k);
    // Styrter springeren ned ved siden af, ligger kroppen foran stellet
    trampFrame(ctx, v, 0, 0);
    trampPads(ctx, v, 0, 0, '#3f86e0', '#16458c', 1);
    trampBed(this, ctx, v, a, 0, 0, 1);
    if (over) softEllipse(ctx, cam.sx(a.x), cam.sy(-this.bedProfile(a.x, a)), 0.62 * cam.ppm * (0.65 + 0.35 * k), 0.085 * cam.ppm, 0.75 * k);
    this.lastAthleteX = a.x;
    // Fødderne er flade på dugen og strækkes i luften
    const want = a.state === 'bed' && a.contact === 'feet' ? 1 : 0;
    this.flat = TR.approach(this.flat || 0, want, dt * 14);
    const hero = () => this.hallAthlete(ctx, cam, a.world, { flat: this.flat });
    const front = () => { trampBed(this, ctx, v, a, 0, 0, -1); trampPads(ctx, v, 0, 0, '#3f86e0', '#16458c', -1); };
    if (over && a.y > -0.6) { hero(); front(); } else { front(); hero(); }
    // Ringe i dugen ved landing og afsæt
    ctx.save(); ctx.lineWidth = Math.max(1, 0.016 * cam.ppm);
    for (const r of this.rings) { const q = r.t / 0.6; ctx.strokeStyle = `rgba(225,235,250,${(1 - q) * 0.45 * r.k})`; ctx.beginPath(); ctx.ellipse(cam.sx(r.x), cam.sy(-this.bedProfile(r.x, a)), (0.3 + q * 1.3) * cam.ppm, (0.03 + q * 0.09) * cam.ppm, 0, 0, TAU); ctx.stroke(); }
    ctx.restore();
    if (!game.demo) this.satsRing(ctx, cam, a);
    this.updateParticles(dt); this.drawParticles(ctx, cam);
    this.drawFloaters(ctx, cam, dt); this.drawPopups(ctx, cam, dt);
  }

  Object.assign(TR.Renderer.prototype, { renderHall, hallAthlete, adaptQuality });
})(globalThis);
