/*
 * Click-to-play YouTube video.
 *
 * The page shows a poster image stored in this repo, so nothing loads from
 * YouTube until a visitor presses play. Pressing play swaps in the
 * privacy-enhanced (youtube-nocookie.com) player.
 */
(function () {
  function play(btn) {
    var id = btn.getAttribute('data-youtube-id');
    if (!/^[\w-]{11}$/.test(id || '')) return;
    var frame = document.createElement('iframe');
    frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
    frame.title = btn.getAttribute('data-title') || 'YouTube video player';
    frame.width = btn.getAttribute('data-width') || '660';
    frame.height = btn.getAttribute('data-height') || '415';
    frame.setAttribute(
      'allow',
      'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
    );
    frame.setAttribute('allowfullscreen', '');
    frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    frame.className = 'ffc-video-frame';
    btn.replaceWith(frame);
    frame.focus();
  }
  function setup() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-youtube-id]'), function (btn) {
      btn.addEventListener('click', function () {
        play(btn);
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
