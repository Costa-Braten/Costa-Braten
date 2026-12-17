/* Editor: every part of the site is a plain Markdown document.
   Saving writes content/site.json back to GitHub; the site rebuilds in about a minute. */
(function () {
  var $ = function (s) { return document.querySelector(s); };
  var cfg = {}, site = null, sha = null, saved = '', demo = false;
  var cur = { doc: 'start', lang: 'de' };
  var localImages = {};            // freshly uploaded images, shown in the preview before they are online

  /* ---------- documents ---------- */
  function C(lang) { return site.content[lang]; }
  function legal(lang, i) { return (C(lang).pages || []).filter(function (p) { return p.legal; })[i]; }
  function splitH1(text) {
    var m = text.match(/^\s*#\s+(.+)\n?/);
    return m ? { title: m[1].trim(), rest: text.slice(m[0].length).trim() } : { title: '', rest: text.trim() };
  }
  function legalDoc(i, name) {
    return {
      name: name, hint: '# Titel, darunter der Text.',
      get: function (l) { var p = legal(l, i); return p ? '# ' + (p.heading || p.title) + '\n\n' + p.body : ''; },
      set: function (l, t) { var p = legal(l, i); if (!p) return; var s = splitH1(t); if (s.title) { p.title = s.title; p.heading = s.title; } p.body = s.rest; }
    };
  }
  var DOCS = {
    start: {
      name: 'Start', hint: 'Oben das Foto (neues Bild einfach reinziehen), dann # Begrüßung, darunter dein Text.',
      get: function (l) {
        var c = C(l), img = site.photoWide || site.photo;
        return (img ? '![](' + img + ')\n\n' : '') + '# ' + (c.hello || '') + '\n\n' + (c.intro || '');
      },
      set: function (l, t) {
        var m = t.match(/^\s*!\[[^\]]*\]\(([^)\s]+)\)\s*\n?/);
        if (m) { site.photoWide = m[1]; t = t.slice(m[0].length); }
        var s = splitH1(t), c = C(l);
        c.hello = s.title; c.intro = s.rest;
      }
    },
    passage: {
      name: 'Playful Passage', hint: '# Titel, dann dein Text. Letzte Zeile *kursiv* = Kleingedrucktes unter dem Feld.',
      get: function (l) {
        var n = C(l).newsletter || {};
        return '# ' + (n.title || '') + '\n\n' + (n.text || '') + (n.pitch ? '\n\n*' + n.pitch + '*' : '');
      },
      set: function (l, t) {
        var n = C(l).newsletter = C(l).newsletter || {}, s = splitH1(t), body = s.rest;
        var m = body.match(/\n*\s*[*_]([^*_\n]+)[*_]\s*$/);
        n.pitch = m ? m[1].trim() : '';
        if (m) body = body.slice(0, m.index);
        n.title = s.title; n.text = body.trim();
      }
    },
    guestbook: {
      name: 'Gästebuch', shared: true, hint: 'Ein Eintrag: ## Name · 2026-12-24, darunter der Text. Neueste nach oben.',
      get: function () {
        return (site.guestbook || []).map(function (e) {
          return '## ' + (e.name || '') + (e.date ? ' · ' + e.date : '') + '\n\n' + (e.text || '');
        }).join('\n\n');
      },
      set: function (l, t) {
        site.guestbook = t.split(/^##\s+/m).slice(1).map(function (block) {
          var nl = block.indexOf('\n'), head = (nl < 0 ? block : block.slice(0, nl)).split('·');
          return { name: head[0].trim(), date: (head[1] || '').trim(), text: (nl < 0 ? '' : block.slice(nl)).trim() };
        }).filter(function (e) { return e.name || e.text; });
      }
    },
    impressum: legalDoc(0, 'Impressum'),
    datenschutz: legalDoc(1, 'Datenschutz'),
    seo: {
      name: 'Google', hint: '# Titel (Browser-Tab und Google), darunter die Beschreibung für Suchergebnisse.',
      get: function (l) { return '# ' + (C(l).title || '') + '\n\n' + (C(l).description || ''); },
      set: function (l, t) { var s = splitH1(t); C(l).title = s.title; C(l).description = s.rest.replace(/\s*\n\s*/g, ' '); }
    }
  };

  /* ---------- GitHub ---------- */
  function api(path, opts) {
    opts = opts || {};
    return fetch('https://api.github.com/repos/' + cfg.owner + '/' + cfg.repo + '/contents/' + path, {
      method: opts.method || 'GET',
      headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json' },
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.message || r.status); e.status = r.status; throw e; }
        return j;
      });
    });
  }
  function file(p) { return (cfg.dir ? cfg.dir.replace(/\/$/, '') + '/' : '') + p; }
  var b64 = function (s) { return btoa(unescape(encodeURIComponent(s))); };
  var unb64 = function (s) { return decodeURIComponent(escape(atob(s.replace(/\n/g, '')))); };

  function load() {
    if (demo) return fetch('../content/site.json', { cache: 'no-store' }).then(function (r) { return r.json(); });
    return api(file('content/site.json') + '?ref=' + encodeURIComponent(cfg.branch)).then(function (j) {
      sha = j.sha; return JSON.parse(unb64(j.content));
    });
  }
  /* ---------- German is the source: changed German documents are translated into the other languages ---------- */
  var deSnap = {};
  function snapDe() { Object.keys(DOCS).forEach(function (k) { if (!DOCS[k].shared) deSnap[k] = DOCS[k].get('de'); }); }
  function gtx(text, tl) {
    var body = 'q=' + encodeURIComponent(text);
    var url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=de&tl=' + tl + '&dt=t';
    var once = function () {
      return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body: body })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (j) { return j[0].map(function (x) { return x[0]; }).join(''); });
    };
    return once().catch(function () { return new Promise(function (r) { setTimeout(r, 1500); }).then(once); });
  }
  function translateMd(md, tl) {
    var keep = [];
    // links and images become reference marks ([text][0]) so translation cannot break them
    var src = md.replace(/(!?)\[([^\]]*)\]\(([^)\s]+)\)/g, function (m, bang, txt, url) {
      keep.push({ img: !!bang, url: url }); return bang + '[' + txt + '][' + (keep.length - 1) + ']';
    });
    var parts = [], buf = '';
    src.split(/\n{2,}/).forEach(function (p) {
      if (buf && (buf.length + p.length) > 1800) { parts.push(buf); buf = ''; }
      buf += (buf ? '\n\n' : '') + p;
    });
    if (buf) parts.push(buf);
    return parts.reduce(function (acc, part) {
      return acc.then(function (out) { return gtx(part, tl).then(function (t) { return out.concat(t); }); });
    }, Promise.resolve([])).then(function (out) {
      return out.join('\n\n').replace(/(!?)\[([^\]]*)\]\s*\[(\d+)\]/g, function (m, bang, txt, i) {
        var k = keep[+i]; return k ? (k.img ? '!' : '') + '[' + txt.trim() + '](' + k.url + ')' : m;
      }).replace(/\*\* ([^*]+?) \*\*/g, '**$1**').replace(/^(#+)([^#\s])/gm, '$1 $2')
        .replace(/playful passage/gi, 'Playful Passage').replace(/daniel geronimo stofft/gi, 'Daniel Geronimo Stofft');
    });
  }
  function translateChanged() {
    var todo = Object.keys(deSnap).filter(function (k) { return DOCS[k].get('de') !== deSnap[k]; });
    var langs = site.languages.map(function (l) { return l.code; }).filter(function (c) { return c !== 'de' && C(c); });
    if (!todo.length || !langs.length) return Promise.resolve(true);
    status('Übersetze …');
    var jobs = [];
    todo.forEach(function (k) { langs.forEach(function (l) {
      jobs.push(function () { return translateMd(DOCS[k].get('de'), l).then(function (t) { DOCS[k].set(l, t); }); });
    }); });
    return jobs.reduce(function (p, job) { return p.then(job); }, Promise.resolve())
      .then(function () { snapDe(); if (cur.lang !== 'de') show(); return true; })
      .catch(function () { return false; });
  }

  function save() {
    sync();
    translateChanged().then(function (ok) { put(ok); });
  }
  function put(translated) {
    var text = JSON.stringify(site, null, 2) + '\n';
    if (text === saved) { status('Nichts zu speichern'); return; }
    if (demo) { saved = text; dirty(); status(translated ? 'Demo: übersetzt, nicht gespeichert' : 'Demo: Übersetzen ging nicht'); return; }
    status('Speichern …');
    api(file('content/site.json'), { method: 'PUT', body: { message: 'Inhalte aktualisiert (Editor)', branch: cfg.branch, sha: sha, content: b64(text) } })
      .then(function (j) {
        sha = j.content.sha; saved = text; dirty();
        status(translated ? 'Gespeichert. In etwa einer Minute online.' : 'Gespeichert, aber Übersetzen ging nicht. Später nochmal speichern.');
      })
      .catch(function (e) {
        status(e.status === 409 ? 'Inzwischen anders geändert. Seite neu laden.' : e.status === 401 ? 'Token ungültig. Abmelden und neu anmelden.' : 'Fehler: ' + e.message);
      });
  }
  function store(blob, fname) {
    var name = Date.now().toString(36) + '-' + fname.toLowerCase().replace(/[^a-z0-9.]+/g, '-');
    var path = 'assets/uploads/' + name;
    localImages[path] = URL.createObjectURL(blob);
    if (demo) { status('Demo: Bild nicht hochgeladen'); return path; }
    status('Bild wird hochgeladen …');
    var rd = new FileReader();
    rd.onload = function () {
      api(file(path), { method: 'PUT', body: { message: 'Bild hochgeladen: ' + name, branch: cfg.branch, content: String(rd.result).split(',')[1] } })
        .then(function () { status('Bild hochgeladen. Jetzt noch speichern.'); })
        .catch(function (e) { status('Bild-Fehler: ' + e.message); });
    };
    rd.readAsDataURL(blob);
    return path;
  }
  function upload(f) { insert('![](' + store(f, f.name) + ')'); }

  /* ---------- writer ---------- */
  var ta = $('#text'), view = $('#view');
  function sync() { DOCS[cur.doc].set(cur.lang, ta.value); dirty(); }
  function dirty() { $('#save').classList.toggle('dirty', JSON.stringify(site, null, 2) + '\n' !== saved); }
  function status(s) { $('#status').textContent = s || ''; if (s) { clearTimeout(status.t); status.t = setTimeout(function () { $('#status').textContent = ''; }, 6000); } }
  function count() {
    var w = (ta.value.replace(/[#*>\[\]()!_-]/g, ' ').match(/\S+/g) || []).length;
    $('#count').textContent = w + ' Wörter';
  }
  function grow() { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; }

  function show() {
    var d = DOCS[cur.doc];
    ta.value = d.get(cur.lang);
    $('#langs').hidden = !!d.shared;
    $('#photo').hidden = cur.doc !== 'start';
    document.querySelectorAll('#langs button').forEach(function (b) { b.classList.toggle('on', b.dataset.lang === cur.lang); });
    $('#doc').value = cur.doc;
    $('#dochint').textContent = d.hint;
    try { localStorage.setItem('ed.pos', JSON.stringify(cur)); } catch (e) {}
    if (!view.hidden) render();
    grow(); count();
  }
  function render() {
    view.innerHTML = window.Markdown.render(ta.value);
    view.querySelectorAll('img').forEach(function (im) {
      var src = im.getAttribute('src') || '';
      if (/^assets\//.test(src)) im.src = localImages[src] || '../' + src;
    });
  }
  function togglePreview() {
    var on = view.hidden;
    if (on) render();
    view.hidden = !on; ta.hidden = on;
    $('#preview').classList.toggle('on', on);
    if (!on) ta.focus();
  }

  // editing helpers
  function insert(s) {
    ta.focus();
    var a = ta.selectionStart, b = ta.selectionEnd;
    ta.setRangeText(s, a, b, 'end');
    ta.dispatchEvent(new Event('input'));
  }
  function wrap(l, r) {
    var a = ta.selectionStart, b = ta.selectionEnd, sel = ta.value.slice(a, b);
    ta.setRangeText(l + sel + r, a, b, 'select');
    if (!sel) ta.setSelectionRange(a + l.length, a + l.length);
    else ta.setSelectionRange(a + l.length, b + l.length);
    ta.dispatchEvent(new Event('input'));
  }
  function linkify(url) {
    var a = ta.selectionStart, b = ta.selectionEnd, sel = ta.value.slice(a, b);
    var s = '[' + (sel || '') + '](' + (url || '') + ')';
    ta.setRangeText(s, a, b, 'end');
    var pos = sel ? a + s.length - 1 - (url || '').length : a + 1;
    if (!url) ta.setSelectionRange(pos, pos);
    ta.dispatchEvent(new Event('input'));
  }

  ta.addEventListener('input', function () { sync(); grow(); count(); });
  ta.addEventListener('keydown', function (e) {
    document.body.classList.add('typing');
    if (e.key === 'Enter' && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
      var a = ta.selectionStart, line = ta.value.slice(ta.value.lastIndexOf('\n', a - 1) + 1, a);
      var m = line.match(/^(\s*)([-*+] |\d+\. |> )/);
      if (m) {
        e.preventDefault();
        if (line.trim() === m[2].trim()) { ta.setRangeText('', a - line.length, a, 'end'); ta.dispatchEvent(new Event('input')); return; }
        var next = /\d+\. /.test(m[2]) ? (parseInt(m[2], 10) + 1) + '. ' : m[2];
        insert('\n' + m[1] + next);
      }
    }
    if (e.key === 'Tab') { e.preventDefault(); insert('  '); }
  });
  ta.addEventListener('paste', function (e) {
    var items = e.clipboardData && e.clipboardData.files;
    if (items && items.length && /^image\//.test(items[0].type)) { e.preventDefault(); upload(items[0]); return; }
    var txt = e.clipboardData && e.clipboardData.getData('text/plain');
    if (txt && /^https?:\/\/\S+$/.test(txt.trim()) && ta.selectionStart !== ta.selectionEnd) { e.preventDefault(); linkify(txt.trim()); }
  });
  document.addEventListener('mousemove', function () { document.body.classList.remove('typing'); });

  document.addEventListener('keydown', function (e) {
    var mod = e.metaKey || e.ctrlKey;
    if (e.key === 'Escape') { $('#helpbox').hidden = true; $('#photobox').hidden = true; if (!view.hidden) togglePreview(); return; }
    if (!mod || $('#app').hidden) return;
    var k = e.key.toLowerCase();
    if (k === 's') { e.preventDefault(); save(); }
    else if (k === 'p') { e.preventDefault(); togglePreview(); }
    else if (k === 'b' && !ta.hidden) { e.preventDefault(); wrap('**', '**'); }
    else if (k === 'i' && !ta.hidden) { e.preventDefault(); wrap('*', '*'); }
    else if (k === 'k' && !ta.hidden) { e.preventDefault(); linkify(''); }
  });

  // drag & drop images
  var dragDepth = 0;
  document.addEventListener('dragenter', function (e) { if (e.dataTransfer && [].indexOf.call(e.dataTransfer.types, 'Files') > -1) { dragDepth++; $('#drop').hidden = false; } });
  document.addEventListener('dragleave', function () { if (--dragDepth <= 0) { dragDepth = 0; $('#drop').hidden = true; } });
  document.addEventListener('dragover', function (e) { e.preventDefault(); });
  document.addEventListener('drop', function (e) {
    e.preventDefault(); dragDepth = 0; $('#drop').hidden = true;
    var f = e.dataTransfer.files[0];
    if (f && /^image\//.test(f.type)) upload(f);
  });

  $('#doc').addEventListener('change', function () { cur.doc = this.value; show(); ta.focus(); });
  $('#preview').addEventListener('click', togglePreview);
  $('#save').addEventListener('click', save);
  $('#help').addEventListener('click', function () { $('#helpbox').hidden = false; });
  $('#helpbox').addEventListener('mousedown', function (e) { if (e.target === this) this.hidden = true; });
  $('#logout').addEventListener('click', function () { try { localStorage.removeItem('ed.token'); } catch (e) {} location.reload(); });
  window.addEventListener('beforeunload', function (e) {
    if (site && JSON.stringify(site, null, 2) + '\n' !== saved && !demo) { e.preventDefault(); e.returnValue = ''; }
  });

  /* ---------- photo: crop, zoom, cut out the background ---------- */
  var ph = { img: null, zoom: 1, x: 0.5, y: 0.5, W: 1500, H: 1000 };
  var cv = $('#ph-canvas'), cx = cv.getContext('2d');
  function phLoad(src) {
    var im = new Image();
    im.onload = function () { ph.img = im; ph.zoom = 1; ph.x = 0.5; ph.y = 0.5; $('#ph-zoom').value = 1; phDraw(); };
    im.src = src;
  }
  function phRect() {           // source rectangle that fills the 3:2 frame
    var im = ph.img, ar = ph.W / ph.H;
    var w = Math.min(im.width, im.height * ar) / ph.zoom, h = w / ar;
    var x = Math.max(0, Math.min(im.width - w, ph.x * im.width - w / 2));
    var y = Math.max(0, Math.min(im.height - h, ph.y * im.height - h / 2));
    return { x: x, y: y, w: w, h: h };
  }
  // free-drawn mask: points in frame coordinates (0..1), only the inside stays visible, soft edge
  function phPath(c, pts, W, H) {
    c.beginPath();
    var n = pts.length, m = function (a, b) { return [(a[0] + b[0]) / 2 * W, (a[1] + b[1]) / 2 * H]; };
    var s0 = m(pts[n - 1], pts[0]); c.moveTo(s0[0], s0[1]);
    for (var i = 0; i < n; i++) { var q = m(pts[i], pts[(i + 1) % n]); c.quadraticCurveTo(pts[i][0] * W, pts[i][1] * H, q[0], q[1]); }
    c.closePath();
  }
  function phDraw(target, W, H) {
    if (!ph.img) return;
    var c = target || cx, r = phRect();
    W = W || cv.width; H = H || cv.height;
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    if (ph.mask && !ph.drawing) {
      var off = document.createElement('canvas'); off.width = W; off.height = H;
      var o = off.getContext('2d'); o.drawImage(ph.img, r.x, r.y, r.w, r.h, 0, 0, W, H);
      var mk = document.createElement('canvas'); mk.width = W; mk.height = H;
      var mc = mk.getContext('2d'); mc.filter = 'blur(' + Math.round(W * ph.soft) + 'px)'; mc.fillStyle = '#fff';
      phPath(mc, ph.mask, W, H); mc.fill();
      o.globalCompositeOperation = 'destination-in'; o.drawImage(mk, 0, 0);
      c.drawImage(off, 0, 0);
    } else {
      c.drawImage(ph.img, r.x, r.y, r.w, r.h, 0, 0, W, H);
    }
    if (ph.drawing && ph.pts.length > 1 && !target) {   // live line while drawing
      c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, 0, W, H);
      c.beginPath(); c.moveTo(ph.pts[0][0] * W, ph.pts[0][1] * H);
      ph.pts.forEach(function (q) { c.lineTo(q[0] * W, q[1] * H); });
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineJoin = 'round'; c.setLineDash([]); c.stroke();
    }
  }
  function phMode(on) {
    ph.draw = on; cv.classList.toggle('drawing', on);
    $('#ph-shape').classList.toggle('on', on);
    $('#ph-shape').textContent = on ? 'Jetzt zeichnen …' : 'Form zeichnen';
  }
  ph.soft = 0.012; ph.mask = null; ph.pts = [];
  function phOpen() {
    var m = ta.value.match(/^\s*!\[[^\]]*\]\(([^)\s]+)\)/);
    var path = m ? m[1] : (site.photoWide || site.photo);
    $('#photobox').hidden = false;
    ph.mask = null; $('#ph-clear').hidden = true; phMode(false);
    $('#ph-cut').disabled = false; $('#ph-cut').textContent = 'Hintergrund entfernen';
    if (path) phLoad(localImages[path] || '../' + path);
  }
  var drag = null;
  function phPt(e) { var b = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), Math.max(0, Math.min(1, (e.clientY - b.top) / b.height))]; }
  cv.addEventListener('pointerdown', function (e) {
    if (!ph.img || !ph.draw) return;
    e.stopImmediatePropagation(); ph.drawing = true; ph.pts = [phPt(e)]; cv.setPointerCapture(e.pointerId); phDraw();
  });
  cv.addEventListener('pointermove', function (e) {
    if (!ph.drawing) return;
    e.stopImmediatePropagation();
    var q = phPt(e), l = ph.pts[ph.pts.length - 1];
    if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.006) { ph.pts.push(q); phDraw(); }
  });
  cv.addEventListener('pointerup', function (e) {
    if (!ph.drawing) return;
    e.stopImmediatePropagation(); ph.drawing = false;
    // thin out the points so the curve stays smooth
    var pts = ph.pts.filter(function (q, i) { return i % 3 === 0; });
    if (pts.length > 4) { ph.mask = pts; $('#ph-clear').hidden = false; }
    phMode(false); phDraw();
  });
  cv.addEventListener('pointerdown', function (e) { if (!ph.img) return; drag = { x: e.clientX, y: e.clientY, px: ph.x, py: ph.y }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var r = phRect(), k = r.w / cv.getBoundingClientRect().width;
    ph.x = drag.px - (e.clientX - drag.x) * k / ph.img.width;
    ph.y = drag.py - (e.clientY - drag.y) * k / ph.img.height;
    var c = phRect(); ph.x = (c.x + c.w / 2) / ph.img.width; ph.y = (c.y + c.h / 2) / ph.img.height;   // keep inside
    phDraw();
  });
  cv.addEventListener('pointerup', function () { drag = null; });
  cv.addEventListener('wheel', function (e) {
    e.preventDefault(); ph.zoom = Math.max(1, Math.min(4, ph.zoom * (e.deltaY < 0 ? 1.06 : 0.94))); $('#ph-zoom').value = ph.zoom; phDraw();
  }, { passive: false });
  $('#ph-zoom').addEventListener('input', function () { ph.zoom = +this.value; phDraw(); });
  $('#ph-file').addEventListener('change', function () { var f = this.files[0]; if (f) phLoad(URL.createObjectURL(f)); this.value = ''; });
  $('#ph-cut').addEventListener('click', function () {
    if (!ph.img) return;
    var b = this; b.disabled = true; b.textContent = 'Einen Moment …';
    var c = document.createElement('canvas'); c.width = ph.img.width; c.height = ph.img.height;
    c.getContext('2d').drawImage(ph.img, 0, 0);
    var keep = { zoom: ph.zoom, x: ph.x, y: ph.y };
    new Promise(function (res) { c.toBlob(res, 'image/png'); })
      .then(function (blob) {
        return import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm').then(function (m) {
          return m.removeBackground(blob, { progress: function (k, cur, total) { if (total) b.textContent = 'Lade … ' + Math.round(cur / total * 100) + ' %'; } });
        });
      })
      .then(function (out) {
        var im = new Image();
        im.onload = function () { ph.img = im; ph.zoom = keep.zoom; ph.x = keep.x; ph.y = keep.y; phDraw(); b.textContent = 'Hintergrund ist weg'; };
        im.src = URL.createObjectURL(out);
      })
      .catch(function (e) { b.disabled = false; b.textContent = 'Hintergrund entfernen'; status('Ging nicht: ' + e.message); });
  });
  $('#ph-shape').addEventListener('click', function () { phMode(!ph.draw); });
  $('#ph-clear').addEventListener('click', function () { ph.mask = null; this.hidden = true; phDraw(); });
  $('#ph-soft').addEventListener('input', function () { ph.soft = +this.value; phDraw(); });
  $('#ph-cancel').addEventListener('click', function () { $('#photobox').hidden = true; });
  $('#ph-ok').addEventListener('click', function () {
    if (!ph.img) return;
    var c = document.createElement('canvas'); c.width = ph.W; c.height = ph.H;
    phDraw(c.getContext('2d'), ph.W, ph.H);
    c.toBlob(function (blob) {
      var path = store(blob, 'foto.jpg');
      var v = ta.value.replace(/^\s*!\[[^\]]*\]\([^)\s]+\)\s*\n*/, '');
      ta.value = '![](' + path + ')\n\n' + v;
      ta.dispatchEvent(new Event('input'));
      $('#photobox').hidden = true;
      if (!view.hidden) render();
    }, 'image/jpeg', 0.88);
  });
  $('#photo').addEventListener('click', phOpen);

  /* ---------- guestbook: approve an entry from the mail link ---------- */
  function gbInvite() {
    var m = location.hash.match(/gb=([^&]+)/);
    if (!m) return;
    var e; try { e = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(m[1]))))); } catch (x) { return; }
    history.replaceState(null, '', location.pathname);
    cur.doc = 'guestbook'; show();
    var box = $('#gbask');
    box.querySelector('.gb-q').textContent = e.t;
    box.querySelector('.gb-w').textContent = e.n + ' · ' + e.d;
    box.hidden = false;
    var already = (site.guestbook || []).some(function (g) { return g.name === e.n && g.text === e.t; });
    $('#gb-yes').textContent = already ? 'Schon freigeschaltet' : 'Freischalten';
    $('#gb-yes').disabled = already;
    $('#gb-yes').onclick = function () {
      site.guestbook = [{ name: e.n, date: e.d, text: e.t }].concat(site.guestbook || []);
      box.hidden = true; show(); save();
    };
    $('#gb-no').onclick = function () { box.hidden = true; };
  }

  /* ---------- start ---------- */
  function start() {
    $('#login').hidden = true;
    load().then(function (data) {
      site = data; saved = JSON.stringify(site, null, 2) + '\n'; snapDe();
      $('#doc').innerHTML = Object.keys(DOCS).map(function (k) { return '<option value="' + k + '">' + DOCS[k].name + '</option>'; }).join('');
      $('#langs').innerHTML = site.languages.map(function (l) { return '<button type="button" data-lang="' + l.code + '">' + l.code + '</button>'; }).join('');
      $('#langs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { cur.lang = b.dataset.lang; show(); ta.focus(); } });
      try { var p = JSON.parse(localStorage.getItem('ed.pos')); if (p && DOCS[p.doc]) cur = p; } catch (e) {}
      $('#app').hidden = false;
      show(); ta.focus();
      gbInvite();
      if (demo) status('Demo: Änderungen werden nicht gespeichert');
    }).catch(function (e) {
      try { localStorage.removeItem('ed.token'); } catch (x) {}
      $('#login').hidden = false;
      $('#login input').placeholder = e.status === 401 || e.status === 403 || e.status === 404 ? 'Token passt nicht' : 'Fehler: ' + e.message;
    });
  }

  fetch('config.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return {}; }).then(function (c) {
    cfg = { owner: c.owner, repo: c.repo, branch: c.branch || 'main', dir: c.dir || '' };
    try { cfg.token = localStorage.getItem('ed.token'); } catch (e) {}
    if (cfg.token) start(); else { $('#login').hidden = false; $('#login input').focus(); }
  });
  $('#login').addEventListener('submit', function (e) {
    e.preventDefault();
    cfg.token = this.token.value.trim();
    try { localStorage.setItem('ed.token', cfg.token); } catch (x) {}
    start();
  });
  $('#demo').addEventListener('click', function () { demo = true; start(); });
})();
