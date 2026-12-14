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
