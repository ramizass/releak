// =====================================================================
// main.js — starts the app (p5.js setup / draw) and handles input:
// drag & drop, dragging layers on the canvas, keyboard shortcuts.
//
// Keyboard:
//   Space  pause / play        ← / →  step one frame (while paused)
//   S      save PNG            R      record MP4
//   Ctrl+Z undo                Ctrl+Shift+Z / Ctrl+Y  redo
//   ?      help
// =====================================================================

let pg;                 // preview buffer
let previewScale = 1;   // 1 = full, 0.5 = half resolution preview (faster on slow laptops)

const App = {
  // Rebuild the panels after a structural change (layers added, mode changed…)
  refresh() {
    History.commitSoon();
    LayersPanel.render();
    Inspector.render();
    document.getElementById('dropzone').classList.toggle('hidden', State.layers.length > 0);
  },

  // Show a checkerboard behind the canvas when the background is transparent
  updateBackgroundView() {
    const cnv = document.querySelector('#stage canvas');
    if (cnv) cnv.classList.toggle('transparent', State.background.mode === 'transparent');
  },

  setCanvasSize(w, h, silent) {
    State.canvas.w = w;
    State.canvas.h = h;
    resizeCanvas(w, h);
    App.makePreviewBuffer();
    App.fitCanvasToStage();
    if (!silent) { GlobalPanel.render(); App.refresh(); }
  },

  makePreviewBuffer() {
    pg = createGraphics(Math.round(State.canvas.w * previewScale), Math.round(State.canvas.h * previewScale));
    pg.pixelDensity(1);
  },

  // Palette changed: rebuild the color ramp, re-tint layers if needed
  paletteChanged(retint) {
    Palette.rebuild();
    if (retint) Layers.retintAll();
  },

  // Scale the canvas element (CSS only) so it fits the middle area
  fitCanvasToStage() {
    const stage = document.getElementById('stage');
    const cnv = document.querySelector('#stage canvas');
    if (!cnv) return;
    const pad = 24;
    const s = Math.min((stage.clientWidth - pad) / State.canvas.w, (stage.clientHeight - pad) / State.canvas.h);
    cnv.style.width = Math.floor(State.canvas.w * s) + 'px';
    cnv.style.height = Math.floor(State.canvas.h * s) + 'px';
  },

  toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._toast);
    this._toast = setTimeout(() => t.classList.remove('show'), 2600);
  },

  togglePlay() {
    State.playing = !State.playing;
    document.getElementById('btn-play').textContent = State.playing ? 'Pause' : 'Play';
  },
};

// ---------------------------------------------------------------------
function setup() {
  pixelDensity(1);
  createCanvas(State.canvas.w, State.canvas.h).parent('stage');
  frameRate(State.signal.fps);
  noiseDetail(2, 0.5);
  noiseSeed(3);
  App.makePreviewBuffer();

  Palette.rebuild();
  ensureOverlays();
  GlobalPanel.render();
  App.refresh();
  bindInput();
  App.fitCanvasToStage();
  History.reset();
  smallScreenNotice();
}

function draw() {
  const snr = Renderer.render(pg, State.frame);
  clear();                                       // needed so a transparent background stays transparent
  image(pg, 0, 0, State.canvas.w, State.canvas.h);
  drawSelection();
  GlobalPanel.updateReadout(snr);
  if (State.playing) State.frame = (State.frame + 1) % loopFrames();
}

function windowResized() {
  App.fitCanvasToStage();
}

// Dashed box around the selected layer (preview only, never exported)
function drawSelection() {
  const L = selectedLayer();
  if (!L || !L.visible || !App.showBox) return;
  const b = Layers.bounds(L);
  const ctx = drawingContext;
  ctx.save();
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(Math.round(b.x) + 0.5, Math.round(b.y) + 0.5, Math.round(b.w), Math.round(b.h));
  ctx.restore();
}
App.showBox = true;

// ---------------------------------------------------------------------
function bindInput() {
  // --- Buttons in the top bar ---
  const fileInput = document.getElementById('file-input');
  const projInput = document.getElementById('project-input');
  document.getElementById('btn-import').onclick = () => fileInput.click();
  document.getElementById('btn-save').onclick = () => IO.saveProject();
  document.getElementById('btn-open').onclick = () => projInput.click();
  document.getElementById('btn-play').onclick = () => App.togglePlay();
  document.getElementById('btn-undo').onclick = () => History.undo();
  document.getElementById('btn-redo').onclick = () => History.redo();
  document.getElementById('btn-help').onclick = () => Help.open();

  // Any finished change in the side panels → remember it for undo
  for (const id of ['left', 'right']) {
    document.getElementById(id).addEventListener('change', () => History.commitSoon());
  }

  // Undo / redo / help shortcuts (handled here so Ctrl combos work everywhere)
  window.addEventListener('keydown', (e) => {
    const el = document.activeElement;
    const typing = el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && el.type === 'text'));
    if (e.key === 'Escape' && Help.isOpen()) { Help.close(); return; }
    if (typing) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); History.undo(); }
    else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); History.redo(); }
    else if (e.key === '?') { Help.isOpen() ? Help.close() : Help.open(); }
  });

  // Warn before closing the tab with unsaved work
  window.addEventListener('beforeunload', (e) => {
    if (History.dirty && State.layers.length) { e.preventDefault(); e.returnValue = ''; }
  });
  document.getElementById('sel-quality').onchange = (e) => {
    previewScale = +e.target.value;
    App.makePreviewBuffer();
    e.target.blur();
  };
  document.getElementById('btn-box').onchange = (e) => { App.showBox = e.target.checked; };
  fileInput.onchange = () => { IO.importFiles(fileInput.files); fileInput.value = ''; };
  projInput.onchange = () => { if (projInput.files[0]) IO.openProjectFile(projInput.files[0]); projInput.value = ''; };

  // --- Drag & drop files anywhere on the page ---
  window.addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('dragging'); });
  window.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    document.body.classList.remove('dragging');
    const files = [...e.dataTransfer.files];
    const proj = files.find((f) => f.name.endsWith('.json'));
    if (proj) IO.openProjectFile(proj);
    else IO.importFiles(files);
  });

  // --- Click / drag layers on the canvas ---
  const cnv = document.querySelector('#stage canvas');
  let drag = null;
  const toCanvas = (e) => {
    const r = cnv.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * State.canvas.w, (e.clientY - r.top) / r.height * State.canvas.h];
  };
  cnv.addEventListener('pointerdown', (e) => {
    const [px, py] = toCanvas(e);
    // Topmost visible layer under the cursor (transparent pixels are ignored)
    const hit = [...State.layers].reverse().find((L) => L.visible && Layers.hit(L, px, py));
    const L = hit || selectedLayer();
    if (hit && hit.id !== State.selectedId) { State.selectedId = hit.id; App.refresh(); }
    if (!L) return;
    drag = { L, dx: px - L.x, dy: py - L.y };
    cnv.setPointerCapture(e.pointerId);
  });
  cnv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const [px, py] = toCanvas(e);
    drag.L.x = Math.round(px - drag.dx);
    drag.L.y = Math.round(py - drag.dy);
    Inspector.syncPosition();
  });
  const end = () => { if (drag) History.commitSoon(); drag = null; };
  cnv.addEventListener('pointerup', end);
  cnv.addEventListener('pointercancel', end);
}

function keyPressed() {
  const el = document.activeElement;
  const typing = el && (el.tagName === 'SELECT' || el.tagName === 'TEXTAREA' ||
                        (el.tagName === 'INPUT' && el.type !== 'range' && el.type !== 'checkbox'));
  if (typing) return;
  if (Exporter.busy || Help.isOpen()) return;
  if (keyIsDown(CONTROL) || keyIsDown(91) || keyIsDown(93)) return;   // Ctrl / Cmd combos are not shortcuts here
  if (key === ' ') { App.togglePlay(); return false; }
  if (key === 's' || key === 'S') Exporter.png(GlobalPanel.exportOpts.scale);
  if (key === 'r' || key === 'R') Exporter.mp4(GlobalPanel.exportOpts.scale, GlobalPanel.exportOpts.loops);
  if (!State.playing && keyCode === RIGHT_ARROW) State.frame = (State.frame + 1) % loopFrames();
  if (!State.playing && keyCode === LEFT_ARROW) State.frame = (State.frame - 1 + loopFrames()) % loopFrames();
}
