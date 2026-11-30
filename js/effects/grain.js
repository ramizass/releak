// =====================================================================
// effects/grain.js — overlay "Grain": fine film grain over everything.
// Four noise tiles are made once, then cycled per frame (cheap).
// =====================================================================

Effects.registerOverlay('grain', {
  label: 'Grain',
  defaultEnabled: false,
  params: {
    placement: { label: 'Placement', type: 'select', options: { 'In front': 'front', 'Behind layers': 'back' }, default: 'front' },
    amount:    { label: 'Amount', type: 'range', min: 0, max: 0.3, step: 0.01, default: 0.07 },
  },

  tiles: null,

  makeTiles() {
    this.tiles = [];
    for (let k = 0; k < 4; k++) {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const cx = c.getContext('2d');
      const img = cx.createImageData(256, 256);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.random();
        const on = v > 0.5 ? 255 : 0;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = on;
        img.data[i + 3] = Math.abs(v - 0.5) * 2 * 255;
      }
      cx.putImageData(img, 0, 0);
      this.tiles.push(c);
    }
  },

  draw(fx, p) {
    if (!this.tiles) this.makeTiles();
    const { ctx } = fx;
    ctx.save();
    ctx.globalAlpha = p.amount;
    ctx.fillStyle = ctx.createPattern(this.tiles[fx.frame % 4], 'repeat');
    ctx.fillRect(0, 0, fx.W, fx.H);
    ctx.restore();
  },
});
