// =====================================================================
// effects/ghosting.js — modifier "Multipath ghosting".
//
// Multipath: the signal reaches the receiver by several paths (a direct
// one plus reflections off buildings, hills, …). Each reflection arrives a
// little later. On an analog TV the image is drawn line by line, so a time
// delay shows up as a sideways shift: faint "ghost" copies next to the image.
//
// Here the ghosts get stronger and drift further when the SNR is low.
// =====================================================================

Effects.registerModifier('ghosting', {
  label: 'Multipath ghosting',
  short: 'Ghost',
  params: {
    echoes:    { label: 'Echoes', type: 'range', min: 1, max: 5, step: 1, default: 2 },
    delay:     { label: 'Delay (px)', type: 'range', min: 2, max: 120, step: 1, default: 18 },
    angle:     { label: 'Direction °', type: 'range', min: 0, max: 360, step: 5, default: 0 },
    strength:  { label: 'Strength', type: 'range', min: 0, max: 1, step: 0.05, default: 0.55 },
    decay:     { label: 'Decay', type: 'range', min: 0.1, max: 0.95, step: 0.05, default: 0.5 },
    snrLink:   { label: 'SNR link', type: 'range', min: 0, max: 1, step: 0.05, default: 0.7 },
  },

  // Called before the layer itself is placed → ghosts sit behind it
  behind(fx, buf, p, L) {
    const { ctx, k, snrNorm, t } = fx;
    const weak = 1 - snrNorm;                         // 0 = clear signal, 1 = weak
    const link = p.snrLink;
    const a = (p.angle * Math.PI) / 180;
    // tiny slow wobble so the reflections feel alive (seamless with the loop)
    const wob = 1 + 0.08 * Math.sin(Math.PI * 2 * t);

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = glowBlend();
    for (let i = 1; i <= p.echoes; i++) {
      const dist = p.delay * i * k * wob * (1 + link * weak * 1.5);
      const alpha = p.strength * Math.pow(p.decay, i - 1) * (1 - link + link * (0.35 + 0.65 * weak));
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.drawImage(buf.elt, Math.round(Math.cos(a) * dist), Math.round(Math.sin(a) * dist));
    }
    ctx.restore();
  },
});
