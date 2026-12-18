/* Daniel Stofft – static, multilingual personal site.
   All content lives in content/site.json and content/posts.json
   and can be edited via /editor. Routing is hash based:
     #/de/                home
     #/de/blog            all posts
     #/de/blog/<slug>     single post
     #/de/<page-slug>     page (about, now, …)                         */
(function () {
  var md = window.Markdown;
  var esc = md.escape;
  var site = null, posts = [];
  var app = document.getElementById('app');

  function load(path) {
    return fetch(path + '?v=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error(path + ': ' + r.status);
      return r.json();
    });
  }

  function langs() { return site.languages.map(function (l) { return l.code; }); }

  function detectLang() {
    var stored = null; try { stored = localStorage.getItem('lang'); } catch (e) {}
    if (stored && langs().indexOf(stored) > -1) return stored;
    var nav = (navigator.languages || [navigator.language || '']).map(function (l) { return l.slice(0, 2).toLowerCase(); });
    for (var i = 0; i < nav.length; i++) if (langs().indexOf(nav[i]) > -1) return nav[i];
    return site.defaultLanguage;
  }

  function parseRoute() {
    var h = location.hash.replace(/^#\/?/, '');
    var parts = h.split('/').filter(Boolean);
    var lang;
    if (parts.length && langs().indexOf(parts[0]) > -1) lang = parts.shift();
    else if (parts.length === 1 && site.legacyAnchors && site.legacyAnchors[parts[0]]) {
      // old carrd anchors like #de / #en / #about → map to new routes
      location.replace('#/' + site.legacyAnchors[parts[0]]);
      return null;
    }
    lang = lang || detectLang();
    return { lang: lang, parts: parts };
  }

  // layout names: "minimal-steel-deluxe" (formerly "magazine") and "minimal"
  function isDeluxe() { return site.theme === 'minimal-steel-deluxe' || site.theme === 'magazine'; }
  function t(lang) { return site.content[lang] || site.content[site.defaultLanguage]; }
  function link(lang, path) { return '#/' + lang + '/' + (path || ''); }

  function fmtDate(d, lang) {
    try { return new Date(d + 'T12:00:00').toLocaleDateString(lang, { year: 'numeric', month: 'short', day: 'numeric' }); }
    catch (e) { return d; }
  }

  // a language without its own version of a text falls back to English (then German)
  function postsFor(lang) {
    var bySlug = {};
    posts.forEach(function (p) {
      if (p.draft) return;
      var rank = (!p.lang || p.lang === lang) ? 3 : p.lang === 'en' ? 2 : p.lang === 'de' ? 1 : 0;
      if (!rank) return;
      var cur = bySlug[p.slug];
      if (!cur || rank > cur.rank) bySlug[p.slug] = { rank: rank, p: p };
    });
    return Object.keys(bySlug).map(function (k) { return bySlug[k].p; })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  }

  function renderChrome(lang) {
    var c = t(lang);
    document.documentElement.lang = lang;
    document.title = c.title || site.name;
    var meta = document.querySelector('meta[name=description]');
    if (meta) meta.setAttribute('content', c.description || '');

    var brand = document.querySelector('.brand');
    brand.textContent = site.name;
    brand.href = link(lang);

    var items = [];
    if (c.nav && c.nav.blog) items.push('<a href="' + link(lang, 'blog') + '" data-k="blog">' + esc(c.nav.blog) + '</a>');
    (c.pages || []).forEach(function (p) {
      if (p.inNav !== false) items.push('<a href="' + link(lang, p.slug) + '" data-k="' + esc(p.slug) + '">' + esc(p.title) + '</a>');
    });
    document.getElementById('nav').innerHTML = items.join('');

    // language picker: a small globe button that opens the list
    var current = location.hash.replace(/^#\/?[a-z]{2}\/?/, '');
    var curLang = site.languages.filter(function (l) { return l.code === lang; })[0] || {};
    document.getElementById('lang').innerHTML =
      '<details class="lang-pick"><summary aria-label="' + esc(curLang.name || 'Sprache') + '">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6">' +
      '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>' +
      '<span>' + esc(curLang.label || lang) + '</span></summary><div class="lang-menu">' +
      site.languages.map(function (l) {
        return '<a href="#/' + l.code + '/' + current + '" class="' + (l.code === lang ? 'active' : '') +
          '" data-lang="' + l.code + '" hreflang="' + l.code + '">' + esc(l.name || l.label || l.code) + '</a>';
      }).join('') + '</div></details>';

    var L = c.labels || {};
    var social = (site.social || []).map(function (s) {
      return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.label) + '</a>';
    });
    if (site.email) social.unshift('<a href="' + mailto(L.mailHello) + '">' + esc(L.contact || L.email || 'E-Mail') + '</a>');
    // one quiet line: contact, legal pages, copyright
    document.getElementById('footer').innerHTML =
      '<div class="footer-meta">' + social.join('') +
      (c.pages || []).filter(function (p) { return p.legal; }).map(function (p) {
        return '<a href="' + link(lang, p.slug) + '">' + esc(p.title) + '</a>';
      }).join('') + '<span>© ' + new Date().getFullYear() + ' ' + esc(site.name) + '</span>' +
      (c.footer ? '<span>' + md.inline(c.footer) + '</span>' : '') + '</div>';
  }

  function mailto(subject) {
    return 'mailto:' + esc(site.email) + (subject ? '?subject=' + encodeURIComponent(subject) : '');
  }

  function setActive(key) {
    document.querySelectorAll('#nav a').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-k') === key);
    });
  }

  function newsletterBlock(lang, noRead) {
    var c = t(lang).newsletter;
    if (!c) return '';
    var su = c.signup || {};
    var form = su.url ? '<form class="nl-form" data-provider="' + esc(su.provider || '') + '" data-url="' + esc(su.url) + '" novalidate>' +
      '<input type="email" name="email" required autocomplete="email" placeholder="' + esc(c.placeholder || 'E-Mail') + '" aria-label="' + esc(c.placeholder || 'E-Mail') + '">' +
      '<button class="btn" type="submit">' + esc(c.button || 'OK') + '</button>' +
      '<p class="nl-msg" aria-live="polite" data-ok="' + esc(c.ok || '✓') + '" data-error="' + esc(c.error || '×') + '"></p></form>' : '';
    return '<section class="newsletter">' +
      (c.label ? '<p class="label">' + esc(c.label) + '</p>' : '') +
      (c.title ? '<h2>' + esc(c.title) + '</h2>' : '') +
      (c.text ? '<div class="prose">' + md.render(c.text) + '</div>' : '') +
      '<div class="nl-side">' + form +
      (c.pitch ? '<p class="pitch">' + md.inline(c.pitch) + '</p>' : '') + '</div>' +
      (c.read && !noRead && postsFor(lang).length ? '<p class="nl-read"><a class="more" href="' + link(lang, 'blog') + '">' + esc(c.read) + ' →</a></p>' : '') +
      '</section>';
  }

  // sign-up without leaving the page: Ghost members API (German), Substack (prefilled, new tab)
  function bindSignups() {
    document.querySelectorAll('.nl-form').forEach(function (f) {
      if (f.dataset.bound) return; f.dataset.bound = '1';
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var input = f.querySelector('input'), msg = f.querySelector('.nl-msg'), btn = f.querySelector('button');
        var email = input.value.trim();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { input.focus(); msg.textContent = msg.getAttribute('data-error'); return; }
        var url = f.getAttribute('data-url').replace(/\/$/, '');
        if (f.getAttribute('data-provider') === 'substack') {
          window.open(url + '/subscribe?email=' + encodeURIComponent(email), '_blank', 'noopener');
          return;
        }
        btn.disabled = true; msg.textContent = '…';
        fetch(url + '/members/api/integrity-token/').then(function (r) { return r.ok ? r.text() : ''; }).catch(function () { return ''; })
          .then(function (token) {
            var body = { email: email, emailType: 'signup', labels: [] };
            if (token) body.integrityToken = token;
            return fetch(url + '/members/api/send-magic-link/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
          })
          .then(function (r) {
            if (!r.ok) throw new Error(r.status);
            f.classList.add('done'); msg.textContent = msg.getAttribute('data-ok'); input.value = '';
          })
          .catch(function () { msg.textContent = msg.getAttribute('data-error'); })
          .then(function () { btn.disabled = false; });
      });
    });
  }

  // Ghost's official embeddable signup form (same as on the old carrd page)
  function mountSignups() {
    var n = site.newsletter || {};
    document.querySelectorAll('.ghost-signup').forEach(function (el) {
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/ghost/signup-form@~0.3/umd/signup-form.min.js';
      s.async = true;
      s.setAttribute('data-site', el.getAttribute('data-site'));
      s.setAttribute('data-locale', el.getAttribute('data-locale'));
      s.setAttribute('data-button-color', isDeluxe() ? (n.accentButtonColor || '#8A2E2B') : (n.buttonColor || '#222222'));
      s.setAttribute('data-button-text-color', n.buttonTextColor || '#FFFFFF');
      // if the script is blocked (ad blocker, strict embed), fall back to a plain link
      s.onerror = function () {
        el.innerHTML = '<a class="btn" href="' + esc(el.getAttribute('data-site')) + '#/portal/signup" target="_blank" rel="noopener">' +
          esc(el.getAttribute('data-button') || 'Newsletter') + ' →</a>';
      };
      el.appendChild(s);
    });
  }

  function postList(lang, list) {
    if (!list.length) return '<p class="muted">' + esc(t(lang).labels.noPosts || '') + '</p>';
    return '<ul class="post-list">' + list.map(function (p) {
      return '<li><a href="' + link(lang, 'blog/' + p.slug) + '">' +
        '<span class="post-title">' + esc(p.title) + '</span>' +
        '<span class="post-date">' + esc(fmtDate(p.date, lang)) + '</span></a>' +
        (p.excerpt ? '<p class="post-excerpt">' + md.inline(p.excerpt) + '</p>' : '') + '</li>';
    }).join('') + '</ul>';
  }

  function sectionBlock(s) {
    var html = '<section class="block" id="' + esc(s.id || '') + '">' +
      '<p class="label">' + esc(s.title) + '</p>';
    if (s.body) html += '<div class="prose">' + md.render(s.body) + '</div>';
    if (s.items && s.items.length) {
      html += '<ul class="items">' + s.items.map(function (it) {
        var title = it.url
          ? '<a href="' + esc(it.url) + '"' + (/^https?:/.test(it.url) ? ' target="_blank" rel="noopener"' : '') + '>' + esc(it.title) + '</a>'
          : '<span>' + esc(it.title) + '</span>';
        return '<li' + (it.logo ? ' class="has-logo"' : '') + '>' + (it.logo ? '<img class="item-logo" src="' + esc(it.logo) + '" alt="" loading="lazy">' : '') + '<div class="item-head">' + title +
          (it.meta ? '<span class="item-meta">' + esc(it.meta) + '</span>' : '') + '</div>' +
          (it.text ? '<div class="item-text">' + md.inline(it.text) + '</div>' : '') + '</li>';
      }).join('') + '</ul>';
    }
    return html + '</section>';
  }

  function home(lang) {
    if (isDeluxe()) return homeMagazine(lang);
    var c = t(lang);
    var latest = postsFor(lang).slice(0, c.latestCount || 5);
    var html = '<section class="hero">' +
      (site.photo ? '<img class="portrait" src="' + esc(site.photo) + '" alt="' + esc(site.name) + '">' : '') +
      (c.kicker ? '<p class="label">' + esc(c.kicker) + '</p>' : '') +
      '<h1>' + md.inline(c.tagline || site.name) + '</h1>' +
      (c.intro ? '<div class="prose lead">' + md.render(c.intro) + '</div>' : '') +
      (c.cta && c.cta.length ? '<div class="cta">' + c.cta.map(function (b, i) {
        return '<a class="btn' + (i ? ' ghost' : '') + '" href="' + esc(b.url) + '"' +
          (/^https?:/.test(b.url) ? ' target="_blank" rel="noopener"' : '') + '>' + esc(b.label) + '</a>';
      }).join('') + '</div>' : '') +
      '</section>';

    (c.sections || []).forEach(function (s) { if (!s.hidden && s.position !== 'bottom') html += sectionBlock(s); });

    if (latest.length && c.showLatest !== false) {
      html += '<section class="block"><p class="label">' + esc(c.labels.latest) + '</p>' + postList(lang, latest) +
        '<p><a class="more" href="' + link(lang, 'blog') + '">' + esc(c.labels.allPosts) + ' →</a></p></section>';
    }
    html += newsletterBlock(lang);
    (c.sections || []).forEach(function (s) { if (!s.hidden && s.position === 'bottom') html += sectionBlock(s); });
    return html;
  }

  /* ---- "Minimal Steel Deluxe" layout: big portrait hero, newsletter band, cards, topics ---- */
  function topicsOf(lang) {
    var count = {};
    postsFor(lang).forEach(function (p) { (p.tags || []).forEach(function (t) { count[t] = (count[t] || 0) + 1; }); });
    return Object.keys(count).sort().map(function (t) { return [t, count[t]]; });
  }
  function homeMagazine(lang) {
    var c = t(lang), latest = postsFor(lang).slice(0, c.latestCount || 5);
    var html = '<section class="m-hero"><div class="m-hero-text">' +
      '<h1>' + md.inline(c.hello || c.tagline || site.name) + '</h1>' +
      (c.intro ? '<div class="prose lead">' + md.render(c.intro) + '</div>' : '') +
      '</div>' + (site.photoWide || site.photo ? '<figure class="m-photo"><img src="' + esc(site.photoWide || site.photo) + '" alt="' + esc(site.name) + '"></figure>' : '') +
      '</section>';
    html += '<div class="m-band">' + newsletterBlock(lang) + '</div>';
    var gbp = (c.pages || []).filter(function (x) { return x.guestbook; })[0];
    if (gbp) html += '<section class="home-gb"><h2>' + esc(gbp.heading || gbp.title) + '</h2>' + guestbook(lang, gbp, true) + '</section>';
    (c.sections || []).forEach(function (s) {
      if (s.hidden) return;
      html += '<section class="m-cards" id="' + esc(s.id || '') + '"><p class="label">' + esc(s.title) + '</p>' +
        (s.body ? '<div class="prose">' + md.render(s.body) + '</div>' : '') +
        '<div class="m-grid">' + (s.items || []).map(function (it) {
          var inner = '<div class="m-logo">' + (it.logo ? '<img src="' + esc(it.logo) + '" alt="' + esc(it.title) + ' Logo" loading="lazy">' : '') + '</div>' +
            (it.meta ? '<p class="m-meta">' + esc(it.meta) + '</p>' : '') + '<h3>' + esc(it.title) + '</h3>' +
            (it.text ? '<p class="m-text">' + md.inline(it.text) + '</p>' : '') + (it.url ? '<span class="m-go">→</span>' : '');
          return it.url ? '<a class="m-card" href="' + esc(it.url) + '"' + (/^https?:/.test(it.url) ? ' target="_blank" rel="noopener"' : '') + '>' + inner + '</a>'
                        : '<div class="m-card">' + inner + '</div>';
        }).join('') + '</div></section>';
    });
    if (c.showLatest === false) return html;
    html += '<section class="m-posts"><p class="label">' + esc(c.labels.latest) + '</p>' + postList(lang, latest) +
      (latest.length ? '<p><a class="more" href="' + link(lang, 'blog') + '">' + esc(c.labels.allPosts) + ' →</a></p>' : '') + '</section>';
    var topics = topicsOf(lang);
    if (topics.length) html += '<section class="m-topics"><p class="label">' + esc(c.labels.topics || 'topics') + '</p><div class="m-tags">' +
      topics.map(function (tc) { return '<a href="' + link(lang, 'blog') + '" data-tag="' + esc(tc[0]) + '">' + esc(tc[0]) + ' <span>(' + tc[1] + ')</span></a>'; }).join('') + '</div></section>';
    return html;
  }

  // archive: just the titles
  function blog(lang) {
    var c = t(lang);
    document.title = (c.blogTitle || 'Playful Passage') + ' · ' + site.name;
    return '<section class="page archive"><ul class="archive-list">' + postsFor(lang).map(function (p) {
      return '<li><a href="' + link(lang, 'blog/' + p.slug) + '"><span class="post-title">' + esc(p.title) + '</span></a></li>';
    }).join('') + '</ul></section>' + (isDeluxe() ? '<div class="m-band">' + newsletterBlock(lang, true) + '</div>' : newsletterBlock(lang, true));
  }

  function post(lang, slug) {
    var c = t(lang);
    var p = postsFor(lang).filter(function (x) { return x.slug === slug; })[0] ||
            posts.filter(function (x) { return x.slug === slug; })[0];
    if (!p) return notFound(lang);
    document.title = p.title + ' · ' + site.name;
    return '<article class="page post">' +
      '<p class="label"><a href="' + link(lang, 'blog') + '">← ' + esc(c.blogTitle || c.nav.blog) + '</a></p>' +
      '<h1>' + esc(p.title) + '</h1>' +
      '<p class="post-meta">' + esc(fmtDate(p.date, lang)) +
      (p.tags && p.tags.length ? ' · ' + p.tags.map(esc).join(', ') : '') + '</p>' +
      (p.cover ? '<img class="cover" src="' + esc(p.cover) + '" alt="">' : '') +
      '<div class="prose">' + (p.html ? p.html : md.render(p.body)) + '</div>' +
      (p.auto && c.labels.auto ? '<p class="post-source">' + esc(c.labels.auto) + '</p>' : '') +
      (p.source ? '<p class="post-source">' + esc(c.labels.original || 'Original') + ': <a href="' + esc(p.source) +
        '" target="_blank" rel="noopener">' + esc(p.source.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')) + '</a></p>' : '') +
      '</article>' + (isDeluxe() ? '<div class="m-band">' + newsletterBlock(lang, true) + '</div>' : newsletterBlock(lang, true));
  }

  function page(lang, slug) {
    var c = t(lang);
    var p = (c.pages || []).filter(function (x) { return x.slug === slug; })[0];
    if (!p) return notFound(lang);
    document.title = p.title + ' · ' + site.name;
    return '<section class="page' + (p.legal ? ' legal' : '') + '">' + (p.label ? '<p class="label">' + esc(p.label) + '</p>' : '') +
      '<h1>' + esc(p.heading || p.title) + '</h1>' +
      (p.body ? '<div class="prose">' + md.render(p.body) + '</div>' : '') + (p.guestbook ? guestbook(lang, p) : '') + '</section>' +
      (p.newsletter ? newsletterBlock(lang) : '');
  }

  function guestbook(lang, p, home) {
    var list = (site.guestbook || []).filter(function (e) { return e && e.text; })
      .sort(function (a, b) { return (a.date || '') < (b.date || '') ? 1 : -1; });
    var nl = t(lang).newsletter || {}, su = nl.signup || {};
    var entries = '<ul class="guestbook">' + list.map(function (e) {
        return '<li><p class="gb-text">' + md.inline(e.text) + '</p><p class="gb-meta">' + esc(e.name || '') +
          (e.date ? ' · ' + esc(fmtDate(e.date, lang)) : '') + '</p></li>';
      }).join('') + '</ul>';
    var browse = home && list.length ? '<p class="nl-read gb-browse"><a class="more" href="' + link(lang, p.slug) + '">' + esc(p.browse || 'Stöbern') + ' →</a></p>' : '';
    return (home ? '' : entries) + '<form class="gb-write" data-to="' + esc(site.email || '') + '" data-step="1" novalidate>' +
      '<textarea name="message" rows="1" placeholder="' + esc(p.placeholder || '') + '" aria-label="' + esc(p.title) + '"></textarea>' +
      '<div class="gb-step gb-s1"><button class="btn" type="submit">' + esc(p.send || 'OK') + '</button></div>' +
      '<div class="gb-step gb-s2"><input name="author" autocomplete="name" placeholder="' + esc(p.namePlaceholder || '') + '" aria-label="' + esc(p.namePlaceholder || '') + '">' +
        '<button class="btn" type="submit">' + esc(p.sign || 'OK') + '</button></div>' +
      '<p class="gb-msg" aria-live="polite" data-error="' + esc(p.error || '×') + '"></p></form>' +
      '<div class="gb-thanks" hidden><p>' + esc(p.thanks || '') + '</p>' +
      (su.url ? '<p class="gb-ask">' + esc(p.passage || '') + '</p>' +
        '<form class="nl-form" data-provider="' + esc(su.provider || '') + '" data-url="' + esc(su.url) + '" novalidate>' +
        '<input type="email" name="email" autocomplete="email" placeholder="' + esc(nl.placeholder || 'E-Mail') + '" aria-label="' + esc(nl.placeholder || 'E-Mail') + '">' +
        '<button class="btn" type="submit">' + esc(nl.button || 'OK') + '</button>' +
        '<p class="nl-msg" aria-live="polite" data-ok="' + esc(nl.ok || '✓') + '" data-error="' + esc(nl.error || '×') + '"></p></form>' : '') +
      '</div>' +
      browse;
  }

  // entries are sent to Daniel by mail (FormSubmit) and published by him in the editor
  function bindGuestbook() {
    var f = document.querySelector('.gb-write');
    if (!f) return;
    var ta = f.message, msg = f.querySelector('.gb-msg');
    var grow = function () { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; f.classList.toggle('has-text', !!ta.value.trim()); };
    ta.addEventListener('input', grow);
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); f.requestSubmit(); } });
    if (!f.closest('.home-gb')) setTimeout(function () { ta.focus({ preventScroll: true }); }, 300);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!ta.value.trim()) { ta.focus(); return; }
      if (f.getAttribute('data-step') === '1') { f.setAttribute('data-step', '2'); setTimeout(function () { f.author.focus(); }, 250); return; }
      if (!f.author.value.trim()) { f.author.focus(); return; }
      var btns = f.querySelectorAll('button'); btns.forEach(function (b) { b.disabled = true; });
      msg.textContent = '…';
      // FormSubmit often needs a minute to answer: thank the visitor right away unless it fails fast
      var failed = false, thanked = false;
      var thank = function () { if (failed || thanked) return; thanked = true; f.hidden = true; document.querySelector('.gb-thanks').hidden = false; };
      var who = f.author.value.trim(), text = ta.value.trim(), key = site.guestbookKey;
      // Web3Forms (fast) once a key is set, FormSubmit otherwise
      var body;
      if (key) {   // plain form data: no CORS preflight
        body = new FormData();
        [['access_key', key], ['subject', 'Gästebuch: ' + who], ['from_name', 'danielstofft.com'], ['name', who], ['message', text],
          ['freischalten', location.origin + '/editor/#gb=' + encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify({ n: who, t: text, d: new Date().toISOString().slice(0, 10) })))))]]
          .forEach(function (kv) { body.append(kv[0], kv[1]); });
      } else {
        body = JSON.stringify({ _subject: 'Gästebuch: ' + who, _template: 'box', _captcha: 'false', name: who, message: text, seite: location.href });
      }
      fetch(key ? 'https://api.web3forms.com/submit' : 'https://formsubmit.co/ajax/' + f.getAttribute('data-to'), {
        method: 'POST', keepalive: true, body: body,
        headers: key ? { Accept: 'application/json' } : { 'Content-Type': 'application/json', Accept: 'application/json' }
      }).then(thank, function () {
        if (thanked) return;
        failed = true; msg.textContent = msg.getAttribute('data-error'); btns.forEach(function (b) { b.disabled = false; });
      });
      setTimeout(thank, 2500);
    });
  }

  function notFound(lang) {
    return '<section class="page"><h1>404</h1><p><a href="' + link(lang) + '">← ' + esc(site.name) + '</a></p></section>';
  }

  function bindSearch(lang) {
    var input = document.getElementById('search');
    if (!input) return;
    input.addEventListener('input', function () {
      var q = input.value.trim().toLowerCase();
      var list = postsFor(lang).filter(function (p) {
        return !q || (p.title + ' ' + (p.excerpt || '') + ' ' + (p.body || p.html || '') + ' ' + (p.tags || []).join(' ')).toLowerCase().indexOf(q) > -1;
      });
      document.getElementById('post-index').innerHTML = postList(lang, list);
    });
  }

  function route() {
    var r = parseRoute();
    if (!r) return;
    try { localStorage.setItem('lang', r.lang); } catch (e) {}
    document.body.className = 'theme-' + (isDeluxe() ? 'minimal-steel-deluxe' : 'minimal') +
      (site.background === 'black' ? ' bg-black' : '');
    document.documentElement.style.background = site.background === 'black' ? '#000' : '';
    renderChrome(r.lang);
    var p = r.parts, html, key = '';
    if (!p.length) html = home(r.lang);
    else if (p[0] === 'blog' && p[1]) { html = post(r.lang, p[1]); key = 'blog'; }
    else if (p[0] === 'blog') { html = blog(r.lang); key = 'blog'; }
    else { html = page(r.lang, p[0]); key = p[0]; }
    app.innerHTML = html;
    setActive(key);
    bindSearch(r.lang);
    mountSignups();
    bindSignups();
    bindGuestbook();
    window.scrollTo(0, 0);
  }

  Promise.all([load('content/site.json'), load('content/posts.json').catch(function () { return []; }),
               load('content/passage.json').catch(function () { return []; })])
    .then(function (res) {
      site = res[0];
      // own posts first; Playful Passage issues (imported from Ghost) are added unless an own post uses the same slug
      var own = res[1] || [], taken = {};
      own.forEach(function (p) { taken[p.slug + '|' + (p.lang || '')] = 1; });
      posts = own.concat((res[2] || []).filter(function (p) { return !taken[p.slug + '|' + p.lang]; }));
      window.addEventListener('hashchange', route);
      document.addEventListener('click', function (e) {
        var d = document.querySelector('.lang-pick');
        if (d && d.open && !d.contains(e.target)) d.open = false;
      });
      route();
    })
    .catch(function (e) { app.innerHTML = '<p>Content could not be loaded. ' + esc(String(e)) + '</p>'; });
})();
