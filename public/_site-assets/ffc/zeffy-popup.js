// Sponsor buttons open their Zeffy form over the page. Zeffy's own pop-up script
// loads a hidden form for every button as the page opens; with this many buttons
// that is too much, so this loads one form, when someone asks for it.
// Without this script, or with Ctrl, Cmd or Shift held, each button is still an
// ordinary link to the form page.
;(function () {
  if (typeof HTMLDialogElement === 'undefined') return

  // /en-US/<kind>/<name>?amount=500 -> /embed/<kind>/<name>?amount=500&modal=true
  function embedUrl(href) {
    var url = new URL(href)
    if (url.hostname !== 'www.zeffy.com') return null
    var path = url.pathname.replace(/^\/en-US\//, '/')
    if (!/^\/(donation-form|ticketing)\/[^/]+$/.test(path)) return null
    url.pathname = '/embed' + path
    url.searchParams.set('modal', 'true')
    return url.href
  }

  function element(tag, className, text) {
    var el = document.createElement(tag)
    el.className = className
    if (text) el.textContent = text
    return el
  }

  function open(link, src) {
    var dialog = element('dialog', 'ffc-zeffy')
    var head = element('div', 'ffc-zeffy-head')
    var title = element('h2', 'ffc-zeffy-title', link.getAttribute('data-zeffy-popup'))
    title.id = 'ffc-zeffy-title'
    dialog.setAttribute('aria-labelledby', title.id)
    var close = element('button', 'ffc-zeffy-close', 'Close')
    close.type = 'button'
    var note = element('p', 'ffc-zeffy-note', link.getAttribute('data-zeffy-note') + ' ')
    var tab = element('a', '', 'Open the form in a new tab')
    tab.href = link.href
    tab.target = '_blank'
    tab.rel = 'noopener'
    note.appendChild(tab)
    head.append(title, close, note)

    var frame = element('iframe', 'ffc-zeffy-frame')
    frame.title = 'Zeffy form: ' + title.textContent
    frame.setAttribute('allow', 'payment')
    frame.addEventListener('load', function () {
      frame.contentWindow.postMessage({ id: 'zeffy-iframe', open: true }, 'https://www.zeffy.com')
    })
    frame.src = src
    var body = element('div', 'ffc-zeffy-body')
    body.append(element('p', '', 'Loading the form…'), frame)
    dialog.append(head, body)

    // The form's own close button sends this message.
    function onMessage(e) {
      if (e.origin !== 'https://www.zeffy.com' || e.source !== frame.contentWindow) return
      if (e.data && e.data.id === 'zeffy-iframe' && e.data.close) dialog.close()
    }
    window.addEventListener('message', onMessage)
    close.addEventListener('click', function () {
      dialog.close()
    })
    dialog.addEventListener('close', function () {
      window.removeEventListener('message', onMessage)
      document.documentElement.classList.remove('ffc-zeffy-open')
      dialog.remove()
      link.focus()
    })

    document.body.appendChild(dialog)
    document.documentElement.classList.add('ffc-zeffy-open')
    dialog.showModal()
  }

  document.addEventListener('click', function (e) {
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    var link = e.target.closest && e.target.closest('a[data-zeffy-popup]')
    var src = link && embedUrl(link.href)
    if (!src) return
    e.preventDefault()
    open(link, src)
  })
})()
