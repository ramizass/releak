// =====================================================================
// effects/interference.js — overlay "Interference / moiré".
//
// Two wave sources (two antennas) send the same frequency. Where their
// waves meet in step they add up (bright fringe); where they meet out of
// step they cancel (dark). Two styles:
//   Line rings  the wavefronts as thin circles; their overlap makes moiré
//   Fringes     the summed wave field itself: cos(k·d1) + cos(k·d2)
// The waves travel outward by exactly whole wavelengths per loop → seamless.
// =====================================================================

Effects.registerOverlay('interference', {
  label: 'Interference / moiré',
  defaultEnabled: false,
  params: {
    placement:  { label: 'Placement', type: 'select', options: { 'In front': 'front', 'Behind layers': 'back' }, default: 'front' },
    style:      { label: 'Style', type: 'select', options: { 'Line rings (moiré)': 'rings', 'Fringes (field)': 'fringes' }, default: 'rings' },
    ax:         { label: 'Source A X', type: 'range', min: -0.5, max: 1.5, step: 0.005, default: 0.3 },
    ay:         { label: 'Source A Y', type: 'range', min: -0.5, max: 1.5, step: 0.005, default: 0.25 },
    bx:         { label: 'Source B X', type: 'range', min: -0.5, max: 1.5, step: 0.005, default: 0.72 },
    by:         { label: 'Source B Y', type: 'range', min: -0.5, max: 1.5, step: 0.005, default: 0.25 },
    wavelength: { label: 'Wavelength', type: 'range', min: 4, max: 80, step: 1, default: 16 },
    lineWidth:  { label: 'Line width', type: 'range', min: 0.3, max: 4, step: 0.1, default: 0.8 },
    speed:      { label: 'Waves / loop', type: 'range', min: 0, max: 4, step: 1, default: 1 },
    intensity:  { label: 'Intensity', type: 'range', min: 0, max: 1, step: 0.05, default: 0.25 },
    snrLink:    { label: 'SNR link', type: 'range', min: 0, max: 1, step: 0.05, default: 0.5 },
  },

  draw(fx, p) {
    const { ctx, t, snrNorm, W, H, k } = fx;
    const A = [p.ax * W, p.ay * H], B = [p.bx * W, p.by * H];
    const lam = p.wavelength;
    const shift = (t * p.speed) % 1;                  // fraction of a wavelength travelled
    const alpha = p.intensity * (1 - p.snrLink + p.snrLink * (0.4 + 0.6 * (1 - snrNorm)));
    if (alpha <= 0.001) return;

    if (p.style === 'rings') {
      const c = Palette.lut[217];
      ctx.save();
      ctx.strokeStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
      ctx.lineWidth = Math.max(0.5 / k, p.lineWidth);
      ctx.globalAlpha = alpha;
      const maxR = Math.hypot(W, H) * 1.6;
      for (const [sx, sy] of [A, B]) {
        ctx.beginPath();
        for (let r = shift * lam; r < maxR; r += lam) {
          if (r <= 0) continue;
          ctx.moveTo(sx + r, sy);
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
        }
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // Fringes: compute the wave field on a quarter-resolution grid, then scale up
    const q = 4, cw = Math.ceil(W / q), ch = Math.ceil(H / q);
    if (!this.field || this.field.width !== cw || this.field.height !== ch) {
      this.field = document.createElement('canvas');
      this.field.width = cw; this.field.height = ch;
      this.fctx = this.field.getContext('2d');
      this.fimg = this.fctx.createImageData(cw, ch);
    }
    // distances to both sources only change when the sources move → cached
    const dkey = `${cw}|${ch}|${A}|${B}`;
    if (this.dkey !== dkey) {
      this.d1 = new Float32Array(cw * ch);
      this.d2 = new Float32Array(cw * ch);
      for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
          const px = x * q + q / 2, py = y * q + q / 2;
          this.d1[y * cw + x] = Math.hypot(px - A[0], py - A[1]);
          this.d2[y * cw + x] = Math.hypot(px - B[0], py - B[1]);
        }
      }
      this.dkey = dkey;
    }
    const data = this.fimg.data, lut = Palette.lut, D1 = this.d1, D2 = this.d2;
    const kw = (Math.PI * 2) / lam, ph = shift * Math.PI * 2;
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const j = y * cw + x;
        const v = (Math.cos(kw * D1[j] - ph) + Math.cos(kw * D2[j] - ph)) / 2;   // −1 … 1
        const bright = Math.max(0, v);                                       // only the "in step" fringes
        const c = lut[Math.round(150 + bright * 105)];
        const i = j * 4;
        data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2];
        data[i + 3] = Math.round(bright * bright * 255);
      }
    }
    this.fctx.putImageData(this.fimg, 0, 0);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.field, 0, 0, cw * q, ch * q);
    ctx.restore();
  },
});
