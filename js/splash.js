// =====================================================================
// splash.js — the opening screen.
//
// The word "relic" fades in on black, holds for a moment, then the whole
// screen fades into the app. Click or press any key to skip.
// Plain DOM + CSS (no p5), so it runs while the app loads underneath.
// =====================================================================

(function () {
  const T = { in: 250, inDur: 800, out: 2200, outDur: 700 };   // milliseconds
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) { T.inDur = 1; T.out = 900; T.outDur = 300; }

  const root = document.createElement('div');
  root.id = 'splash';
  const word = document.createElement('div');
  word.className = 'splash-word';
  word.textContent = 'relic';
  const skip = document.createElement('div');
  skip.className = 'splash-skip';
  skip.textContent = 'click to skip';
  root.append(word, skip);
  document.body.appendChild(root);

  let done = false, outTimer = null;

  function fadeIn() {
    word.style.transition = `opacity ${T.inDur}ms ease`;
    word.style.opacity = '1';
  }

  function fadeOut(ms) {
    if (done) return;
    clearTimeout(outTimer);
    root.style.transition = `opacity ${ms}ms ease`;
    root.style.opacity = '0';
    outTimer = setTimeout(finish, ms);
  }

  function finish() {
    if (done) return;
    done = true;
    root.remove();
    window.removeEventListener('keydown', onKey, true);
  }

  // Wait for the logo font (max 600 ms) so the word doesn't swap fonts mid-fade
  const fontReady = document.fonts && document.fonts.load
    ? Promise.race([document.fonts.load('700 64px "Barlow Condensed"'), new Promise((r) => setTimeout(r, 600))])
    : Promise.resolve();
  fontReady.then(() => {
    if (done) return;
    setTimeout(fadeIn, T.in);
    outTimer = setTimeout(() => fadeOut(T.outDur), T.out);
  });

  // any click or key skips; the key is swallowed so it doesn't also trigger an app shortcut
  root.addEventListener('pointerdown', () => fadeOut(300));
  function onKey(e) {
    e.stopPropagation(); e.preventDefault();
    fadeOut(300);
  }
  window.addEventListener('keydown', onKey, true);
})();
