// =====================================================================
// effects/packetloss.js — modifier "Packet loss".
//
// Digital video is sent in packets; each carries a block of the picture.
// Lost packets leave holes, or the decoder hides them by repeating the
// block above (smear) or a slightly shifted one (misplaced block).
//
// Losses come in bursts, like real networks (Gilbert–Elliott model):
// once a block is lost, the next one is more likely to be lost too.
// Loss only appears when the SNR drops, so a clear signal stays clean.
// =====================================================================

Effects.registerModifier('packetloss', {
  label: 'Packet loss',
  short: 'Loss',
  params: {
    block:  { label: 'Block size', type: 'range', min: 4, max: 120, step: 2, default: 24 },
    loss:   { label: 'Loss rate', type: 'range', min: 0, max: 1, step: 0.05, default: 0.3 },
    burst:  { label: 'Burst', type: 'range', min: 0, max: 0.95, step: 0.05, default: 0.6 },
    drop:   { label: 'Holes', type: 'range', min: 0, max: 1, step: 0.05, default: 0.35 },
    smear:  { label: 'Smear', type: 'range', min: 0, max: 1, step: 0.05, default: 0.4 },
    shift:  { label: 'Misplace', type: 'range', min: 0, max: 1, step: 0.05, default: 0.25 },
    steps:  { label: 'Changes / loop', type: 'range', min: 2, max: 48, step: 1, default: 10 },
  },

  snapshot(w, h) {
    if (!this._snap || this._snap.canvas.width !== w || this._snap.canvas.height !== h) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      this._snap = { canvas: c, ctx: c.getContext('2d') };
    }
    return this._snap;
  },

  // Edits the layer's own pixels before it is placed
  process(fx, buf, p, L) {
    const { k, t, snrNorm } = fx;
    const weak = 1 - snrNorm;
    const rate = p.loss * weak * weak;                // clean at high SNR
    if (rate < 0.002) return;
    const ctx = buf.drawingContext;
    const bl = Layers.bounds(L);
    const B = Math.max(2, Math.round(p.block * k));
    const x0 = Math.max(0, Math.floor((bl.x * k) / B) * B), y0 = Math.max(0, Math.floor((bl.y * k) / B) * B);
    const x1 = Math.min(buf.width, (bl.x + bl.w) * k), y1 = Math.min(buf.height, (bl.y + bl.h) * k);
    const step = Math.floor(t * p.steps);
    const total = p.drop + p.smear + p.shift || 1;

    // Copy blocks from a snapshot of the layer (copying a canvas onto itself is slow)
    const snap = this.snapshot(buf.width, buf.height);
    snap.ctx.clearRect(0, 0, buf.width, buf.height);
    snap.ctx.drawImage(buf.elt, 0, 0);
    const src = snap.canvas;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    let lost = false;
    for (let y = y0; y < y1; y += B) {
      for (let x = x0; x < x1; x += B) {
        const h = hash3(x / B, y / B, step);
        // burst: after a loss, the chance of another loss rises toward 1
        const pLoss = lost ? rate + (1 - rate) * p.burst : rate * (1 - p.burst * 0.5);
        lost = h < pLoss;
        if (!lost) continue;
        const kind = hash3(y / B, x / B, step + 7) * total;
        if (kind < p.drop) {
          ctx.clearRect(x, y, B, B);                                   // hole
        } else if (kind < p.drop + p.smear) {
          if (y - B >= 0) { ctx.clearRect(x, y, B, B); ctx.drawImage(src, x, y - B, B, B, x, y, B, B); }   // repeat block above
        } else {
          const dx = Math.round((hash3(x, y, step + 3) - 0.5) * 4) * B / 2;
          ctx.clearRect(x, y, B, B);
          ctx.drawImage(src, x + dx, y, B, B, x, y, B, B);             // misplaced block
        }
      }
      lost = false;
    }
    ctx.restore();
  },
});
