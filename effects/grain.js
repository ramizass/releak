// =====================================================================
// effects/grain.js — fine grain over the whole poster.
// Four noise tiles are generated once at startup, then cycled every frame
// (far lighter than computing per-pixel noise each frame).
// =====================================================================

const Grain = {
  tiles: [],
  SIZE: 256,

  build() {
    for (let k = 0; k < 4; k++) {
      const c = document.createElement('canvas');
      c.width = c.height = this.SIZE;
      const cx = c.getContext('2d');
      const img = cx.createImageData(this.SIZE, this.SIZE);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.random();
        const on = v > 0.5 ? 255 : 0;                  // bright or dark speck
        img.data[i] = img.data[i + 1] = img.data[i + 2] = on;
        img.data[i + 3] = Math.abs(v - 0.5) * 2 * 255;
      }
      cx.putImageData(img, 0, 0);
      this.tiles.push(c);
    }
  },

  draw(g, frameIndex) {
    const ctx = g.drawingContext;
    const tile = this.tiles[frameIndex % this.tiles.length];
    ctx.save();
    ctx.globalAlpha = CONFIG.grain.amount;
    ctx.fillStyle = ctx.createPattern(tile, 'repeat');
    ctx.fillRect(0, 0, CONFIG.W, CONFIG.H);
    ctx.restore();
  },
};
