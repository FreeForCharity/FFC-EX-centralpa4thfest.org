// Added by FFC: keyboard support for the desktop dropdown menus, which
// Squarespace's own scripts provided. The captured CSS opens a dropdown on
// hover or when its button has aria-expanded="true".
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
})();

// Added by FFC: keep the footer copyright years current.
(function () {
  var y = String(new Date().getFullYear());
  document.querySelectorAll('[data-ffc-year]').forEach(function (el) {
    el.textContent = y;
  });
})();
