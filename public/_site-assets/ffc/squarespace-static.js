// Added by FFC: the phone menu from the Squarespace site, without Squarespace's
// scripts. Opens and closes the menu and its folders.
(function () {
  var body = document.body;
  function folder(id) {
    return document.querySelector('.header-menu-nav-folder[data-folder="' + id + '"]');
  }
  function show(id) {
    document.querySelectorAll('.header-menu-nav-folder').forEach(function (f) {
      f.classList.remove('header-menu-nav-folder--active', 'header-menu-nav-folder--open');
    });
    var root = folder('root');
    var target = folder(id) || root;
    if (target !== root && root) root.classList.add('header-menu-nav-folder--open');
    target.classList.add('header-menu-nav-folder--active');
    // Tab reaches the links of the folder on screen, not the ones off to the side.
    document.querySelectorAll('.header-menu-nav-folder a').forEach(function (a) {
      if (a.closest('.header-menu-nav-folder') === target) a.removeAttribute('tabindex');
      else a.setAttribute('tabindex', '-1');
    });
    return target;
  }
  document.addEventListener('click', function (e) {
    var burger = e.target.closest('.header-burger-btn');
    if (burger) {
      e.preventDefault();
      var open = !body.classList.contains('header--menu-open');
      body.classList.toggle('header--menu-open', open);
      // Tab stays in the open menu instead of moving to links hidden behind it.
      ['page', 'footer-sections', 'ffc-standard-footer'].forEach(function (id) {
        var part = document.getElementById(id);
        if (part) part.inert = open;
      });
      document.querySelectorAll('.header-burger-btn').forEach(function (b) {
        b.classList.toggle('burger--active', open);
        b.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      if (!open) show('root');
      return;
    }
    var inMenu = e.target.closest('.header-menu');
    if (!inMenu) return;
    var link = e.target.closest('a[data-folder-id]');
    if (link) {
      e.preventDefault();
      var opened = show(link.getAttribute('data-folder-id')).querySelector('a');
      if (opened) opened.focus({ preventScroll: true });
      return;
    }
    var back = e.target.closest('[data-action="back"]');
    if (back) {
      e.preventDefault();
      var left = back.closest('.header-menu-nav-folder').getAttribute('data-folder');
      var parent = show('root').querySelector('a[data-folder-id="' + left + '"]');
      if (parent) parent.focus({ preventScroll: true });
    }
  });
})();

// Added by FFC: the Squarespace forms (newsletter and sponsor interest) posted
// to Squarespace's servers, which a static copy does not have. The newsletter
// button opens the Zeffy email sign-up form. The sponsor form checks
// the required fields, then opens an email draft that carries the answers. A
// visitor without an email app gets the address, the answers to copy and a
// phone number, so nobody is left with a form that went nowhere (issue #21).
(function () {
  var EMAIL = 'info@centralpa4thfest.org';
  var SPONSOR_EMAIL = 'sponsors@centralpa4thfest.org';
  var SPONSOR_PHONE = '814-571-1521';
  var SIGNUP_URL = 'https://www.zeffy.com/en-US/newsletter-form/get-central-pa-4th-fest-news-by-email';
  function clean(text) {
    return text.replace(/\(required\)/i, '').replace(/\s+/g, ' ').trim();
  }
  function groupLabel(el) {
    var item = el.closest('.form-item');
    var t = item && item.querySelector('label.title, legend, .title');
    return clean(t ? t.textContent : el.getAttribute('placeholder') || el.name || '');
  }
  function labelFor(el) {
    var own = el.id && el.form && el.form.querySelector('label[for="' + el.id + '"]');
    return own ? clean(own.textContent) : groupLabel(el);
  }
  // Hidden fields and Squarespace's spam trap (no label, not reachable by Tab).
  function skipped(el) {
    return el.type === 'hidden' || el.type === 'submit' || el.type === 'button' || el.tabIndex === -1;
  }
  function answers(form) {
    var lines = [];
    var last = '';
    form.querySelectorAll('input, select, textarea').forEach(function (el) {
      if (skipped(el)) return;
      var box = el.type === 'checkbox' || el.type === 'radio';
      if (box && !el.checked) return;
      var v = (el.value || '').trim();
      if (!v) return;
      var label = box ? groupLabel(el) : labelFor(el);
      // Ticked choices of one question share a line.
      if (box && label === last) lines[lines.length - 1] += ', ' + v;
      else lines.push(label + ': ' + v);
      last = label;
    });
    return lines;
  }
  function firstMissing(form) {
    var fields = form.querySelectorAll('[aria-required="true"]');
    for (var i = 0; i < fields.length; i++) {
      if (!skipped(fields[i]) && !fields[i].value.trim()) return fields[i];
    }
    return null;
  }
  function note(form, html) {
    var box = form.parentNode.querySelector('.ffc-form-note');
    if (!box) {
      // A newsletter message goes right under the button, centered like it.
      var body = form.querySelector('.newsletter-form-body');
      box = document.createElement('div');
      box.className = 'ffc-form-note';
      box.id = 'ffc-form-note-' + (document.querySelectorAll('.ffc-form-note').length + 1);
      box.setAttribute('role', 'status');
      box.style.cssText =
        'margin-top:12px;font-size:1rem;line-height:1.5' + (body ? ';text-align:center' : '');
    }
    (form.querySelector('.newsletter-form-body') || form).insertAdjacentElement('afterend', box);
    box.innerHTML = html;
    return box;
  }
  // Point at the field to fix, and tie the message to it so a screen reader
  // reads the two together.
  function fix(form, field, text) {
    var box = note(form, '');
    box.textContent = text;
    // Beside the field: under a long form nobody would see it.
    var item = field.closest('.form-item');
    if (item) item.appendChild(box);
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', box.id);
    field.focus();
  }
  function clearFixes(form) {
    form.querySelectorAll('[aria-describedby^="ffc-form-note-"]').forEach(function (el) {
      el.removeAttribute('aria-invalid');
      el.removeAttribute('aria-describedby');
    });
  }
  function emailAnswers(form, to, subject, text) {
    var href = 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
    var box = note(
      form,
      '<p style="margin:0 0 8px"><strong>One more step: send us your answers.</strong> An email to ' +
        to +
        ' should have opened with your answers filled in. Press Send there to finish.</p>' +
        '<p style="margin:0 0 8px">Nothing opened? <a class="ffc-form-again" href="mailto:' +
        to +
        '" style="text-decoration:underline">Try again</a>, or copy your answers and email them to ' +
        '<a href="mailto:' +
        to +
        '" style="text-decoration:underline">' +
        to +
        '</a>. You can also call Derek Leonard at <a href="tel:+1' +
        SPONSOR_PHONE.replace(/-/g, '') +
        '" style="text-decoration:underline">' +
        SPONSOR_PHONE +
        '</a>.</p>' +
        '<textarea class="ffc-form-answers" readonly rows="6" aria-label="Your answers" ' +
        'style="width:100%;box-sizing:border-box;padding:8px;font:inherit;color:#111;background:#fff;border:1px solid #767676"></textarea>' +
        '<button type="button" class="ffc-form-copy" ' +
        'style="margin-top:8px;padding:10px 16px;font:inherit;font-weight:600;color:#111;background:#fff;border:1px solid #111;cursor:pointer">Copy my answers</button>'
    );
    // Set as properties, never as HTML: these carry what the visitor typed.
    box.querySelector('.ffc-form-again').href = href;
    var area = box.querySelector('textarea');
    area.value = text;
    var copy = box.querySelector('button');
    copy.addEventListener('click', function () {
      function done() {
        copy.textContent = 'Copied';
      }
      function byHand() {
        area.focus();
        area.select();
        if (document.execCommand && document.execCommand('copy')) done();
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, byHand);
      } else byHand();
    });
    window.location.href = href;
  }
  document.addEventListener(
    'submit',
    function (e) {
      var form = e.target;
      if (!form || form.tagName !== 'FORM') return;
      e.preventDefault();
      clearFixes(form);
      var newsletter = form.classList.contains('newsletter-form');
      var missing = newsletter ? null : firstMissing(form);
      if (missing && missing.type !== 'email') {
        fix(form, missing, 'Please fill in: ' + labelFor(missing) + '.');
        return;
      }
      var email = form.querySelector('input[type="email"]');
      if (email && !email.value.trim()) {
        fix(form, email, 'Please enter your email address.');
        return;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
        fix(form, email, 'Please enter a valid email address.');
        return;
      }
      // Newsletter sign-ups now go to the 4th Fest Zeffy sign-up form (issue #62).
      if (newsletter) {
        document.dispatchEvent(new CustomEvent('ffc:form-send', { detail: { form: 'newsletter' } }));
        window.open(SIGNUP_URL, '_blank', 'noopener');
        note(
          form,
          'Our email sign-up form opens in a new tab. Enter your email address there to finish. If it did not open, <a href="' +
            SIGNUP_URL +
            '" target="_blank" rel="noopener" style="text-decoration:underline">open the sign-up form here</a>.'
        );
        return;
      }
      // Tell the analytics loader (it only passes this on after consent).
      // The form's type goes along, never the answers.
      var path = location.pathname;
      var sponsor = /\/sponsorship(\/|$)/.test(path);
      var kind = sponsor ? 'sponsor' : /\/volunteer-sign-up(\/|$)/.test(path) ? 'volunteer' : 'other';
      document.dispatchEvent(new CustomEvent('ffc:form-send', { detail: { form: kind } }));
      var subject = sponsor ? '4th Fest sponsorship inquiry' : document.title.split(' — ')[0] + ' form';
      emailAnswers(form, sponsor ? SPONSOR_EMAIL : EMAIL, subject, answers(form).join('\n'));
    },
    true
  );
})();

// Added by FFC: Squarespace redraws each wavy section edge for the section's
// current height. The copy kept the shape drawn for a desktop-width section,
// so on a phone (where sections are much taller) the waves came out several
// times too deep and covered buttons. Rescale each wave to the edge's real
// height, on load and whenever the window size changes.
(function () {
  var NUM = /-?\d*\.?\d+(?:e-?\d+)?/gi;

  function amplitude(d) {
    var low = 1;
    d.replace(/[ML]\s*(-?[\d.]+)\s*,\s*(-?[\d.e-]+)/g, function (m, x, y) {
      var v = parseFloat(y);
      if (v >= 0 && v < low) low = v;
      return m;
    });
    return 1 - low;
  }

  function rescale(d, k) {
    return d.replace(/([MLlcs])([^MLlcsz]*)/g, function (m, cmd, args) {
      var i = 0;
      return (
        cmd +
        args.replace(NUM, function (n) {
          var odd = i++ % 2 === 1;
          if (!odd) return n;
          var v = parseFloat(n);
          if (cmd === 'M' || cmd === 'L') return v < 0 ? n : String(1 - (1 - v) * k);
          return String(v * k);
        })
      );
    });
  }

  function fit() {
    var sections = document.querySelectorAll('section.has-section-divider');
    for (var s = 0; s < sections.length; s++) {
      var sec = sections[s];
      var block = sec.querySelector('.section-divider-block');
      var border = sec.querySelector('.section-border') || sec;
      var h = border.getBoundingClientRect().height;
      if (!block || !h) continue;
      var want = block.getBoundingClientRect().height / h;
      var paths = sec.querySelectorAll('path.section-divider-clip, path.section-divider-stroke');
      for (var p = 0; p < paths.length; p++) {
        var path = paths[p];
        var orig = path.getAttribute('data-ffc-d');
        if (!orig) {
          orig = path.getAttribute('d');
          path.setAttribute('data-ffc-d', orig);
        }
        // The stroke path starts with an off-canvas marker (M-100,...) that is
        // not part of the wave; keep it as it is. The wave itself starts at -1
        // or, on some pages, a hair further out (M-1.006,...).
        var cut = orig.search(/M-1(\.\d+)?,/);
        var head = cut > 0 ? orig.slice(0, cut) : '';
        var wave = cut > 0 ? orig.slice(cut) : orig;
        var have = amplitude(wave);
        if (!have) continue;
        path.setAttribute('d', head + rescale(wave, want / have));
      }
    }
  }

  var timer;
  function soon() {
    clearTimeout(timer);
    timer = setTimeout(fit, 100);
  }
  fit(); // This script is the last thing on the page, so everything is there.
  window.addEventListener('load', fit);
  window.addEventListener('resize', soon);
  // A section also grows when its fonts arrive, a FAQ answer opens or a form
  // message appears, with the window staying the same size.
  if (window.ResizeObserver) {
    var watch = new ResizeObserver(soon);
    document.querySelectorAll('section.has-section-divider').forEach(function (sec) {
      watch.observe(sec);
    });
  }
})();

// Gallery reels (Photos page): Squarespace's own reel script does not run on
// the static copy, so the arrows did nothing. Lay the photos out in a row with
// the current one centred, and move one photo per arrow click, looping.
(function () {
  function widths(items, h) {
    return items.map(function (it) {
      var img = it.querySelector('img');
      var d = ((img && img.getAttribute('data-image-dimensions')) || '3x2').split('x');
      var w = Number(d[0]) || 3;
      var hh = Number(d[1]) || 2;
      return Math.round((h * w) / hh);
    });
  }

  function layout(reel) {
    var list = reel.querySelector('.gallery-reel-list');
    if (!list) return;
    var items = Array.prototype.slice.call(list.querySelectorAll('.gallery-reel-item'));
    var n = items.length;
    if (!n) return;
    list.style.height = '';
    if (reel.ffcHeight === undefined) reel.ffcHeight = reel.style.height;
    reel.style.height = reel.ffcHeight;
    var h = list.clientHeight || reel.clientHeight;
    var w = list.clientWidth || reel.clientWidth;
    if (!h || !w) return;
    // On phones the reel's fixed height made each photo wider than the
    // screen, so its sides were cut off. Size the reel so the widest photo
    // fits the screen width.
    if (window.matchMedia('(max-width: 767px)').matches) {
      var minRatio = Infinity;
      items.forEach(function (it) {
        var img = it.querySelector('img');
        var d = ((img && img.getAttribute('data-image-dimensions')) || '3x2').split('x');
        var r = (Number(d[1]) || 2) / (Number(d[0]) || 3);
        if (r < minRatio) minRatio = r;
      });
      h = Math.round(w * minRatio);
      list.style.height = h + 'px';
      reel.style.height = 'auto';
    }
    var ws = widths(items, h);
    var a = ((reel.ffcIndex || 0) % n + n) % n;
    var pos = [];
    var left = (w - ws[a]) / 2;
    var right = left + ws[a];
    pos[a] = left;
    // Half the photos go to the right of the current one, the rest to the left.
    for (var k = 1; k <= Math.floor(n / 2); k++) {
      var i = (a + k) % n;
      pos[i] = right;
      right += ws[i];
    }
    for (var m = 1; m < n - Math.floor(n / 2); m++) {
      var q = (a - m + n) % n;
      left -= ws[q];
      pos[q] = left;
    }
    items.forEach(function (it, idx) {
      it.style.width = ws[idx] + 'px';
      it.style.height = h + 'px';
      it.style.transform = 'translate(' + Math.round(pos[idx]) + 'px, 0)';
      var src = it.querySelector('.gallery-reel-item-src');
      if (src) {
        src.setAttribute('data-visible', 'true');
        src.setAttribute('data-loaded', 'true');
      }
      // Fetch a photo when it is on screen or one screen away (live_review.py
      // parks the address of the others in data-ffc-src).
      var img = it.querySelector('img[data-ffc-src]');
      if (img && pos[idx] < 2 * w && pos[idx] + ws[idx] > -w) {
        img.src = img.getAttribute('data-ffc-src');
        img.removeAttribute('data-ffc-src');
      }
      if (idx === a) it.setAttribute('data-active', 'true');
      else it.removeAttribute('data-active');
    });
  }

  function setup() {
    var reels = document.querySelectorAll('.gallery-reel');
    Array.prototype.forEach.call(reels, function (reel) {
      if (reel.ffcReel) return;
      reel.ffcReel = true;
      reel.ffcIndex = 0;
      var next = reel.querySelector('[data-next]');
      var prev = reel.querySelector('[data-previous]');
      if (next)
        next.addEventListener('click', function (e) {
          e.preventDefault();
          reel.ffcIndex++;
          layout(reel);
        });
      if (prev)
        prev.addEventListener('click', function (e) {
          e.preventDefault();
          reel.ffcIndex--;
          layout(reel);
        });
      // Swipe between photos on a touch screen.
      var startX = null;
      var startY = 0;
      reel.addEventListener(
        'touchstart',
        function (e) {
          startX = e.touches.length === 1 ? e.touches[0].clientX : null;
          startY = e.touches[0].clientY;
        },
        { passive: true }
      );
      reel.addEventListener('touchend', function (e) {
        if (startX === null) return;
        var dx = e.changedTouches[0].clientX - startX;
        var dy = e.changedTouches[0].clientY - startY;
        startX = null;
        if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
        reel.ffcIndex += dx < 0 ? 1 : -1;
        layout(reel);
      });
      layout(reel);
    });
  }

  var t;
  function all() {
    Array.prototype.forEach.call(document.querySelectorAll('.gallery-reel'), layout);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
  window.addEventListener('load', all);
  window.addEventListener('resize', function () {
    clearTimeout(t);
    t = setTimeout(all, 100);
  });
})();

// Added by FFC: FAQ dropdowns (accordion blocks on the Firecracker 4K and car
// show pages). Squarespace's accordion script does not run on the static copy,
// so without this the answers never open. Toggles the same class and
// aria-expanded value Squarespace's script sets.
(function () {
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('.accordion-item__click-target');
    if (!btn) return;
    var dd = document.getElementById(btn.getAttribute('aria-controls'));
    if (!dd) return;
    e.preventDefault();
    var open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    dd.classList.toggle('accordion-item__dropdown--open', open);
    var item = btn.closest('.accordion-item');
    if (item) item.classList.toggle('accordion-item--expanded', open);
  });
})();

// Added by FFC: Squarespace pushes the first section down by the header's
// height, measured live. The copy kept the desktop value (158px) in the page,
// so on a phone, where the header is about 84px, every page opened with a
// large empty gap. Measure the header again on load and on resize.
(function () {
  function fit() {
    var header = document.querySelector('#header, header.header');
    if (!header) return;
    var h = header.getBoundingClientRect().height;
    if (!h) return;
    var root = document.documentElement;
    if (root.style.getPropertyValue('--header-height')) {
      root.style.setProperty('--header-height', h + 'px');
      root.style.setProperty('--header-fixed-top-offset', h + 'px');
    }
    var first = document.querySelector('section.page-section[style*="--sqs-first-section-header-offset"]');
    if (first) {
      first.style.paddingTop = h + 'px';
      first.style.setProperty('--sqs-first-section-header-offset', h + 'px');
    }
  }
  var t;
  fit(); // This script is the last thing on the page, so everything is there.
  window.addEventListener('load', fit);
  window.addEventListener('resize', function () {
    clearTimeout(t);
    t = setTimeout(fit, 100);
  });
})();

// Added by FFC: scrolling title (the "Fireworks *" marquee). Squarespace draws
// it as SVG text laid out for the width it was captured at and moves it with
// its own script, so on the copy it stood still and was cut off on phones.
// Replace the drawing with the same words in a looping strip of plain text.
(function () {
  function build(m) {
    if (m.ffcMarquee) return;
    var svg = m.querySelector('.Marquee-svg');
    var words = Array.prototype.map.call(m.querySelectorAll('.Marquee-measure .Marquee-item'), function (el) {
      return el.textContent.trim();
    });
    if (!svg || !words.length) return;
    m.ffcMarquee = true;
    var host = svg.parentNode;
    var strip = document.createElement('span');
    strip.className = 'ffc-marquee';
    strip.setAttribute('aria-hidden', 'true');
    var track = document.createElement('span');
    track.className = 'ffc-marquee-track';
    if (m.getAttribute('data-animation-direction') === 'right') track.classList.add('ffc-marquee-track--right');
    strip.appendChild(track);
    host.replaceChild(strip, svg);
    var group = document.createElement('span');
    group.className = 'ffc-marquee-group';
    words.forEach(function (w) {
      var s = document.createElement('span');
      s.className = 'ffc-marquee-item';
      s.textContent = w;
      group.appendChild(s);
    });
    track.appendChild(group);
    // Repeat the words until one copy is wider than the screen, then double
    // it so the loop (move by half) has no seam.
    var unit = group.getBoundingClientRect().width || 1;
    var need = Math.ceil((window.innerWidth * 1.2) / unit);
    for (var i = 1; i < need; i++) track.appendChild(group.cloneNode(true));
    var copies = track.innerHTML;
    track.innerHTML = copies + copies;
    var speed = parseFloat(m.getAttribute('data-animation-speed')) || 0.5;
    var half = track.getBoundingClientRect().width / 2;
    track.style.animationDuration = Math.max(4, half / (120 * speed)) + 's';
    // Moves for five seconds, then holds still so it is easy to read (issue 222).
    setTimeout(function () {
      track.style.animationPlayState = 'paused';
    }, 5000);
  }
  function all() {
    Array.prototype.forEach.call(document.querySelectorAll('.Marquee'), build);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all);
  else all();
})();

// Added by FFC: on phones Squarespace places each block on a fixed grid of
// rows. Its own script grows and shrinks those rows to fit; on the copy the
// rows keep the size they were captured at, which left big uneven gaps
// between photos and text. On phone widths, where blocks sit one above the
// other, keep each block's width and place but stack them with even spacing.
// Grids where blocks sit side by side or overlap are left as they are.
(function () {
  var mq = window.matchMedia('(max-width: 767px)');
  // Text-like blocks and the scrolling title take the height of their words;
  // photos and buttons keep the size they were laid out at.
  var FLOW =
    '.sqs-block-html, .sqs-block-newsletter, .sqs-block-form, .sqs-block-accordion, .sqs-block-socialaccountlinks-v2, [data-definition-name="website.components.html"], [data-definition-name="website.components.newsletter"], [data-definition-name="website.components.form"], [data-definition-name="website.components.accordion"], [data-definition-name="website.components.socialLinks"], [data-definition-name="website.components.scrolling"]';
  function undo(fe) {
    fe.classList.remove('ffc-stacked');
    Array.prototype.forEach.call(fe.children, function (b) {
      b.style.order = '';
      b.style.height = '';
      b.style.width = '';
      b.style.marginLeft = '';
      b.style.marginTop = '';
    });
  }
  function stack(fe) {
    var blocks = Array.prototype.filter.call(fe.children, function (b) {
      return b.classList.contains('fe-block');
    });
    if (!blocks.length) return;
    var box = fe.getBoundingClientRect();
    var r = blocks.map(function (b) {
      return { el: b, rect: b.getBoundingClientRect() };
    });
    r.sort(function (a, b) {
      return a.rect.top - b.rect.top || a.rect.left - b.rect.left;
    });
    for (var i = 1; i < r.length; i++) {
      // Any two blocks sharing rows means a side-by-side or layered design.
      for (var j = 0; j < i; j++) if (r[i].rect.top < r[j].rect.bottom - 2) return;
    }
    var prevBottom = null;
    r.forEach(function (it, idx) {
      var b = it.el;
      var rect = it.rect;
      var content = b.querySelector('.sqs-block');
      b.style.order = idx;
      b.style.width = rect.width + 'px';
      b.style.marginLeft = rect.left - box.left + 'px';
      var gap = prevBottom === null ? rect.top - box.top : rect.top - prevBottom;
      b.style.marginTop = Math.max(12, Math.min(gap, prevBottom === null ? 24 : 32)) + 'px';
      if (!content || !content.matches(FLOW)) {
        var h = rect.height;
        // A photo shown whole ("fit") inside a taller box left empty bands
        // above and below it. Size the box to the photo instead.
        var img = b.querySelector('img[data-image-dimensions]');
        if (img && getComputedStyle(img).objectFit === 'contain') {
          var d = img.getAttribute('data-image-dimensions').split('x');
          var ratio = Number(d[1]) / Number(d[0]);
          if (ratio > 0) h = Math.min(h, rect.width * ratio);
        }
        b.style.height = h + 'px';
      }
      prevBottom = rect.bottom;
    });
    fe.classList.add('ffc-stacked');
  }
  function fit() {
    var fes = document.querySelectorAll('.fluid-engine');
    Array.prototype.forEach.call(fes, function (fe) {
      if (fe.classList.contains('ffc-stacked')) undo(fe);
    });
    if (!mq.matches) return;
    Array.prototype.forEach.call(fes, stack);
    window.dispatchEvent(new Event('ffc:relayout'));
  }
  var t;
  var lastW = window.innerWidth;
  // Arrange the page as soon as it is read, so nobody watches it jump once the
  // last picture is in, then again when fonts and pictures have settled.
  fit(); // This script is the last thing on the page, so everything is there.
  if (document.readyState !== 'complete') window.addEventListener('load', fit);
  window.addEventListener('resize', function () {
    // Phones fire resize when the address bar hides; only redo on width change.
    if (window.innerWidth === lastW) return;
    lastW = window.innerWidth;
    clearTimeout(t);
    t = setTimeout(fit, 150);
  });
})();
