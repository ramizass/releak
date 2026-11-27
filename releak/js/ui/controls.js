// =====================================================================
// ui/controls.js — small helpers that build panel controls.
// Every control is bound to obj[key]: moving it changes the value directly.
// =====================================================================

const Controls = {
  el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  },

  // A titled block. Click the title to fold it away (remembered while the app is open).
  // onReset (optional) adds a small "reset" link that restores default values.
  collapsed: new Set(),
  section(parent, title, onReset) {
    const s = this.el('section', 'sec');
    const h = this.el('h3', '', title);
    if (onReset) {
      const r = this.el('span', 'reset', 'reset');
      r.title = 'Restore default values';
      r.addEventListener('click', (e) => { e.stopPropagation(); onReset(); });
      h.appendChild(r);
    }
    h.addEventListener('click', () => {
      s.classList.toggle('collapsed');
      if (s.classList.contains('collapsed')) this.collapsed.add(title); else this.collapsed.delete(title);
    });
    if (this.collapsed.has(title)) s.classList.add('collapsed');
    s.appendChild(h);
    parent.appendChild(s);
    return s;
  },

  // spec: { label, min, max, step, heavy, fmt }
  // heavy → value applied when the slider is released (for expensive updates)
  range(parent, obj, key, spec, onChange) {
    const row = this.el('div', 'ctl');
    const lab = this.el('label', '', spec.label);
    const inp = this.el('input');
    Object.assign(inp, { type: 'range', min: spec.min, max: spec.max, step: spec.step, value: obj[key] });
    const val = this.el('span', 'val');
    const dec = spec.step < 1 ? (String(spec.step).split('.')[1] || '').length : 0;
    const show = () => { val.textContent = spec.fmt ? spec.fmt(+inp.value) : (+inp.value).toFixed(dec); };
    show();
    inp.addEventListener('input', () => {
      show();
      if (!spec.heavy) { obj[key] = +inp.value; if (onChange) onChange(); }
    });
    inp.addEventListener('change', () => {
      if (spec.heavy) { obj[key] = +inp.value; if (onChange) onChange(); }
      inp.blur();                             // give keyboard shortcuts back to the app
    });
    row.append(lab, inp, val);
    parent.appendChild(row);
    return inp;
  },

  select(parent, obj, key, label, options, onChange) {
    const row = this.el('div', 'ctl');
    const lab = this.el('label', '', label);
    const sel = this.el('select');
    for (const [text, value] of Object.entries(options)) {
      const o = this.el('option', '', text);
      o.value = String(value);
      o._raw = value;                         // keep the original type
      o.selected = obj[key] === value;
      sel.appendChild(o);
    }
    sel.addEventListener('change', () => {
      obj[key] = sel.options[sel.selectedIndex]._raw;
      sel.blur();
      if (onChange) onChange();
    });
    row.append(lab, sel);
    sel.classList.add('wide');
    parent.appendChild(row);
    return sel;
  },

  check(parent, obj, key, label, onChange) {
    const row = this.el('label', 'chk');
    const inp = this.el('input');
    inp.type = 'checkbox';
    inp.checked = !!obj[key];
    inp.addEventListener('change', () => { obj[key] = inp.checked; if (onChange) onChange(); });
    row.append(inp, document.createTextNode(label));
    parent.appendChild(row);
    return inp;
  },

  color(parent, obj, key, label, onChange) {
    const row = this.el('div', 'ctl');
    const lab = this.el('label', '', label);
    const inp = this.el('input');
    inp.type = 'color';
    inp.value = obj[key];
    const val = this.el('span', 'val', obj[key].toUpperCase());
    inp.addEventListener('input', () => {
      obj[key] = inp.value;
      val.textContent = inp.value.toUpperCase();
      if (onChange) onChange();
    });
    row.append(lab, inp, val);
    parent.appendChild(row);
    return inp;
  },

  text(parent, obj, key, label, onChange) {
    const row = this.el('div', 'ctl');
    const lab = this.el('label', '', label);
    const inp = this.el('input', 'wide');
    inp.type = 'text';
    inp.value = obj[key];
    inp.addEventListener('input', () => { obj[key] = inp.value; if (onChange) onChange(); });
    row.append(lab, inp);
    parent.appendChild(row);
    return inp;
  },

  button(parent, label, fn, cls) {
    const b = this.el('button', cls || '', label);
    b.addEventListener('click', (e) => { e.stopPropagation(); fn(); b.blur(); });
    parent.appendChild(b);
    return b;
  },

  // Build sliders/selects from an effect's params schema
  fromSchema(parent, schema, obj, onChange) {
    for (const [key, spec] of Object.entries(schema)) {
      if (spec.type === 'select') this.select(parent, obj, key, spec.label, spec.options, onChange);
      else if (spec.type === 'check') this.check(parent, obj, key, spec.label, onChange);
      else this.range(parent, obj, key, spec, onChange);
    }
  },

  // Run fn at most once every `ms` after the last call (for color pickers etc.)
  debounce(fn, ms) {
    let id = null;
    return (...args) => { clearTimeout(id); id = setTimeout(() => fn(...args), ms); };
  },
};
