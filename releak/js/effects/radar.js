// =====================================================================
// effects/radar.js — render mode "Radar sweep (PPI)".
//
// A PPI (Plan Position Indicator) is the classic round radar screen: a beam
// rotates around the center and lights up whatever it hits. The phosphor
// keeps glowing for a while, so targets fade slowly behind the beam.
//
// Here the layer is the "target": it is fully lit right behind the beam and
// fades to a minimum brightness. One or more full turns per loop → seamless.
// At low SNR the beam is weaker and noise "clutter" appears in its wake.
// =====================================================================

Effects.registerMode('radar', {
  label: 'Radar sweep (PPI)',
  params: {
    cx:          { label: 'Center X', type: 'range', min: 0, max: 1, step: 0.005, default: 0.5 },
    cy:          { label: 'Center Y', type: 'range', min: 0, max: 1, step: 0.005, default: 0.35 },
    turns:       { label: 'Turns / loop', type: 'range', min: 1, max: 4, step: 1, default: 1 },
    direction:   { label: 'Direction', type: 'select', options: { 'Clockwise': 1, 'Counter-clockwise': -1 }, default: 1 },
    persistence: { label: 'Persistence', type: 'range', min: 0.05, max: 1, step: 0.05, default: 0.45 },
    floor:       { label: 'Min brightness', type: 'range', min: 0, max: 1, step: 0.05, default: 0.25 },
    glow:        { label: 'Beam glow', type: 'range', min: 0, max: 2, step: 0.05, default: 0.8 },
    clutter:     { label: 'Clutter', type: 'range', min: 0, max: 1, step: 0.05, default: 0.4 },
    scope:       { label: 'Scope lines', type: 'range', min: 0, max: 1, step: 0.05, default: 0.35 },
    rings:       { label: 'Range rings', type: 'range', min: 0, max: 10, step: 1, default: 5 },
  },

  draw(L, fx) {
    const p = L.params.radar;
    const { ctx, k, t, snrNorm } = fx;
    const img = Layers.imageFor(L, k).canvas;
    const b = Layers.bounds(L);
    const cx = b.x + p.cx * b.w, cy = b.y + p.cy * b.h;
    // radius that reaches every corner of the layer
    const R = Math.max(...[[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]]
      .map(([x, y]) => Math.hypot(x - cx, y - cy)));
    const dir = p.direction;
    const beam = -Math.PI / 2 + dir * Math.PI * 2 * ((t * p.turns) % 1);   // starts at 12 o'clock
    const weak = 1 - snrNorm;
    const strength = 0.5 + 0.5 * snrNorm;

    ctx.save();
    // (a) the whole target at minimum brightness
    ctx.globalAlpha = L.opacity * p.floor;
    ctx.drawImage(img, b.x, b.y, b.w, b.h);

    // (b) the afterglow behind the beam, in thin wedges that fade out
    const slices = 28, span = p.persistence * Math.PI * 2;
    for (let i = 0; i < slices; i++) {
      const a0 = beam - dir * span * (i / slices);
      const a1 = beam - dir * span * ((i + 1) / slices);
      const fade = 1 - i / slices;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R, Math.min(a0, a1), Math.max(a0, a1));
      ctx.closePath();
      ctx.clip();
      ctx.globalAlpha = L.opacity * (1 - p.floor) * fade * strength;
      ctx.drawImage(img, b.x, b.y, b.w, b.h);
      if (p.glow > 0 && i < slices * 0.25) {             // brightest just behind the beam
        ctx.globalCompositeOperation = glowBlend();
        ctx.globalAlpha = Math.min(1, L.opacity * p.glow * fade * fade * strength);
        ctx.drawImage(img, b.x, b.y, b.w, b.h);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
    }

    // (c) clutter: random echoes in the beam's wake, more at low SNR
    const nClutter = Math.round(p.clutter * weak * 900 * (b.w * b.h) / (1080 * 1350));
    ctx.fillStyle = Palette.css[200];
    for (let i = 0; i < nClutter; i++) {
      const a = beam - dir * Math.random() * span * 0.6;
      const r = Math.sqrt(Math.random()) * R;
      ctx.globalAlpha = L.opacity * Math.random() * 0.8;
      ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.max(1 / k, 1.5), Math.max(1 / k, 1.5));
    }

    // (d) scope graphics: beam line and range rings
    if (p.scope > 0) {
      const c = Palette.lut[240];
      ctx.strokeStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
      ctx.lineWidth = Math.max(1 / k, 0.8);
      ctx.globalAlpha = L.opacity * p.scope * strength;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(beam) * R, cy + Math.sin(beam) * R);
      ctx.stroke();
      ctx.globalAlpha = L.opacity * p.scope * 0.45;
      ctx.beginPath();
      for (let i = 1; i <= p.rings; i++) {
        const rr = (R / (p.rings + 0.5)) * i;
        ctx.moveTo(cx + rr, cy);
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      }
      ctx.stroke();
    }
    ctx.restore();
  },
});
