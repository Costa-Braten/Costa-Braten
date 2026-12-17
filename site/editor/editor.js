/* Minimal content editor that commits straight to GitHub via the REST API.
   No server, no build step: content/site.json + content/posts.json. */
(function () {
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var esc = window.Markdown.escape;
  var cfg = JSON.parse(localStorage.getItem('editor-cfg') || 'null');
  var state = { site: null, posts: null, sha: {}, dirty: { site: false, posts: false }, lang: null, tab: 'site', post: null };

  /* ---------- labels & field hints ---------- */
  var LABELS = {
    name: 'Name', photo: 'Foto (Pfad oder URL)', email: 'E-Mail', social: 'Social Links', label: 'Beschriftung', url: 'Link',
    languages: 'Sprachen', code: 'Sprachcode', defaultLanguage: 'Standardsprache', newsletter: 'Newsletter',
    action: 'Formular-URL / Link', method: 'Methode', emailField: 'Feldname E-Mail', hidden: 'Versteckte Felder', embed: 'Art (form | link)',
    title: 'Titel', description: 'Beschreibung (SEO)', kicker: 'Kleine Überzeile', tagline: 'Headline', intro: 'Einleitung (Markdown)',
    cta: 'Buttons', nav: 'Navigation', blog: 'Blog-Menüpunkt', pages: 'Unterseiten', slug: 'URL-Kürzel', heading: 'Überschrift',
    body: 'Text (Markdown)', inNav: 'Im Menü zeigen', sections: 'Abschnitte (Startseite)', id: 'Anker-ID', items: 'Einträge',
    meta: 'Zusatz rechts (z. B. Jahr)', text: 'Text', position: 'Position (top | bottom)', labels: 'UI-Texte', footer: 'Footer-Text',
    placeholder: 'Platzhalter', button: 'Button-Text', blogTitle: 'Blog-Überschrift', blogIntro: 'Blog-Einleitung (Markdown)',
    latestCount: 'Anzahl neuester Beiträge', theme: 'Layout (minimal-steel-deluxe | minimal)', logo: 'Logo (Pfad oder URL, optional)', photoWide: 'Großes Foto (Layout Minimal Steel Deluxe)', hello: 'Begrüßung (Layout Minimal Steel Deluxe)', pitch: 'Kleingedrucktes unter dem Formular', topics: 'Themen-Überschrift', site: 'Ghost-Adresse', legacyAnchors: 'Alte Carrd-Anker → neue Route', value: 'Wert',
    background: 'Hintergrund (black | white)', legal: 'Rechtliches (im Footer verlinkt)', keywords: 'Stichworte je Ausgabe (3, mit Komma)', read: 'Link „Lesen“', signup: 'Anmeldung', provider: 'Dienst (ghost | substack)', ok: 'Text nach Anmeldung', error: 'Text bei Fehler', hidden: 'Ausblenden', showLatest: 'Neueste Texte auf der Startseite zeigen', guestbook: 'Gästebuch-Einträge (Seite: Gästebuch)', date: 'Datum (JJJJ-MM-TT)',
    buttonUrl: 'Button-Link', archiveLabel: 'Link zum Archiv (Text)', contact: 'Kontakt-Link', mailHello: 'Betreff Kontakt-Mail', mailGuestbook: 'Betreff Gästebuch-Mail',
    guestbookEmpty: 'Text, wenn das Gästebuch leer ist', original: 'Hinweis „zuerst erschienen bei“'
  };
  var LONG = /^(intro|body|text|blogIntro|description|footer)$/;

  /* ---------- GitHub API ---------- */
  /* Demo mode: works without GitHub, reads the live content files, saves nothing. */
  var demoImages = [];
  function demoGh(path, opts) {
    var m = (opts.method || 'GET');
    if (m === 'PUT') {
      var name = path.split('/').pop().split('?')[0];
      var mime = /\.png$/i.test(name) ? 'image/png' : /\.gif$/i.test(name) ? 'image/gif' : /\.webp$/i.test(name) ? 'image/webp' : /\.svg$/i.test(name) ? 'image/svg+xml' : 'image/jpeg';
      var url = /uploads\//.test(path) ? 'data:' + mime + ';base64,' + opts.body.content : '';
      if (url) demoImages.push({ name: name, download_url: url });
      return new Promise(function (r) { setTimeout(function () { r({ content: { sha: 'demo', download_url: url } }); }, 250); });
    }
    if (/uploads(\?|$)/.test(path)) {
      return Promise.resolve([{ name: 'daniel.jpg', download_url: '../assets/uploads/daniel.jpg' }].concat(demoImages));
    }
    var file = /posts\.json/.test(path) ? 'posts.json' : 'site.json';
    return fetch('../content/' + file, { cache: 'no-store' }).then(function (r) { return r.text(); })
      .then(function (t) { return { sha: 'demo', content: b64encode(t) }; });
  }
  function gh(path, opts) {
    opts = opts || {};
    if (cfg && cfg.demo) return demoGh(path, opts);
    return fetch('https://api.github.com/repos/' + cfg.owner + '/' + cfg.repo + path, {
      method: opts.method || 'GET',
      headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error((j && j.message) || ('HTTP ' + r.status));
        return j;
      });
    });
  }
  function b64encode(str) { var bytes = new TextEncoder().encode(str), bin = ''; bytes.forEach(function (b) { bin += String.fromCharCode(b); }); return btoa(bin); }
  function b64decode(b64) { var bin = atob(b64.replace(/\n/g, '')); var bytes = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); return new TextDecoder().decode(bytes); }
  function p(file) { return (cfg.dir ? cfg.dir.replace(/\/$/, '') + '/' : '') + file; }
  function getFile(file) {
    return gh('/contents/' + p(file) + '?ref=' + encodeURIComponent(cfg.branch)).then(function (j) {
      state.sha[file] = j.sha; return JSON.parse(b64decode(j.content));
    });
  }
  function putFile(file, content, message, isBase64) {
    return gh('/contents/' + p(file), { method: 'PUT', body: {
      message: message, branch: cfg.branch, sha: state.sha[file],
      content: isBase64 ? content : b64encode(content)
    } }).then(function (j) { state.sha[file] = j.content.sha; return j; });
  }

  /* ---------- UI helpers ---------- */
  var statusTimer;
  function status(msg, err, sticky) {
    var el = $('#status'); el.textContent = msg; el.className = 'status' + (err ? ' error' : '');
    clearTimeout(statusTimer); if (!sticky) statusTimer = setTimeout(function () { el.textContent = ''; el.className = 'status'; }, err ? 7000 : 3500);
  }
  function markDirty(which) { state.dirty[which] = true; $('#dirty').textContent = 'ungespeicherte Änderungen'; }
  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'on') Object.keys(attrs.on).forEach(function (ev) { el.addEventListener(ev, attrs.on[ev]); });
      else if (k === 'text') el.textContent = attrs[k];
      else if (k === 'html') el.innerHTML = attrs[k];
      else el.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function blankLike(v) {
    if (Array.isArray(v)) return [];
    if (v && typeof v === 'object') { var o = {}; Object.keys(v).forEach(function (k) { o[k] = blankLike(v[k]); }); return o; }
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return 0;
    return '';
  }

  /* Generic recursive form builder: edits obj[key] in place. */
  function field(obj, key, which, depth) {
    var v = obj[key], lbl = LABELS[key] || key;
    if (Array.isArray(v)) return arrayField(obj, key, which, depth);
    if (v && typeof v === 'object') {
      var fs = h('fieldset', {}, [h('legend', { text: lbl })]);
      Object.keys(v).forEach(function (k) { fs.appendChild(field(v, k, which, depth + 1)); });
      return fs;
    }
    if (typeof v === 'boolean') {
      var cb = h('input', { type: 'checkbox', on: { change: function () { obj[key] = cb.checked; markDirty(which); } } });
      cb.checked = v;
      return h('label', { style: 'display:flex;gap:10px;align-items:center' }, [cb, lbl]);
    }
    var long = LONG.test(key) || (typeof v === 'string' && (v.length > 90 || v.indexOf('\n') > -1));
    var input = h(long ? 'textarea' : 'input', { type: typeof v === 'number' ? 'number' : 'text' });
    input.value = v == null ? '' : v;
    input.addEventListener('input', function () { obj[key] = typeof v === 'number' ? Number(input.value) : input.value; markDirty(which); });
    if (!long) return h('label', {}, [lbl, input]);
    var openBtn = h('button', { class: 'mini', type: 'button', text: '✎ im Schreibmodus öffnen', on: { click: function () {
      writer(lbl, obj[key] || '', function (val) { obj[key] = val; input.value = val; markDirty(which); });
    } } });
    return h('div', { class: 'md-field' }, [h('label', {}, [lbl, input]), h('div', { class: 'md-actions' }, [openBtn])]);
  }
  function itemTitle(it) {
    if (it && typeof it === 'object') return it.title || it.label || it.name || it.slug || it.code || '';
    return String(it);
  }
  function arrayField(obj, key, which, depth) {
    var arr = obj[key];
    var wrap = h('fieldset', {}, [h('legend', { text: LABELS[key] || key })]);
    var list = h('div', { class: 'arr' });
    function redraw() {
      list.innerHTML = '';
      arr.forEach(function (it, i) {
        var isObj = it && typeof it === 'object';
        var box = h('div', { class: 'arr-item' + (isObj && depth > 0 ? ' collapsed' : '') });
        var tools = h('div', { class: 'arr-tools' }, [
          h('span', { class: 'title', text: (i + 1) + '. ' + itemTitle(it) }),
          isObj ? h('button', { class: 'mini', type: 'button', text: 'auf/zu', on: { click: function () { box.classList.toggle('collapsed'); } } }) : null,
          h('button', { class: 'mini', type: 'button', text: '↑', on: { click: function () { if (i) { arr.splice(i - 1, 0, arr.splice(i, 1)[0]); markDirty(which); redraw(); } } } }),
          h('button', { class: 'mini', type: 'button', text: '↓', on: { click: function () { if (i < arr.length - 1) { arr.splice(i + 1, 0, arr.splice(i, 1)[0]); markDirty(which); redraw(); } } } }),
          h('button', { class: 'mini danger', type: 'button', text: '✕', on: { click: function () { Writer.confirm('Eintrag löschen?').then(function (y) { if (y) { arr.splice(i, 1); markDirty(which); redraw(); } }); } } })
        ]);
        box.appendChild(tools);
        if (isObj) Object.keys(it).forEach(function (k) { box.appendChild(field(it, k, which, depth + 1)); });
        else box.appendChild(field(arr, i, which, depth + 1));
        list.appendChild(box);
      });
    }
    redraw();
    wrap.appendChild(list);
    wrap.appendChild(h('button', { class: 'mini', type: 'button', text: '+ hinzufügen', on: { click: function () {
      arr.push(arr.length ? blankLike(arr[arr.length - 1]) : ''); markDirty(which); redraw();
    } } }));
    return wrap;
  }

  /* ---------- images & writer ---------- */
  function readB64(f) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result.split(',')[1]); }; r.onerror = rej; r.readAsDataURL(f); }); }
  function uploadImage(f) {
    var ext = (f.name.split('.').pop() || 'png').toLowerCase();
    if (ext === f.name.toLowerCase()) ext = (f.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
    var base = slugify(f.name.replace(/\.[^.]+$/, '')) || 'bild';
    var name = base + '-' + Date.now().toString(36) + '.' + ext;
    var path = 'assets/uploads/' + name;
    return readB64(f).then(function (b64) {
      return gh('/contents/' + p(path), { method: 'PUT', body: { message: 'Bild hochgeladen: ' + name, branch: cfg.branch, content: b64 } });
    }).then(function (j) { imageCache = null; rawUrls[path] = j.content.download_url; return path; });
  }
  var imageCache = null, rawUrls = {};
  function listImages() {
    if (imageCache) return Promise.resolve(imageCache);
    return gh('/contents/' + p('assets/uploads') + '?ref=' + encodeURIComponent(cfg.branch)).then(function (items) {
      imageCache = items.filter(function (i) { return /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(i.name); })
        .map(function (i) { var path = 'assets/uploads/' + i.name; rawUrls[path] = i.download_url; return { path: path, url: i.download_url }; });
      return imageCache;
    });
  }
  function resolveImg(src) {
    if (rawUrls[src]) return rawUrls[src];
    return /^assets\//.test(src) ? '../' + src : src;
  }
  function writer(title, value, onChange, details, onClose) {
    return Writer.open({ title: title, value: value, onChange: onChange, details: details, onClose: onClose,
      upload: uploadImage, listImages: listImages, resolve: resolveImg, onSave: save });
  }

  /* ---------- panels ---------- */
  function renderSite() {
    var el = $('#panel-site'); el.innerHTML = '';
    var s = state.site;
    var tabs = $('#lang-tabs'); tabs.innerHTML = '';
    var keys = ['__global'].concat(Object.keys(s.content));
    if (!state.lang) state.lang = s.defaultLanguage;
    keys.forEach(function (k) {
      tabs.appendChild(h('button', { type: 'button', class: state.lang === k ? 'active' : '', text: k === '__global' ? 'Allgemein' : k.toUpperCase(),
        on: { click: function () { state.lang = k; renderSite(); } } }));
    });
    tabs.appendChild(h('button', { type: 'button', text: '+ Sprache', on: { click: addLanguage } }));
    if (state.lang === '__global') {
      el.appendChild(h('p', { class: 'hint', text: 'Gilt für alle Sprachen: Name, Foto, Social Links, Newsletter-Anbieter.' }));
      Object.keys(s).forEach(function (k) { if (k !== 'content') el.appendChild(field(s, k, 'site', 0)); });
    } else {
      var c = s.content[state.lang];
      el.appendChild(h('p', { class: 'hint', html: 'Texte für <strong>' + esc(state.lang.toUpperCase()) + '</strong>. Textfelder unterstützen Markdown: **fett**, *kursiv*, [Link](https://…), Listen mit „- “.' }));
      Object.keys(c).forEach(function (k) { el.appendChild(field(c, k, 'site', 0)); });
    }
  }
  function addLanguage() {
    Writer.ask('Sprachcode der neuen Sprache', '', 'z. B. it, pt, nl').then(function (code) {
    code = (code || '').trim().toLowerCase();
    if (!/^[a-z]{2}$/.test(code) || state.site.content[code]) return;
    state.site.content[code] = JSON.parse(JSON.stringify(state.site.content[state.site.defaultLanguage]));
    state.site.languages.push({ code: code, label: code.toUpperCase() });
    state.lang = code; markDirty('site'); renderSite();
    status('Sprache ' + code.toUpperCase() + ' angelegt (Inhalte aus Standardsprache kopiert – bitte übersetzen).');
    });
  }

  function renderPosts() {
    var el = $('#panel-posts'); el.innerHTML = '';
    if (state.post) return renderPostForm(el, state.post);
    var langs = state.site.languages.map(function (l) { return l.code; });
    el.appendChild(h('div', { class: 'toolbar', style: 'position:static;border:0' }, [
      h('p', { class: 'label', style: 'margin:0', text: state.posts.length + ' Beiträge' }), h('div', { class: 'spacer' }),
      h('button', { class: 'btn', type: 'button', text: '+ Neuer Beitrag', on: { click: function () {
        var post = { slug: '', date: new Date().toISOString().slice(0, 10), lang: state.lang && langs.indexOf(state.lang) > -1 ? state.lang : state.site.defaultLanguage,
          title: '', excerpt: '', tags: [], cover: '', draft: true, body: '' };
        state.posts.unshift(post); state.post = post; markDirty('posts'); renderPosts();
      } } })
    ]));
    state.posts.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).forEach(function (post) {
      el.appendChild(h('div', { class: 'post-row', on: { click: function () { state.post = post; renderPosts(); } } }, [
        h('span', { class: 'label', style: 'margin:0', text: (post.lang || '–').toUpperCase() }),
        h('span', { class: 't', text: (post.title || '(ohne Titel)') + (post.draft ? '  · Entwurf' : '') }),
        h('span', { class: 'post-date', text: post.date })
      ]));
    });
  }
  function slugify(s) {
    return s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
  }
  function postDetails(post) {
    var wrap = h('div', { class: 'form', style: 'margin:0;max-width:none' });
    function inp(key, label, type) {
      var i = h('input', { type: type || 'text' }); i.value = post[key] == null ? '' : post[key];
      i.addEventListener('input', function () {
        post[key] = i.value; markDirty('posts');
        if (key === 'title' && (!post.slug || post._autoslug)) { post.slug = slugify(i.value); post._autoslug = true; slugIn.value = post.slug; }
        if (key === 'slug') post._autoslug = false;
        if (key === 'title') { var t = document.querySelector('.w-title'); if (t) t.textContent = i.value; }
      });
      if (key === 'slug') slugIn = i;
      return h('label', {}, [label, i]);
    }
    var slugIn;
    var langSel = h('select', { on: { change: function () { post.lang = langSel.value; markDirty('posts'); } } });
    state.site.languages.forEach(function (l) { var o = h('option', { value: l.code, text: l.name || l.code }); if (post.lang === l.code) o.selected = true; langSel.appendChild(o); });
    var draft = h('input', { type: 'checkbox', on: { change: function () { post.draft = draft.checked; markDirty('posts'); } } }); draft.checked = !!post.draft;
    var tags = h('input', { type: 'text' }); tags.value = (post.tags || []).join(', ');
    tags.addEventListener('input', function () { post.tags = tags.value.split(',').map(function (t) { return t.trim(); }).filter(Boolean); markDirty('posts'); });
    [h('p', { class: 'label', text: 'Info zum Beitrag' }), inp('title', 'Titel'), inp('slug', 'URL-Kürzel'), inp('date', 'Datum', 'date'),
     h('label', {}, ['Sprache', langSel]), h('label', {}, ['Tags (Komma-getrennt)', tags]),
     inp('excerpt', 'Kurzbeschreibung'), inp('cover', 'Titelbild (optional, z. B. assets/uploads/…)'),
     h('label', { style: 'display:flex;gap:10px;align-items:center' }, [draft, 'Entwurf (nicht öffentlich)']),
     h('button', { class: 'mini danger', type: 'button', text: 'Beitrag löschen', on: { click: function () {
       Writer.confirm('Diesen Beitrag wirklich löschen?').then(function (y) { if (!y) return;
       state.posts.splice(state.posts.indexOf(post), 1); markDirty('posts'); state.post = null;
       var w = document.querySelector('.writer'); if (w) w.remove(); document.body.classList.remove('writing'); renderPosts(); });
     } } })
    ].forEach(function (n) { wrap.appendChild(n); });
    return wrap;
  }
  function renderPostForm(el, post) {
    state.post = null;
    writer(post.title || 'Neuer Beitrag', post.body || '', function (v) { post.body = v; markDirty('posts'); }, postDetails(post), function () { renderPosts(); });
    if (!post.title) setTimeout(function () { var b = document.querySelector('.w-right .w-btn:nth-child(3)'); if (b) b.click(); }, 50);
    renderPosts();
  }

  function renderImages() {
    var el = $('#panel-images'); el.innerHTML = '';
    var file = h('input', { type: 'file', accept: 'image/*', multiple: 'multiple' });
    var gallery = h('div', { class: 'gallery' });
    el.appendChild(h('p', { class: 'hint', text: 'Bilder werden nach assets/uploads/ hochgeladen. Pfad kopieren und z. B. bei „Foto“ oder im Beitrag als ![Beschreibung](assets/uploads/bild.jpg) einfügen.' }));
    el.appendChild(h('label', {}, ['Bild hochladen', file]));
    el.appendChild(gallery);
    function list() {
      gh('/contents/' + p('assets/uploads') + '?ref=' + encodeURIComponent(cfg.branch)).then(function (items) {
        gallery.innerHTML = '';
        items.filter(function (i) { return /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(i.name); }).forEach(function (i) {
          var path = 'assets/uploads/' + i.name;
          gallery.appendChild(h('figure', {}, [h('img', { src: i.download_url, alt: '' }), h('figcaption', { text: path, title: 'Klicken zum Kopieren',
            on: { click: function () { navigator.clipboard.writeText(path); status('Pfad kopiert: ' + path); } } })]));
        });
      }).catch(function () { gallery.innerHTML = '<p class="muted">Noch keine Bilder.</p>'; });
    }
    file.addEventListener('change', function () {
      Array.prototype.reduce.call(file.files, function (prom, f) {
        return prom.then(function () { status('Lade ' + f.name + ' hoch …', false, true); return uploadImage(f); });
      }, Promise.resolve()).then(function () { status('Hochgeladen.'); list(); }).catch(function (e) { status('Upload fehlgeschlagen: ' + e.message, true); });
    });
    list();
  }

  function renderRaw() {
    var el = $('#panel-raw'); el.innerHTML = '';
    el.appendChild(h('p', { class: 'hint', text: 'Für Fortgeschrittene: alle Inhalte als JSON. „Übernehmen“ wendet die Änderungen an, danach wie gewohnt speichern.' }));
    [['site', 'content/site.json'], ['posts', 'content/posts.json']].forEach(function (pair) {
      var ta = h('textarea', { class: 'big' }); ta.value = JSON.stringify(state[pair[0]], null, 2);
      el.appendChild(h('label', {}, [pair[1], ta]));
      el.appendChild(h('button', { class: 'mini', type: 'button', text: 'Übernehmen', on: { click: function () {
        try { state[pair[0]] = JSON.parse(ta.value); markDirty(pair[0]); status(pair[1] + ' übernommen.'); }
        catch (e) { status('Ungültiges JSON: ' + e.message, true); }
      } } }));
    });
  }

  function renderSettings() {
    var el = $('#panel-settings'); el.innerHTML = '';
    if (cfg.demo) { el.appendChild(h('div', { class: 'prose', html: '<p><strong>Demo-Modus</strong>: Es wird nichts gespeichert. Für echte Änderungen neu laden und mit GitHub verbinden.</p>' })); return; }
    el.appendChild(h('div', { class: 'prose', html: '<p>Verbunden mit <strong>' + esc(cfg.owner + '/' + cfg.repo) + '</strong>, Branch <strong>' + esc(cfg.branch) +
      '</strong>, Ordner <strong>' + esc(cfg.dir || '/') + '</strong>.</p>' }));
    el.appendChild(h('button', { class: 'btn ghost', type: 'button', text: 'Abmelden (Token aus diesem Browser löschen)', on: { click: function () {
      localStorage.removeItem('editor-cfg'); location.reload();
    } } }));
  }

  function showTab(tab) {
    state.tab = tab;
    document.querySelectorAll('#tabs a').forEach(function (a) { a.classList.toggle('active', a.dataset.tab === tab); });
    ['site', 'posts', 'images', 'raw', 'settings'].forEach(function (t) { $('#panel-' + t).hidden = t !== tab; });
    $('#lang-tabs').style.visibility = tab === 'site' ? 'visible' : 'hidden';
    ({ site: renderSite, posts: renderPosts, images: renderImages, raw: renderRaw, settings: renderSettings })[tab]();
  }

  function save() {
    var jobs = [];
    var msg = '';
    if (state.dirty.site) jobs.push(function () { return putFile('content/site.json', JSON.stringify(state.site, null, 2) + '\n', msg || 'Inhalte aktualisiert (Editor)'); });
    if (state.dirty.posts) jobs.push(function () {
      var clean = state.posts.map(function (x) { var c = Object.assign({}, x); delete c._autoslug; return c; });
      var bad = clean.filter(function (x) { return !x.slug; });
      if (bad.length) return Promise.reject(new Error('Jeder Beitrag braucht ein URL-Kürzel.'));
      return putFile('content/posts.json', JSON.stringify(clean, null, 2) + '\n', msg || 'Beiträge aktualisiert (Editor)');
    });
    if (!jobs.length) return status('Nichts zu speichern.');
    status('Speichere …', false, true);
    jobs.reduce(function (pr, j) { return pr.then(j); }, Promise.resolve()).then(function () {
      state.dirty = { site: false, posts: false }; $('#dirty').textContent = '';
      status(cfg.demo ? 'Demo-Modus: Änderungen wurden nicht gespeichert.' : 'Gespeichert ✓ In etwa einer Minute online.');
    }).catch(function (e) {
      status('Fehler beim Speichern: ' + e.message + (/sha|match/i.test(e.message) ? ' (Datei wurde zwischenzeitlich geändert – Seite neu laden.)' : ''), true);
    });
  }

  function start() {
    $('#login').hidden = true; $('#editor').hidden = false;
    status('Lade Inhalte …', false, true);
    Promise.all([getFile('content/site.json'), getFile('content/posts.json').catch(function () { return []; })]).then(function (r) {
      state.site = r[0]; state.posts = r[1]; status('Bereit.'); showTab('site');
    }).catch(function (e) {
      status('Konnte Inhalte nicht laden: ' + e.message, true, true);
      $('#login').hidden = false; $('#editor').hidden = true;
    });
  }

  /* ---------- boot ---------- */
  document.querySelectorAll('#tabs a').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); if (cfg && state.site) showTab(a.dataset.tab); });
  });
  $('#save').addEventListener('click', save);
  window.addEventListener('beforeunload', function (e) { if (state.dirty.site || state.dirty.posts) { e.preventDefault(); e.returnValue = ''; } });
  $('#demo').addEventListener('click', function () { cfg = { demo: true, owner: 'demo', repo: 'demo', branch: 'main', dir: '' }; start(); });
  $('#login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = new FormData(e.target);
    cfg = { owner: f.get('owner').trim(), repo: f.get('repo').trim(), branch: f.get('branch').trim() || 'main', dir: (f.get('dir') || '').trim(), token: f.get('token').trim() };
    localStorage.setItem('editor-cfg', JSON.stringify(cfg));
    start();
  });
  // sensible defaults from editor.config.json (repo/branch/dir, never the token)
  fetch('config.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }).then(function (d) {
    var form = $('#login-form');
    ['owner', 'repo', 'branch', 'dir'].forEach(function (k) { if (d[k] != null && !form[k].value) form[k].value = d[k]; });
    if (cfg && cfg.token) start(); else $('#login').hidden = false;
  });
})();
