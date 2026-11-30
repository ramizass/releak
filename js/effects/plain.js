// =====================================================================
// effects/plain.js — render mode "Plain": the image as it is
// (palette, brightness and opacity still apply). Good for static layers.
// =====================================================================

Effects.registerMode('plain', {
  label: 'Plain',
  params: {},

  draw(L, fx) {
    const b = Layers.bounds(L);
    fx.ctx.globalAlpha = L.opacity;
    fx.g.image(Layers.imageFor(L, fx.k), b.x, b.y, b.w, b.h);
    fx.ctx.globalAlpha = 1;
  },
});
