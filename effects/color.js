// =====================================================================
// effects/color.js — color ramp and image tinting.
// Your grayscale image → each brightness level is mapped to a palette color.
// =====================================================================

// Convert '#A40000' → [164, 0, 0]
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// 256-color lookup table: index 0 = darkest, 255 = brightest.
// 0–50%   : shadow → mid
// 50–100% : mid → high
function buildRamp(colors) {
  const s = hexToRgb(colors.shadow), m = hexToRgb(colors.mid), h = hexToRgb(colors.high);
  const lut = [];
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    const a = t < 0.5 ? s : m;
    const b = t < 0.5 ? m : h;
    const k = t < 0.5 ? t / 0.5 : (t - 0.5) / 0.5;
    lut.push([
      Math.round(a[0] + (b[0] - a[0]) * k),
      Math.round(a[1] + (b[1] - a[1]) * k),
      Math.round(a[2] + (b[2] - a[2]) * k),
    ]);
  }
  return lut;
}

// Tint a grayscale p5.Image with the ramp. Alpha (transparency) is preserved.
// gain < 1 darkens the layer (e.g. a dim hill so it doesn't compete).
// Runs once at startup (and when a brightness slider is released), not every frame.
function tintWithRamp(img, lut, gain = 1) {
  const out = createImage(img.width, img.height);
  img.loadPixels();
  out.loadPixels();
  const p = img.pixels, o = out.pixels;
  for (let i = 0; i < p.length; i += 4) {
    const l = Math.min(255, Math.round((0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) * gain));
    const c = lut[l];
    o[i] = c[0]; o[i + 1] = c[1]; o[i + 2] = c[2]; o[i + 3] = p[i + 3];
  }
  out.updatePixels();
  return out;
}

// Preview-resolution copy (1080 × 1350) to keep the preview light.
function previewCopy(img) {
  const c = img.get();
  c.resize(CONFIG.W, CONFIG.H);
  return c;
}
