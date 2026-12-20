// Donate links carry both an href to the Zeffy form page and Zeffy's
// zeffy-form-link attribute. Zeffy's script (loaded in the head) opens the form
// in a pop-up on click but does not stop the link itself, so without this the
// form would also open in a new tab. Only stop the link once Zeffy's pop-up
// exists; if Zeffy's script is blocked, the link still opens the form page.
document.addEventListener(
  'click',
  function (e) {
    var link = e.target && e.target.closest && e.target.closest('a[zeffy-form-link]')
    if (!link) return
    if (document.querySelector('iframe[title="Form powered and secured by Zeffy"]')) {
      e.preventDefault()
    }
  },
  true
)
