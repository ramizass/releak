// =====================================================================
// ui/help.js — the "?" help / about window and the small-screen notice.
// Open with the ? button or the ? key; close with ×, Esc or a click outside.
// =====================================================================

const Help = {
  el: null,

  html: `
    <div class="help-box">
      <button class="help-close" aria-label="Close">×</button>
      <h2>releak</h2>
      <p class="help-lead">Signal effects for artwork. Turn layered images into motion posters
      that behave like radio signals, then export PNG or MP4.</p>

      <h3>QUICK START</h3>
      <ol>
        <li>Drop PNG / JPG files on the page. Each file becomes a layer.</li>
        <li>Select a layer and pick a <b>render mode</b> (Particles, SSTV, Radar, ASCII…).</li>
        <li>Add <b>modifiers</b> (ghosting, packet loss) and <b>overlays</b> (halo, interference, grain).</li>
        <li>Choose a palette, then <b>Save PNG</b> or <b>Record MP4</b>. Loops are seamless.</li>
        <li><b>Save project</b> keeps everything, images included, in one .releak.json file.</li>
      </ol>
      <div class="row"><button id="help-example">Open the example project</button></div>

      <h3>SHORTCUTS</h3>
      <table>
        <tr><td>Space</td><td>pause / play</td></tr>
        <tr><td>← / →</td><td>step one frame (paused)</td></tr>
        <tr><td>Ctrl + Z</td><td>undo</td></tr>
        <tr><td>Ctrl + Shift + Z · Ctrl + Y</td><td>redo</td></tr>
        <tr><td>S</td><td>save PNG</td></tr>
        <tr><td>R</td><td>record MP4</td></tr>
        <tr><td>?</td><td>this window</td></tr>
      </table>

      <h3>THE SIGNAL</h3>
      <p>Every effect follows one shared signal-to-noise ratio (SNR) that rises and falls once
      per loop. Low SNR: the image breaks into noise. High SNR: it comes back into focus.</p>

      <h3>WHY “RELEAK”</h3>
      <p><b>Relic</b> radiation is the faint glow left from the Big Bang, first found in 1964 as
      stubborn noise in a radio antenna. <b>Spectral leakage</b> is signal energy spilling into
      places it shouldn't be. Releak sits between the two: images that leak back out of the noise.</p>

      <h3>PRIVACY</h3>
      <p>Your images are processed in your browser. They are never uploaded anywhere.</p>

      <p class="help-foot">made by @sankarawr · p5.js · WebCodecs</p>
    </div>`,

  open() {
    if (!this.el) {
      this.el = document.createElement('div');
      this.el.id = 'help';
      this.el.innerHTML = this.html;
      document.body.appendChild(this.el);
      this.el.addEventListener('pointerdown', (e) => { if (e.target === this.el) this.close(); });
      this.el.querySelector('.help-close').onclick = () => this.close();
      this.el.querySelector('#help-example').onclick = () => { this.close(); IO.openExample(); };
    }
    this.el.classList.add('show');
  },

  close() { if (this.el) this.el.classList.remove('show'); },
  isOpen() { return !!(this.el && this.el.classList.contains('show')); },
};

// Releak needs a big screen (panels + canvas). On small screens, say so once.
function smallScreenNotice() {
  if (window.innerWidth >= 900) return;
  const n = document.createElement('div');
  n.id = 'small-screen';
  n.innerHTML = `<div><strong>releak works best on a computer.</strong><br>
    The editor needs a wide screen and a mouse.<br><br>
    <button>Continue anyway</button></div>`;
  n.querySelector('button').onclick = () => n.remove();
  document.body.appendChild(n);
}
