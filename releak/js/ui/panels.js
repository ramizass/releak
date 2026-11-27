// =====================================================================
// ui/panels.js — the three panel areas:
//   LayersPanel  (left)   layer list: select, show/hide, reorder, delete
//   Inspector    (right)  settings of the selected layer + its effect
//   GlobalPanel  (right)  canvas, signal, palette, overlays, export
// =====================================================================

const C = Controls;

// ---------------------------------------------------------------------
const LayersPanel = {
  root: null,

  render() {
    const root = this.root || (this.root = document.getElementById('layers'));
    root.innerHTML = '';
    if (!State.layers.length) {
      root.appendChild(C.el('div', 'empty-note', 'No layers yet. Drop PNG / JPG files anywhere, or click Import.'));
      const row = C.el('div', 'row');
      C.button(row, 'Open example project', () => IO.openExample());
      root.appendChild(row);
      return;
    }
    // Show the top layer first (like Photoshop)
    for (const L of [...State.layers].reverse()) {
      const row = C.el('div', 'layer-row' + (L.id === State.selectedId ? ' selected' : ''));
      const eye = C.el('input');
      eye.type = 'checkbox';
      eye.checked = L.visible;
      eye.title = 'Show / hide';
      eye.addEventListener('click', (e) => e.stopPropagation());
      eye.addEventListener('change', () => { L.visible = eye.checked; });
      const name = C.el('span', 'layer-name', L.name);
      const modNames = Object.entries(Effects.modifiers)
        .filter(([k]) => L.modifiers[k] && L.modifiers[k].enabled).map(([, d]) => d.short || d.label);
      const mode = C.el('span', 'layer-mode', [Effects.modes[L.mode].label, ...modNames].join(' + '));
      const btns = C.el('span', 'layer-btns');
      C.button(btns, '↑', () => { Layers.move(L, +1); App.refresh(); }).title = 'Move up';
      C.button(btns, '↓', () => { Layers.move(L, -1); App.refresh(); }).title = 'Move down';
      C.button(btns, '⧉', () => { Layers.duplicate(L); App.refresh(); }).title = 'Duplicate layer';
      C.button(btns, '×', () => { Layers.remove(L); App.refresh(); }).title = 'Delete layer';
      row.append(eye, name, mode, btns);
      row.addEventListener('click', () => { State.selectedId = L.id; App.refresh(); });
      root.appendChild(row);
    }
  },
};

// ---------------------------------------------------------------------
const Inspector = {
  root: null,

  render() {
    const root = this.root || (this.root = document.getElementById('inspector'));
    root.innerHTML = '';
    const L = selectedLayer();
    if (!L) {
      const s = C.section(root, 'LAYER');
      s.appendChild(C.el('div', 'empty-note', 'Select a layer to edit it.'));
      return;
    }
    const W = State.canvas.w, H = State.canvas.h;
    const fitScale = Math.min(W / L.src.width, H / L.src.height);

    const s1 = C.section(root, 'LAYER');
    C.text(s1, L, 'name', 'Name', () => LayersPanel.render());
    C.check(s1, L, 'visible', 'Visible', () => LayersPanel.render());
    C.range(s1, L, 'x', { label: 'Position X', min: -W * 0.5, max: W * 1.5, step: 1 });
    C.range(s1, L, 'y', { label: 'Position Y', min: -H * 0.5, max: H * 1.5, step: 1 });
    // Scale shown as % of "fit to canvas"
    const sc = { pct: Math.round((L.scale / fitScale) * 100) };
    C.range(s1, sc, 'pct', { label: 'Scale %', min: 10, max: 400, step: 1 },
            () => { L.scale = fitScale * sc.pct / 100; });
    C.range(s1, L, 'opacity', { label: 'Opacity', min: 0, max: 1, step: 0.05 });
    C.range(s1, L, 'brightness', { label: 'Brightness', min: 0, max: 2, step: 0.05, heavy: true },
            () => Layers.retint(L));
    C.check(s1, L, 'usePalette', 'Map to palette', () => Layers.retint(L));
    C.check(s1, L, 'invert', 'Invert (for art on white)', () => Layers.retint(L));
    C.check(s1, L, 'keyBlack', 'Black → transparent', () => Layers.retint(L));
    C.select(s1, L, 'blend', 'Blend', LAYER_BLENDS);
    const row = C.el('div', 'row');
    C.button(row, 'Fit to canvas', () => { Layers.fit(L); this.render(); });
    s1.appendChild(row);

    const s2 = C.section(root, 'RENDER MODE', () => {
      L.params[L.mode] = Effects.defaults(Effects.modes[L.mode].params);
      this.render();
    });
    const modeOpts = {};
    for (const [key, def] of Object.entries(Effects.modes)) modeOpts[def.label] = key;
    C.select(s2, L, 'mode', 'Mode', modeOpts, () => {
      Layers.ensureParams(L);
      App.refresh();
    });
    const mode = Effects.modes[L.mode];
    if (Object.keys(mode.params).length) C.fromSchema(s2, mode.params, L.params[L.mode]);
    else s2.appendChild(C.el('div', 'empty-note', 'No settings for this mode.'));

    // Modifiers: stackable, each with its own on/off switch
    const mods = Object.entries(Effects.modifiers);
    if (mods.length) {
      const s3 = C.section(root, 'MODIFIERS (STACKABLE)');
      for (const [key, def] of mods) {
        const p = L.modifiers[key];
        C.check(s3, p, 'enabled', def.label, () => { this.render(); LayersPanel.render(); });
        if (p.enabled) {
          const box = C.el('div', 'sub');
          C.fromSchema(box, def.params, p);
          const row = C.el('div', 'row');
          C.button(row, 'Reset ' + (def.short || def.label).toLowerCase(), () => {
            L.modifiers[key] = Object.assign({ enabled: true }, Effects.defaults(def.params));
            this.render();
          }, 'small');
          box.appendChild(row);
          s3.appendChild(box);
        }
      }
    }
  },

  // Called while dragging on the canvas: update only the X / Y sliders
  syncPosition() {
    if (!this.root) return;
    const L = selectedLayer();
    const inputs = this.root.querySelectorAll('input[type=range]');
    if (L && inputs.length >= 2) {
      inputs[0].value = L.x; inputs[0].dispatchEvent(new Event('input'));
      inputs[1].value = L.y; inputs[1].dispatchEvent(new Event('input'));
    }
  },
};

// ---------------------------------------------------------------------
const GlobalPanel = {
  root: null,
  status: null,
  readout: null,
  recBtn: null,
  exportOpts: { scale: 1, loops: 2 },

  render() {
    const root = this.root || (this.root = document.getElementById('global'));
    root.innerHTML = '';

    // --- Canvas ---
    const sc = C.section(root, 'CANVAS');
    const preset = { v: Object.keys(CANVAS_PRESETS).find((k) =>
      CANVAS_PRESETS[k][0] === State.canvas.w && CANVAS_PRESETS[k][1] === State.canvas.h) || '' };
    const opts = {};
    for (const k of Object.keys(CANVAS_PRESETS)) opts[k] = k;
    if (!preset.v) { opts[`Custom — ${State.canvas.w} × ${State.canvas.h}`] = ''; }
    C.select(sc, preset, 'v', 'Size', opts, () => {
      if (preset.v) App.setCanvasSize(...CANVAS_PRESETS[preset.v]);
    });
    C.select(sc, State.background, 'mode', 'Background', {
      'Palette shadow': 'palette', 'Custom color': 'custom', 'Transparent': 'transparent',
    }, () => { App.updateBackgroundView(); this.render(); });
    if (State.background.mode === 'custom') {
      C.color(sc, State.background, 'color', 'Color');
    } else if (State.background.mode === 'transparent') {
      sc.appendChild(C.el('div', 'empty-note',
        'PNG keeps the transparency. MP4 can\'t be transparent, so it uses the palette shadow color.'));
    }

    // --- Signal ---
    const ss = C.section(root, 'SIGNAL (SHARED BY ALL EFFECTS)');
    // Motion presets: how far the SNR swings during the loop
    const mp = { v: '' };
    C.select(ss, mp, 'v', 'Motion', {
      'Choose preset…': '',
      'Low motion (living poster)': 'low',
      'Balanced': 'mid',
      'Experimental': 'exp',
    }, () => {
      const presets = { low: [16, 28], mid: [3, 24], exp: [0, 18] };
      if (!presets[mp.v]) return;
      [State.signal.snrMin, State.signal.snrMax] = presets[mp.v];
      this.render();
    });
    C.range(ss, State.signal, 'snrMin', { label: 'SNR min (dB)', min: 0, max: 30, step: 1 });
    C.range(ss, State.signal, 'snrMax', { label: 'SNR max (dB)', min: 0, max: 30, step: 1 });
    C.range(ss, State.signal, 'loopSeconds', { label: 'Loop (s)', min: 2, max: 16, step: 1 },
            () => { State.frame = 0; });

    // --- Palette ---
    const sp = C.section(root, 'PALETTE');
    const pp = { v: '' };
    const popts = { 'Choose preset…': '' };
    for (const k of Object.keys(PALETTE_PRESETS)) popts[k] = k;
    C.select(sp, pp, 'v', 'Preset', popts, () => {
      if (!pp.v) return;
      Object.assign(State.palette, PALETTE_PRESETS[pp.v]);
      App.paletteChanged(true);
      this.render();
    });
    const retintSoon = Controls.debounce(() => App.paletteChanged(true), 150);
    const onColor = () => { Palette.rebuild(); retintSoon(); };
    C.color(sp, State.palette, 'shadow', 'Shadow', onColor);
    C.color(sp, State.palette, 'mid', 'Mid', onColor);
    C.color(sp, State.palette, 'high', 'High', onColor);
    C.color(sp, State.palette, 'peak', 'Peak', onColor);

    // --- Overlays ---
    for (const [key, def] of Object.entries(Effects.overlays)) {
      const p = State.overlays[key];
      const so = C.section(root, 'OVERLAY — ' + def.label.toUpperCase(), () => {
        Object.assign(p, Effects.defaults(def.params));
        this.render();
      });
      C.check(so, p, 'enabled', 'Enabled');
      C.fromSchema(so, def.params, p);
    }

    // --- Export ---
    const se = C.section(root, 'EXPORT');
    C.select(se, this.exportOpts, 'scale', 'Resolution', {
      [`1× — ${State.canvas.w} × ${State.canvas.h}`]: 1,
      [`2× — ${State.canvas.w * 2} × ${State.canvas.h * 2}`]: 2,
    });
    C.range(se, this.exportOpts, 'loops', { label: 'MP4 loops', min: 1, max: 4, step: 1 });
    const row = C.el('div', 'row');
    C.button(row, 'Save PNG (S)', () => Exporter.png(this.exportOpts.scale));
    this.recBtn = C.button(row, 'Record MP4 (R)', () => Exporter.mp4(this.exportOpts.scale, this.exportOpts.loops));
    se.appendChild(row);
    this.status = C.el('div', 'status');
    se.appendChild(this.status);

    this.readout = C.el('div', 'readout');
    root.appendChild(this.readout);
  },

  setStatus(msg, busy) {
    if (this.status) this.status.textContent = msg;
    if (this.recBtn) this.recBtn.disabled = !!busy;
  },

  updateReadout(snr) {
    if (!this.readout || frameCount % 6 !== 0) return;
    const particles = State.layers.reduce((n, L) => n + (L.cache.particles && L.mode === 'particles' ? L.cache.particles.n : 0), 0);
    this.readout.innerHTML =
      `SNR ${snr.toFixed(1)} dB · frame ${(State.frame % loopFrames()) + 1}/${loopFrames()}<br>` +
      `${State.layers.length} layers · ${particles.toLocaleString('en-US')} particles · ${Math.round(frameRate())} fps`;
  },
};
