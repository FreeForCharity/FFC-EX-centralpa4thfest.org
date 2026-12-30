// Added by FFC: keyboard support for the desktop dropdown menus, which
// Squarespace's own scripts provided. The captured CSS opens a dropdown on
// hover or when the arrow beside the word has aria-expanded="true". The word
// itself is a link to a page.
(function () {
  function closeAll(except) {
    document.querySelectorAll('.header-nav-folder-title[aria-expanded="true"]').forEach(function (b) {
      if (b !== except) b.setAttribute('aria-expanded', 'false');
    });
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.header-nav-folder-title');
    if (btn) {
      e.preventDefault();
      var open = btn.getAttribute('aria-expanded') !== 'true';
      closeAll(btn);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      return;
    }
    if (!e.target.closest('.header-nav-folder-content')) closeAll();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    // Escape belongs to an open window (Donate, a sponsor form) first.
    if (document.querySelector('dialog[open]')) return;
    var open = document.querySelector('.header-nav-folder-title[aria-expanded="true"]');
    if (open) {
      closeAll();
      open.focus();
    }
    if (document.body.classList.contains('header--menu-open')) {
      var burger = document.querySelector('.header-burger-btn');
      if (burger) burger.click();
    }
  });
  // A tablet turned sideways shows the normal menu. Close the phone menu then,
  // or the page stays locked with no button left to close it.
  window.addEventListener('resize', function () {
    if (!document.body.classList.contains('header--menu-open')) return;
    var burgers = Array.prototype.slice.call(document.querySelectorAll('.header-burger-btn'));
    var shown = burgers.some(function (b) {
      return b.getClientRects().length > 0;
    });
    if (burgers.length && !shown) burgers[0].click();
  });
})();

// Added by FFC: keep the footer copyright years current.
(function () {
  var y = String(new Date().getFullYear());
  document.querySelectorAll('[data-ffc-year]').forEach(function (el) {
    el.textContent = y;
  });
})();

// Added by FFC: mark the menu item for the page you are on, as Squarespace
// did (it underlines the item, or the folder that holds it).
(function () {
  function clean(p) {
    return p.replace(/index\.html$/, '').replace(/\/+$/, '') || '/';
  }
  var here = clean(location.pathname);
  var items = document.querySelectorAll('.header-nav-item');
  items.forEach(function (item) {
    var links = item.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      var raw = a.getAttribute('href') || '';
      if (!raw || raw.charAt(0) === '#' || a.origin !== location.origin) continue;
      if (clean(a.pathname) === here) {
        item.classList.add('header-nav-item--active');
        a.setAttribute('aria-current', 'page');
        return;
      }
    }
  });
})();
