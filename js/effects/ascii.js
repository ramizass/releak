// =====================================================================
// effects/ascii.js — render mode "ASCII / teletype".
//
// The layer is drawn with characters, like a teletype printout or a
// telemetry log. Character sets:
//   Density   characters chosen by brightness ( .:-=+*#%@ )
//   Hex / Binary / Morse / Telemetry   a data stream; brightness sets color
// At low SNR, characters flip faster and some become bit errors.
//
// For speed, every character is pre-drawn once into a small "atlas" image
// (one row per palette shade); each frame only copies pieces of it.
// =====================================================================

const ASCII_SETS = {
  density:   ' .:-=+*#%@',
  hex:       '0123456789ABCDEF',
  binary:    '01',
  morse:     '·−',
  telemetry: '0123456789:/-+.',
};
const ASCII_SHADES = 16;

Effects.registerMode('ascii', {
  label: 'ASCII / teletype',
  params: {
    charset:   { label: 'Characters', type: 'select',
                 options: { 'Density': 'density', 'Hex': 'hex', 'Binary': 'binary', 'Morse': 'morse', 'Telemetry': 'telemetry' },
                 default: 'density' },
    cell:      { label: 'Cell size', type: 'range', min: 5, max: 40, step: 1, default: 12, heavy: true },
    threshold: { label: 'Threshold', type: 'range', min: 0, max: 0.6, step: 0.01, default: 0.12 },
    autoLevel: { label: 'Auto level', type: 'check', default: true },

    contrast:  { label: 'Contrast', type: 'range', min: 0.5, max: 3, step: 0.05, default: 1.3 },
    flicker:   { label: 'Flicker', type: 'range', min: 0, max: 1, step: 0.05, default: 0.4 },
    errors:    { label: 'Bit errors', type: 'range', min: 0, max: 1, step: 0.05, default: 0.35 },
  },

  // Pre-draw all characters in all palette shades
  atlas(p, k) {
    const chars = ASCII_SETS[p.charset];
    const cw = Math.max(2, Math.round(p.cell * 0.6 * k)), ch = Math.max(3, Math.round(p.cell * k));
    const key = `${p.charset}|${cw}|${ch}|${Palette.version}`;
    this._atlases = this._atlases || new Map();
    if (this._atlases.has(key)) return this._atlases.get(key);
    if (this._atlases.size > 8) this._atlases.clear();
    const c = document.createElement('canvas');
    c.width = cw * chars.length;
    c.height = ch * ASCII_SHADES;
    const x = c.getContext('2d');
    x.font = `bold ${Math.round(ch * 0.95)}px Consolas, "Courier New", ui-monospace, monospace`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    for (let s = 0; s < ASCII_SHADES; s++) {
      x.fillStyle = Palette.css[Math.round((0.35 + 0.65 * s / (ASCII_SHADES - 1)) * 255)];
      for (let i = 0; i < chars.length; i++) x.fillText(chars[i], i * cw + cw / 2, s * ch + ch / 2 + ch * 0.04);
    }
    const out = { key, canvas: c, cw, ch, n: chars.length };
    this._atlases.set(key, out);
    return out;
  },

  draw(L, fx) {
    const p = L.params.ascii;
    const { ctx, k, t, snrNorm } = fx;
    const b = Layers.bounds(L);
    const cellW = p.cell * 0.6, cellH = p.cell;
    const cols = Math.max(1, Math.round(b.w / cellW)), rows = Math.max(1, Math.round(b.h / cellH));
    const grid = sampleGrid(L, 'ascii', cols, rows);
    const A = this.atlas(p, k);
    const weak = 1 - snrNorm;
    const density = p.charset === 'density';
    // Characters change in steps; more steps per loop when the signal is weak
    const steps = Math.max(1, Math.round(4 + p.flicker * 60 * (0.3 + 0.7 * weak)));
    const step = Math.floor(t * steps);
    const errRate = p.errors * weak * 0.5;
    const dw = b.w / cols, dh = b.h / rows;

    ctx.save();
    ctx.globalAlpha = L.opacity;
    for (let r = 0; r < rows; r++) {
      for (let q = 0; q < cols; q++) {
        const i = r * cols + q;
        let v = Math.pow(cellLevel(grid, i, p.autoLevel), 1 / p.contrast);
        if (v < p.threshold) continue;
        const h = hash3(q, r, step);
        let ci;
        if (h < errRate) {
          ci = Math.floor(hash3(r, q, step + 99) * A.n);         // bit error: random character
          v = Math.min(1, v + 0.3);
        } else if (density) {
          ci = Math.max(1, Math.min(A.n - 1, Math.round(v * (A.n - 1))));
        } else {
          ci = Math.floor(hash3(q, r, Math.floor(step * p.flicker)) * A.n);  // data stream
        }
        const shade = Math.min(ASCII_SHADES - 1, Math.floor(v * ASCII_SHADES));
        ctx.drawImage(A.canvas, ci * A.cw, shade * A.ch, A.cw, A.ch, b.x + q * dw, b.y + r * dh, dw, dh);
      }
    }
    ctx.restore();
  },
});
