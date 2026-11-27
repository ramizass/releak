// =====================================================================
// splash.js — the opening screen.
//
// A radar beam sweeps once around a dark screen. Where it passes, the word
// RELEAK lights up and then slowly fades, like the phosphor on an old
// radar display. Static noise thins out as the "signal" locks, the full
// word settles, and the screen fades into the app.
//
// Click or press any key to skip. Plain canvas code (no p5), so it can run
// while the app loads underneath.
// =====================================================================

(function () {
  const WORD = 'RELEAK';
  const HOT = [255, 92, 64];       // fresh phosphor (bright red-orange)
  const BASE = [210, 0, 0];        // settled color (palette "high")
  const T = {                      // timeline in milliseconds
    sweepStart: 250, sweepEnd: 2050,
    lockStart: 1900, lockEnd: 2600,
    outStart: 3500, outEnd: 4200,
  };

  const root = document.createElement('div');
  root.id = 'splash';
  const cnv = document.createElement('canvas');
  root.appendChild(cnv);
  const skip = document.createElement('div');
  skip.className = 'splash-skip';
  skip.textContent = 'click to skip';
  root.appendChild(skip);
  document.body.appendChild(root);

  const ctx = cnv.getContext('2d');
  const glow = document.createElement('canvas');      // persistent phosphor layer
  const gctx = glow.getContext('2d');
  const word = document.createElement('canvas');      // the word, pre-drawn
  const wctx = word.getContext('2d');
  let W = 0, H = 0, dpr = 1, fontPx = 0, start = null, outAt = null, done = false;

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) { T.sweepEnd = T.sweepStart + 10; T.lockStart = 0; T.lockEnd = 300; }

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    for (const c of [cnv, glow, word]) { c.width = W * dpr; c.height = H * dpr; }
    cnv.style.width = W + 'px'; cnv.style.height = H + 'px';
    for (const x of [ctx, gctx, wctx]) x.setTransform(dpr, 0, 0, dpr, 0, 0);
    gctx.fillStyle = '#000';
    gctx.fillRect(0, 0, W, H);
    // the word, letter-spaced, centered
    fontPx = Math.max(28, Math.min(W * 0.075, 120));
    wctx.clearRect(0, 0, W, H);
    wctx.font = `${fontPx}px ui-monospace, Consolas, "Courier New", monospace`;
    wctx.textBaseline = 'middle';
    wctx.fillStyle = '#fff';
    const spacing = fontPx * 0.32;
    const widths = [...WORD].map((ch) => wctx.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + spacing * (WORD.length - 1);
    let x = W / 2 - total / 2;
    [...WORD].forEach((ch, i) => { wctx.fillText(ch, x, H / 2); x += widths[i] + spacing; });
  }

  const tint = document.createElement('canvas');      // scratch for tinted word
  const tctx = tint.getContext('2d');
  function tintedWord(rgb) {
    if (tint.width !== word.width) { tint.width = word.width; tint.height = word.height; }
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.clearRect(0, 0, tint.width, tint.height);
    tctx.drawImage(word, 0, 0);
    tctx.globalCompositeOperation = 'source-in';
    tctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
    tctx.fillRect(0, 0, tint.width, tint.height);
    tctx.globalCompositeOperation = 'source-over';
    return tint;
  }

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const prog = (t, a, b) => clamp01((t - a) / (b - a));
  const ease = (v) => v * v * (3 - 2 * v);
  let lastBeam = null;

  function frame(now) {
    if (done) return;
    if (start === null) start = now;
    const t = now - start;
    const cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2;

    // --- phosphor layer: fade a little, then light what the beam just crossed ---
    gctx.fillStyle = 'rgba(0,0,0,0.045)';
    gctx.fillRect(0, 0, W, H);
    const sweep = prog(t, T.sweepStart, T.sweepEnd);
    // beam starts pointing left (9 o'clock) and turns clockwise once,
    // so the word is revealed left → right in the first half turn
    const beam = Math.PI + sweep * Math.PI * 2;
    if (sweep > 0 && sweep < 1) {
      const a0 = lastBeam === null ? beam - 0.05 : lastBeam;
      gctx.save();
      gctx.beginPath();
      gctx.moveTo(cx, cy);
      gctx.arc(cx, cy, R * 2, Math.min(a0, beam), Math.max(a0, beam) + 0.01);
      gctx.closePath();
      gctx.clip();
      gctx.drawImage(tintedWord(HOT), 0, 0, W, H);
      gctx.restore();
      lastBeam = beam;
    }

    // --- compose ---
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    // faint scope: range rings + cross
    const scopeA = 0.10 * (1 - prog(t, T.lockStart, T.outStart));
    if (scopeA > 0.002) {
      ctx.strokeStyle = `rgba(${BASE[0]},${BASE[1]},${BASE[2]},${scopeA})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i <= 5; i++) { ctx.moveTo(cx + i * R / 5, cy); ctx.arc(cx, cy, i * R / 5, 0, Math.PI * 2); }
      ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy);
      ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R);
      ctx.stroke();
    }

    // static noise that thins out as the signal locks
    const noise = 1 - prog(t, T.sweepStart, T.lockEnd);
    const n = Math.round(1800 * noise * noise);
    ctx.fillStyle = `rgba(${BASE[0]},${BASE[1]},${BASE[2]},0.55)`;
    for (let i = 0; i < n; i++) ctx.fillRect(Math.random() * W, Math.random() * H, 1.2, 1.2);

    // phosphor glow (added as light)
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(glow, 0, 0, W, H);
    // the word locks in: settles to a steady color
    const lock = ease(prog(t, T.lockStart, T.lockEnd));
    if (lock > 0) {
      ctx.globalAlpha = lock * 0.9;
      ctx.drawImage(tintedWord(BASE), 0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'source-over';

    // the beam line + soft trailing wedge
    if (sweep > 0 && sweep < 1) {
      for (let k = 0; k < 10; k++) {                     // soft wedge trailing the beam
        const a1 = beam - k * 0.06, a0 = a1 - 0.06;
        ctx.fillStyle = `rgba(255,92,64,${0.07 * (1 - k / 10)})`;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a0, a1); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,120,90,0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(beam) * R, cy + Math.sin(beam) * R); ctx.stroke();
    }

    // fade out into the app
    const outStart = outAt !== null ? outAt : T.outStart;
    const out = prog(t, outStart, outStart + (outAt !== null ? 350 : T.outEnd - T.outStart));
    root.style.opacity = 1 - ease(out);
    if (out >= 1) { finish(); return; }
    requestAnimationFrame(frame);
  }

  function finish() {
    done = true;
    root.remove();
    window.removeEventListener('resize', resize);
  }

  function skipNow() {
    if (start === null || done) { finish(); return; }
    if (outAt === null) outAt = performance.now() - start;
  }

  resize();
  window.addEventListener('resize', resize);
  root.addEventListener('pointerdown', skipNow);
  // any key skips; the key is swallowed so it doesn't also trigger an app shortcut
  function onKey(e) {
    if (done) { window.removeEventListener('keydown', onKey, true); return; }
    e.stopPropagation(); e.preventDefault();
    skipNow();
  }
  window.addEventListener('keydown', onKey, true);
  requestAnimationFrame(frame);
})();
