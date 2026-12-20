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
  }
  document.addEventListener('click', function (e) {
    var burger = e.target.closest('.header-burger-btn');
    if (burger) {
      e.preventDefault();
      var open = !body.classList.contains('header--menu-open');
      body.classList.toggle('header--menu-open', open);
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
      show(link.getAttribute('data-folder-id'));
      return;
    }
    var back = e.target.closest('[data-action="back"]');
    if (back) {
      e.preventDefault();
      show('root');
    }
  });
})();

// Added by FFC: the Squarespace forms (newsletter, volunteer sign-up, sponsor
// interest) posted to Squarespace's servers, which a static copy does not have,
// so submitting one returned "405 Not Allowed". Until the forms move to a real
// service (issue #21), a submit is stopped here and the visitor gets an email
// link that carries what they typed. The newsletter form sends visitors to
// the Zeffy email sign-up form instead.
(function () {
  var EMAIL = 'centralpa4thfest@gmail.com';
  var SIGNUP_URL = 'https://www.zeffy.com/en-US/newsletter-form/get-central-pa-4th-fest-news-by-email';
  function labelFor(el) {
    var item = el.closest('.form-item');
    var t = item && item.querySelector('label.title, legend, .title');
    var text = t ? t.textContent : el.getAttribute('placeholder') || el.name || '';
    return text.replace(/\s+/g, ' ').replace(/\(required\)/i, '').trim();
  }
  function answers(form) {
    var lines = [];
    form.querySelectorAll('input, select, textarea').forEach(function (el) {
      if (el.type === 'hidden' || el.type === 'submit' || el.type === 'button') return;
      if ((el.type === 'checkbox' || el.type === 'radio') && !el.checked) return;
      var v = (el.value || '').trim();
      if (v) lines.push(labelFor(el) + ': ' + v);
    });
    return lines;
  }
  function note(form, html) {
    var box = form.parentNode.querySelector('.ffc-form-note');
    if (!box) {
      box = document.createElement('div');
      box.className = 'ffc-form-note';
      box.setAttribute('role', 'status');
      box.style.cssText = 'margin-top:12px;font-size:1rem;line-height:1.5';
      form.parentNode.insertBefore(box, form.nextSibling);
    }
    box.innerHTML = html;
  }
  document.addEventListener(
    'submit',
    function (e) {
      var form = e.target;
      if (!form || form.tagName !== 'FORM') return;
      e.preventDefault();
      var newsletter = form.classList.contains('newsletter-form');
      var email = form.querySelector('input[type="email"]');
      if (email && !email.value.trim()) {
        note(form, 'Please enter your email address.');
        email.focus();
        return;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
        note(form, 'Please enter a valid email address.');
        email.focus();
        return;
      }
      // Newsletter sign-ups now go to the 4th Fest Zeffy sign-up form (issue #62).
      if (newsletter) {
        document.dispatchEvent(new CustomEvent('ffc:form-send', { detail: { form: 'newsletter' } }));
        window.open(SIGNUP_URL, '_blank', 'noopener');
        note(
          form,
          'Our email sign-up form opens in a new tab. If it did not, <a href="' +
            SIGNUP_URL +
            '" target="_blank" rel="noopener" style="text-decoration:underline">open the sign-up form here</a>.'
        );
        return;
      }
      // Tell the analytics loader (it only passes this on after consent).
      // The form's type goes along, never the answers.
      var path = location.pathname;
      var kind = newsletter
        ? 'newsletter'
        : /\/sponsorship(\/|$)/.test(path)
          ? 'sponsor'
          : /\/volunteer-sign-up(\/|$)/.test(path)
            ? 'volunteer'
            : 'other';
      document.dispatchEvent(new CustomEvent('ffc:form-send', { detail: { form: kind } }));
      var page = document.title.split(' — ')[0];
      var subject = newsletter ? '4th Fest email updates' : page + ' form';
      var body = newsletter
        ? 'Please add me to the 4th Fest email list: ' + email.value.trim()
        : answers(form).join('\n');
      var href =
        'mailto:' + EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      note(
        form,
        (newsletter ? 'Online sign-up is coming soon.' : 'Online forms are coming soon.') +
          ' For now, please <a href="' +
          href +
          '" style="text-decoration:underline">email us</a> at ' +
          EMAIL +
          (newsletter ? '.' : ' (your answers are filled in for you).')
      );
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
        // not part of the wave; keep it as it is.
        var cut = orig.indexOf('M-1,');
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
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fit);
  else fit();
  window.addEventListener('load', fit);
  window.addEventListener('resize', soon);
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
    var h = list.clientHeight || reel.clientHeight;
    var w = list.clientWidth || reel.clientWidth;
    if (!h || !w) return;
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
