/* Writer – a distraction-free Markdown writing mode in the spirit of iA Writer.
   Writer.open({ title, value, onChange, onClose, upload, listImages, resolve, details })
     upload(file)   -> Promise<path>   (stores an image, returns its site path)
     listImages()   -> Promise<[{path, url}]>
     resolve(path)  -> url for previews
     details        -> optional DOM node shown in the "Info" drawer               */
(function (global) {
  var md = global.Markdown;
  var localImages = {}; // path -> object URL for images not yet deployed

  /* In-page dialogs (native prompt/confirm are blocked in some embeds and feel out of place). */
  function dialog(message, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var back = el('div', 'w-dialog-back'), box = el('form', 'w-dialog');
      var msg = el('p', 'w-dialog-msg', message), input = null;
      box.appendChild(msg);
      if (opts.input) { input = el('input'); input.type = 'text'; input.value = opts.value || ''; input.placeholder = opts.placeholder || ''; box.appendChild(input); }
      var row = el('div', 'w-dialog-row');
      var cancel = el('button', 'w-btn txt', opts.cancel || 'Abbrechen'); cancel.type = 'button';
      var ok = el('button', 'w-btn txt strong', opts.ok || 'OK'); ok.type = 'submit';
      row.append(cancel, ok); box.appendChild(row); back.appendChild(box); document.body.appendChild(back);
      function finish(v) { document.removeEventListener('keydown', esc, true); back.remove(); resolve(v); }
      function esc(e) { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); finish(null); } }
      document.addEventListener('keydown', esc, true);
      cancel.onclick = function () { finish(null); };
      back.addEventListener('mousedown', function (e) { if (e.target === back) finish(null); });
      box.onsubmit = function (e) { e.preventDefault(); finish(input ? input.value : true); };
      setTimeout(function () { (input || ok).focus(); if (input) input.select(); }, 20);
    });
  }
  function ask(message, value, placeholder) { return dialog(message, { input: true, value: value, placeholder: placeholder }); }
  function confirmBox(message, okLabel) { return dialog(message, { ok: okLabel || 'Löschen' }).then(function (v) { return !!v; }); }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function open(opts) {
    var root = el('div', 'writer');
    var bar = el('div', 'w-bar');
    var title = el('div', 'w-title', opts.title || '');
    var tools = el('div', 'w-tools');
    var right = el('div', 'w-right');
    var stage = el('div', 'w-stage');
    var ta = el('textarea', 'w-text');
    var preview = el('article', 'w-preview prose');
    var foot = el('div', 'w-foot');
    var count = el('span', 'w-count');
    var hint = el('span', 'w-hint', 'Markdown · ⌘B fett · ⌘I kursiv · ⌘K Link · ⇧⌘I Bild · ⌘1–3 Überschrift · ⌘P Vorschau · Esc fertig');
    var drawer = el('aside', 'w-drawer');
    var dropzone = el('div', 'w-drop', 'Bild hier ablegen');

    ta.value = opts.value || '';
    ta.spellcheck = true;
    ta.setAttribute('placeholder', 'Schreib einfach los …');

    var B = [
      ['H', 'Überschrift (⌘1–3)', function () { heading(); }],
      ['B', 'Fett (⌘B)', function () { wrap('**', '**', 'fett'); }],
      ['I', 'Kursiv (⌘I)', function () { wrap('*', '*', 'kursiv'); }],
      ['❝', 'Zitat', function () { prefixLines('> '); }],
      ['•', 'Liste', function () { prefixLines('- '); }],
      ['1.', 'Nummerierte Liste', function () { prefixLines('1. '); }],
      ['🔗', 'Link (⌘K)', function () { link(); }],
      ['▣', 'Bild (⇧⌘I)', function () { image(); }],
      ['—', 'Trennlinie', function () { insert('\n\n---\n\n'); }]
    ];
    B.forEach(function (b) {
      var btn = el('button', 'w-btn', b[0]); btn.type = 'button'; btn.title = b[1];
      btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
      btn.addEventListener('click', function () { b[2](); ta.focus(); });
      tools.appendChild(btn);
    });

    var previewBtn = el('button', 'w-btn txt', 'Vorschau'); previewBtn.type = 'button';
    var focusBtn = el('button', 'w-btn txt', 'Fokus'); focusBtn.type = 'button'; focusBtn.title = 'Typewriter-Modus: aktuelle Zeile bleibt in der Mitte';
    var infoBtn = el('button', 'w-btn txt', 'Info'); infoBtn.type = 'button';
    var doneBtn = el('button', 'w-btn txt strong', 'Fertig'); doneBtn.type = 'button';
    if (!opts.details) infoBtn.style.display = 'none';
    else drawer.appendChild(opts.details);
    right.append(focusBtn, previewBtn, infoBtn, doneBtn);
    bar.append(title, tools, right);
    stage.append(ta, preview);
    foot.append(count, hint);
    root.append(bar, stage, foot, drawer, dropzone);
    document.body.appendChild(root);
    document.body.classList.add('writing');
    setTimeout(function () { ta.focus(); autosize(); }, 30);

    /* ---- editing helpers ---- */
    function sel() { return { s: ta.selectionStart, e: ta.selectionEnd, t: ta.value.slice(ta.selectionStart, ta.selectionEnd) }; }
    function replace(s, e, text, selStart, selEnd) {
      ta.focus(); ta.setSelectionRange(s, e);
      // execCommand keeps the native undo stack (⌘Z) intact where supported
      if (!document.execCommand || !document.execCommand('insertText', false, text)) {
        ta.value = ta.value.slice(0, s) + text + ta.value.slice(e);
      }
      ta.setSelectionRange(selStart != null ? selStart : s + text.length, selEnd != null ? selEnd : s + text.length);
      changed();
    }
    function insert(text) { var x = sel(); replace(x.s, x.e, text); }
    function wrap(a, b, placeholder) {
      var x = sel();
      var before = ta.value.slice(x.s - a.length, x.s), after = ta.value.slice(x.e, x.e + b.length);
      if (before === a && after === b) { // toggle off
        replace(x.s - a.length, x.e + b.length, x.t, x.s - a.length, x.e - a.length); return;
      }
      var inner = x.t || placeholder;
      replace(x.s, x.e, a + inner + b, x.s + a.length, x.s + a.length + inner.length);
    }
    function lineRange() {
      var v = ta.value, s = v.lastIndexOf('\n', ta.selectionStart - 1) + 1, e = v.indexOf('\n', ta.selectionEnd);
      if (e < 0) e = v.length; return { s: s, e: e, t: v.slice(s, e) };
    }
    function prefixLines(p) {
      var r = lineRange(), lines = r.t.split('\n');
      var all = lines.every(function (l) { return l.indexOf(p) === 0; });
      var out = lines.map(function (l, i) {
        if (all) return l.slice(p.length);
        var pp = p === '1. ' ? (i + 1) + '. ' : p;
        return pp + l.replace(/^(#{1,6} |> |- |\d+\. )/, '');
      }).join('\n');
      replace(r.s, r.e, out, r.s, r.s + out.length);
    }
    function heading(level) {
      var r = lineRange(), m = r.t.match(/^(#{1,6}) /), cur = m ? m[1].length : 0;
      var next = level != null ? (cur === level ? 0 : level) : (cur >= 3 ? 0 : cur + 1);
      var text = (next ? new Array(next + 1).join('#') + ' ' : '') + r.t.replace(/^#{1,6} /, '');
      replace(r.s, r.e, text, r.s + text.length, r.s + text.length);
    }
    function link() {
      var x = sel();
      var guess = /^https?:\/\//.test(x.t) ? x.t : '';
      ask('Link-Adresse', guess || 'https://', 'https://… oder mailto:…').then(function (url) {
        if (!url || url === 'https://') { ta.focus(); return; }
        var text = guess ? 'Linktext' : (x.t || 'Linktext');
        var out = '[' + text + '](' + url.trim() + ')';
        replace(x.s, x.e, out, x.s + 1, x.s + 1 + text.length);
      });
    }
    function insertImage(path, alt) {
      var at = ta.value.indexOf('\n', ta.selectionEnd); if (at < 0) at = ta.value.length; alt = alt || 'Bildbeschreibung';
      var pre = at > 0 && ta.value[at - 1] !== '\n' ? '\n\n' : '';
      var out = pre + '![' + alt + '](' + path + ')' + (at < ta.value.length ? '\n' : '\n');
      replace(at, at, out, at + pre.length + 2, at + pre.length + 2 + alt.length);
    }
    function uploadFiles(files) {
      if (!opts.upload) return;
      Array.prototype.forEach.call(files, function (f) {
        if (!/^image\//.test(f.type)) return;
        var token = '![Lade ' + f.name + ' hoch …]()';
        insert(token);
        opts.upload(f).then(function (path) {
          localImages[path] = URL.createObjectURL(f);
          var i = ta.value.indexOf(token);
          var alt = f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
          if (i > -1) replace(i, i + token.length, '![' + alt + '](' + path + ')');
          else insertImage(path, alt);
        }).catch(function (err) {
          var i = ta.value.indexOf(token);
          if (i > -1) replace(i, i + token.length, '');
          dialog('Upload fehlgeschlagen: ' + err.message, { ok: 'OK', cancel: 'Schließen' });
        });
      });
    }
    function image() {
      var pop = el('div', 'w-pop');
      var up = el('button', 'w-btn txt strong', 'Vom Computer hochladen …'); up.type = 'button';
      var url = el('button', 'w-btn txt', 'Bild-URL einfügen'); url.type = 'button';
      var close = el('button', 'w-btn txt', 'Abbrechen'); close.type = 'button';
      var grid = el('div', 'w-grid', 'Lade vorhandene Bilder …');
      var file = el('input'); file.type = 'file'; file.accept = 'image/*'; file.multiple = true; file.hidden = true;
      pop.append(el('p', 'w-pop-title', 'Bild einfügen'), up, url, close, grid, file);
      root.appendChild(pop);
      function done() { pop.remove(); ta.focus(); }
      close.onclick = done;
      up.onclick = function () { file.click(); };
      file.onchange = function () { done(); uploadFiles(file.files); };
      url.onclick = function () { pop.remove(); ask('Bild-URL', 'https://').then(function (u) { ta.focus(); if (u && u !== 'https://') insertImage(u.trim()); }); };
      (opts.listImages ? opts.listImages() : Promise.resolve([])).then(function (imgs) {
        grid.textContent = imgs.length ? '' : 'Noch keine hochgeladenen Bilder.';
        imgs.forEach(function (img) {
          var b = el('button', 'w-thumb'); b.type = 'button'; b.title = img.path;
          var im = el('img'); im.src = img.url; im.loading = 'lazy'; b.appendChild(im);
          b.onclick = function () { done(); insertImage(img.path); };
          grid.appendChild(b);
        });
      }).catch(function () { grid.textContent = ''; });
    }

    /* ---- preview, stats, sizing ---- */
    function resolve(src) {
      if (localImages[src]) return localImages[src];
      return opts.resolve ? opts.resolve(src) : src;
    }
    function renderPreview() {
      preview.innerHTML = md.render(ta.value);
      preview.querySelectorAll('img').forEach(function (img) { img.src = resolve(img.getAttribute('src')); });
    }
    function stats() {
      var words = (ta.value.match(/[\wÀ-ž'’-]+/g) || []).length;
      count.textContent = words + ' Wörter · ' + ta.value.length + ' Zeichen · ' + Math.max(1, Math.round(words / 220)) + ' Min. Lesezeit';
    }
    function autosize() { ta.style.height = 'auto'; ta.style.height = Math.max(ta.scrollHeight, window.innerHeight * 0.6) + 'px'; }
    function typewriter() {
      if (!root.classList.contains('focus')) return;
      // keep caret line roughly centred
      var before = ta.value.slice(0, ta.selectionStart).split('\n').length;
      var lh = parseFloat(getComputedStyle(ta).lineHeight) || 30;
      var y = ta.offsetTop + before * lh;
      stage.scrollTo({ top: y - stage.clientHeight / 2, behavior: 'smooth' });
    }
    function changed() { opts.onChange && opts.onChange(ta.value); stats(); autosize(); if (root.classList.contains('show-preview')) renderPreview(); }

    ta.addEventListener('input', function () { changed(); typewriter(); });
    ta.addEventListener('keyup', function (e) { if (/Arrow|Enter/.test(e.key)) typewriter(); });
    ta.addEventListener('click', typewriter);

    /* Smart lists: Enter continues a list, Enter on an empty item ends it. Tab indents. */
    ta.addEventListener('keydown', function (e) {
      var mod = e.metaKey || e.ctrlKey;
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'b') { e.preventDefault(); wrap('**', '**', 'fett'); return; }
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'i') { e.preventDefault(); wrap('*', '*', 'kursiv'); return; }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'i') { e.preventDefault(); image(); return; }
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); link(); return; }
      if (mod && /^[1-3]$/.test(e.key)) { e.preventDefault(); heading(+e.key); return; }
      if (e.key === 'Tab') {
        e.preventDefault();
        var r = lineRange();
        if (e.shiftKey) { var o = r.t.split('\n').map(function (l) { return l.replace(/^ {1,2}/, ''); }).join('\n'); replace(r.s, r.e, o, r.s, r.s + o.length); }
        else if (ta.selectionStart !== ta.selectionEnd) { var n = r.t.split('\n').map(function (l) { return '  ' + l; }).join('\n'); replace(r.s, r.e, n, r.s, r.s + n.length); }
        else insert('  ');
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey && !mod) {
        var lr = lineRange(); var m = lr.t.match(/^(\s*)([-*+] |(\d+)\. |> )/);
        if (m && ta.selectionStart === ta.selectionEnd && ta.selectionStart === lr.e) {
          e.preventDefault();
          if (lr.t.trim() === m[2].trim()) { replace(lr.s, lr.e, ''); return; }
          var next = m[3] ? (+m[3] + 1) + '. ' : m[2];
          insert('\n' + m[1] + next);
        }
      }
    });

    ta.addEventListener('paste', function (e) {
      var items = (e.clipboardData && e.clipboardData.files) || [];
      if (items.length) { e.preventDefault(); uploadFiles(items); return; }
      // pasting a URL over selected text makes a link
      var text = e.clipboardData && e.clipboardData.getData('text/plain');
      var x = sel();
      if (x.t && text && /^https?:\/\/\S+$/.test(text.trim())) { e.preventDefault(); replace(x.s, x.e, '[' + x.t + '](' + text.trim() + ')'); }
    });
    var dragDepth = 0;
    root.addEventListener('dragenter', function (e) { if (e.dataTransfer.types.indexOf('Files') > -1) { dragDepth++; root.classList.add('dragging'); } });
    root.addEventListener('dragleave', function () { if (--dragDepth <= 0) { dragDepth = 0; root.classList.remove('dragging'); } });
    root.addEventListener('dragover', function (e) { e.preventDefault(); });
    root.addEventListener('drop', function (e) { e.preventDefault(); dragDepth = 0; root.classList.remove('dragging'); uploadFiles(e.dataTransfer.files); });

    function togglePreview() { root.classList.toggle('show-preview'); previewBtn.classList.toggle('on'); if (root.classList.contains('show-preview')) renderPreview(); else ta.focus(); }
    previewBtn.onclick = togglePreview;
    focusBtn.onclick = function () { root.classList.toggle('focus'); focusBtn.classList.toggle('on'); typewriter(); ta.focus(); };
    infoBtn.onclick = function () { root.classList.toggle('info'); infoBtn.classList.toggle('on'); };
    function close() {
      document.removeEventListener('keydown', globalKeys);
      root.remove(); document.body.classList.remove('writing');
      opts.onClose && opts.onClose(ta.value);
    }
    doneBtn.onclick = close;
    function globalKeys(e) {
      var mod = e.metaKey || e.ctrlKey;
      if (mod && (e.key.toLowerCase() === 'p' || e.key.toLowerCase() === 'r')) { e.preventDefault(); togglePreview(); }
      else if (e.key === 'Escape') {
        var pop = root.querySelector('.w-pop');
        if (pop) pop.remove(); else if (root.classList.contains('info')) infoBtn.click(); else close();
      }
      else if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); opts.onSave && opts.onSave(); }
    }
    document.addEventListener('keydown', globalKeys);

    // calm chrome: hide bars while typing, show on mouse move (like iA)
    var idle;
    ta.addEventListener('keydown', function () { root.classList.add('typing'); });
    root.addEventListener('mousemove', function () { root.classList.remove('typing'); clearTimeout(idle); });

    stats();
    return { close: close, textarea: ta };
  }

  global.Writer = { open: open, ask: ask, confirm: confirmBox };
})(window);
