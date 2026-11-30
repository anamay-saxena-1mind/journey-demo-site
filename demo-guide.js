// Demo guide: a narration sidebar for recording the Journey Playbooks demo. It reads only what this page can see
// (URL, scroll, time on page, consent cookie) and mirrors the demo's playbook rules to explain what the widget does.
// It never talks to the widget or the 1mind servers.
(function () {
  var script = document.currentScript
  var ROOT = new URL('./', script.src)
  var VISIT_KEY = 'demo_guide_visit'
  var OPEN_KEY = 'demo_guide_open'
  var IDLE_MS = 30 * 60 * 1000

  var PAGES = {
    '': { type: 'home', label: 'Home' },
    pricing: { type: 'pricing', label: 'Pricing' },
    security: { type: 'other', label: 'Security' },
    customers: { type: 'case-study', label: 'Customers' },
  }

  // Same order as the playbook list in the console: the first match wins.
  var PLAYBOOKS = [
    {
      name: 'Coupon on pricing',
      rule: 'Page is pricing and the visitor scrolled at least 75%',
      title: '20% off your first year of Growth',
      teaser: 'Use code BRINDLE20 at checkout. Want me to check Growth is the right plan first?',
      matches: function (s) { return s.type === 'pricing' && s.scroll >= 75 },
    },
    {
      name: 'Zoom team',
      rule: 'Arrived from the Zoom outreach link (utm_campaign=zoom-abm)',
      title: 'Hello, Zoom team',
      teaser: 'We built this for the Zoom team: see how Concierge would answer your buyers around the clock.',
      matches: function (s) { return s.campaign === 'zoom-abm' },
    },
    {
      name: 'Webinar attendee',
      rule: 'Arrived from the webinar email (utm_campaign=after-hours-webinar)',
      title: 'Thanks for joining the webinar',
      teaser: 'Want the after-hours pipeline audit from the webinar? I can set it up in two minutes.',
      matches: function (s) { return s.campaign === 'after-hours-webinar' },
    },
    {
      name: 'Returning pricing buyer',
      rule: 'Page is home and the visitor already viewed pricing',
      title: 'Picking up where you left off',
      teaser: 'Still comparing plans? I can size the right one and answer your security review questions.',
      matches: function (s) { return s.type === 'home' && s.visitedPricing },
    },
    {
      name: 'Case-study reader',
      rule: 'Page is a customer story',
      title: 'Want results like these?',
      teaser: "Tell me your industry and I'll show you the closest customer story and what they measured.",
      matches: function (s) { return s.type === 'case-study' },
    },
  ]

  function pageKey() {
    var path = location.pathname
    var root = ROOT.pathname
    var rest = path.indexOf(root) === 0 ? path.slice(root.length) : path
    return rest.replace(/index\.html$/, '').replace(/^\/+|\/+$/g, '')
  }

  function hasConsent() {
    return document.cookie.split(';').some(function (c) { return c.trim().indexOf('consent_granted=') === 0 })
  }

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null') } catch (e) { return null }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)) } catch (e) { /* Private windows can refuse storage. */ }
  }

  var key = pageKey()
  var page = PAGES[key] || { type: 'other', label: key || 'Home' }
  var campaign = new URLSearchParams(location.search).get('utm_campaign') || ''
  var scroll = 0
  var seconds = 0
  var visit = null
  var lastMatch = null
  var timeNode = null

  function loadVisit() {
    var stored = read(VISIT_KEY)
    if (!stored || Date.now() - stored.lastActivityAt > IDLE_MS) stored = { trail: [], views: {}, lastActivityAt: Date.now() }
    stored.trail.push(key)
    if (stored.trail.length > 8) stored.trail = stored.trail.slice(-8)
    stored.views[key] = (stored.views[key] || 0) + 1
    stored.lastActivityAt = Date.now()
    write(VISIT_KEY, stored)
    return stored
  }

  function touch() {
    if (!visit) return
    visit.lastActivityAt = Date.now()
    write(VISIT_KEY, visit)
  }

  function signals() {
    var views = (visit && visit.views) || {}
    return {
      type: page.type,
      scroll: scroll,
      campaign: campaign,
      // A page counts as visited once it was viewed before this page view.
      visitedPricing: key === 'pricing' ? (views.pricing || 0) > 1 : (views.pricing || 0) > 0,
    }
  }

  function step(s, match) {
    if (!hasConsent()) return ['Accept the cookie banner first. Nothing about the visit is remembered until the visitor agrees.']
    if (match && match.name === 'Zoom team')
      return ['This visitor clicked a link from our outreach to Zoom. The widget greets the Zoom team by name and the conversation is tailored to a global sales team.', 'Try: click "How would this work on our site?"']
    if (match && match.name === 'Webinar attendee')
      return ['This visitor came from the webinar follow-up email. The widget leads with the audit offered on the webinar.', 'Try: click "What\'s in the pipeline audit?"']
    if (page.type === 'home' && s.visitedPricing)
      return ['They left and came back. The widget remembers they looked at pricing and security, and picks up from there.', 'Try: open the widget and ask "We expect about 6,000 conversations a month and our IT team needs SSO."']
    if (page.type === 'home')
      return ['First visit. Even before any history, the widget\'s copy is written for the page the visitor is on.', 'Next: open Security, then Pricing.']
    if (page.type === 'pricing' && s.scroll < 75)
      return ['The visitor is comparing plans. Scroll down to the offer at the bottom of the page and watch the widget.']
    if (page.type === 'pricing')
      return ['They reached the offer, so the widget switched to the coupon in real time, without a reload.', 'Next: leave the site, then come back to Home.']
    if (page.type === 'case-study')
      return ['Reading customer stories. The widget offers the story closest to the visitor\'s business.', 'Try: open the widget and say "We sell billing software to medical clinics."']
    return ['The widget\'s copy is written from this page. Next: Pricing.']
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag)
    Object.keys(attrs || {}).forEach(function (name) {
      if (name === 'text') node.textContent = attrs[name]
      else node.setAttribute(name, attrs[name])
    })
    ;(children || []).forEach(function (child) { if (child) node.appendChild(child) })
    return node
  }

  var guide = el('aside', { id: 'demo-guide', class: 'ph-no-autocapture', 'data-ph-no-autocapture': '', 'aria-label': 'Demo guide' })
  var body = el('div', { class: 'dg-body' })
  guide.appendChild(el('div', { class: 'dg-head' }, [
    el('p', { class: 'dg-kicker', text: '1mind demo' }),
    el('p', { class: 'dg-title', text: 'Journey Playbooks, behind the scenes' }),
  ]))
  guide.appendChild(body)
  var toggle = el('button', { id: 'demo-guide-toggle', type: 'button', class: 'ph-no-autocapture', 'data-ph-no-autocapture': '' })

  function setOpen(open) {
    document.body.classList.toggle('dg-open', open)
    if (open) guide.removeAttribute('data-closed')
    else guide.setAttribute('data-closed', '')
    toggle.textContent = open ? 'Hide guide (G)' : 'Show guide (G)'
    write(OPEN_KEY, open)
  }

  function trail() {
    var box = el('dd', { class: 'dg-trail' })
    var items = visit ? visit.trail : []
    if (!items.length) box.appendChild(el('span', { text: 'None yet' }))
    items.forEach(function (k, i) {
      var chip = el('span', { class: 'dg-chip', text: (PAGES[k] || { label: k }).label })
      if (i === items.length - 1) chip.setAttribute('data-current', '')
      box.appendChild(chip)
    })
    return box
  }

  function render() {
    var s = signals()
    var consent = hasConsent()
    var match = consent ? PLAYBOOKS.filter(function (p) { return p.matches(s) })[0] || null : null
    var changed = (match && match.name) !== (lastMatch && lastMatch.name)
    lastMatch = match
    body.textContent = ''

    var now = el('section', {}, [el('h3', { text: 'What to show' })])
    var box = el('div', { class: 'dg-step' })
    step(s, match).forEach(function (line) { box.appendChild(el('p', { text: line })) })
    now.appendChild(box)
    body.appendChild(now)

    timeNode = el('dd', { text: seconds + ' s' })
    var list = el('dl', { class: 'dg-signals' }, [
      el('dt', { text: 'Cookie consent' }), el('dd', { text: consent ? 'Given' : 'Not yet' }),
      el('dt', { text: 'Pages this visit' }), consent ? trail() : el('dd', { text: 'Not tracked' }),
      el('dt', { text: 'This page' }), el('dd', { text: page.label + ' (' + page.type + ')' }),
      el('dt', { text: 'Scrolled' }), el('dd', { text: scroll + '%' }),
      el('dt', { text: 'Time on page' }), timeNode,
      el('dt', { text: 'Campaign link' }), el('dd', { text: campaign || 'None' }),
    ])
    body.appendChild(el('section', {}, [el('h3', { text: 'What the widget knows' }), list]))

    var card = el('div', { class: 'dg-match' + (changed ? ' dg-fade' : '') })
    if (match) {
      card.setAttribute('data-active', '')
      card.appendChild(el('p', { class: 'dg-name', text: match.name }))
      card.appendChild(el('p', { class: 'dg-rule', text: 'Because: ' + match.rule }))
      var copy = el('p', { class: 'dg-copy' })
      copy.appendChild(el('b', { text: match.title }))
      copy.appendChild(document.createTextNode(' · ' + match.teaser))
      card.appendChild(copy)
    } else {
      card.appendChild(el('p', { class: 'dg-name', text: consent ? 'No playbook yet' : 'Waiting for consent' }))
      card.appendChild(el('p', { class: 'dg-rule', text: 'The widget shows copy written for this page.' }))
    }
    body.appendChild(el('section', {}, [
      el('h3', { text: 'Playbook in play' }),
      card,
      el('p', { class: 'dg-note', text: 'Takes effect after the first scroll, and stops changing once the visitor clicks into the widget.' }),
    ]))

    var zoom = new URL('./?utm_source=outbound&utm_medium=email&utm_campaign=zoom-abm', ROOT).href
    var webinar = new URL('./?utm_source=newsletter&utm_medium=email&utm_campaign=after-hours-webinar', ROOT).href
    var links = el('div', { class: 'dg-links' }, [
      el('a', { href: zoom }, [document.createTextNode('Zoom outreach link'), el('small', { text: 'utm_campaign=zoom-abm' })]),
      el('a', { href: webinar }, [document.createTextNode('Webinar email link'), el('small', { text: 'utm_campaign=after-hours-webinar' })]),
    ])
    var reset = el('button', { type: 'button' }, [document.createTextNode('Start a new visitor'), el('small', { text: 'Clears cookies and history on this site, then opens Home' })])
    reset.addEventListener('click', startOver)
    links.appendChild(reset)
    body.appendChild(el('section', {}, [el('h3', { text: 'Demo controls' }), links]))
  }

  function startOver() {
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim()
      if (!name) return
      ;['/', ROOT.pathname].forEach(function (path) {
        document.cookie = name + '=; path=' + path + '; max-age=0'
      })
    })
    try { localStorage.clear() } catch (e) { /* ignore */ }
    try { sessionStorage.clear() } catch (e) { /* ignore */ }
    location.href = ROOT.href
  }

  function measureScroll() {
    var max = document.documentElement.scrollHeight - innerHeight
    var next = max > 0 ? Math.max(0, Math.min(100, Math.floor((scrollY / max) * 4) * 25)) : 0
    if (next > scroll) {
      scroll = next
      touch()
      render()
    }
  }

  function start() {
    document.body.appendChild(guide)
    document.body.appendChild(toggle)
    var stored = read(OPEN_KEY)
    setOpen(stored === null ? innerWidth > 900 : stored)
    toggle.addEventListener('click', function () { setOpen(guide.hasAttribute('data-closed')) })
    document.addEventListener('keydown', function (event) {
      var target = event.target
      if (event.key !== 'g' && event.key !== 'G') return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
      setOpen(guide.hasAttribute('data-closed'))
    })
    if (hasConsent()) visit = loadVisit()
    window.addEventListener('onemind-consent-granted', function () {
      if (!visit) visit = loadVisit()
      render()
    })
    window.addEventListener('scroll', measureScroll, { passive: true })
    setInterval(function () {
      if (document.visibilityState === 'hidden') return
      seconds += 1
      // Only the clock changes here; a full re-render every second would swallow clicks on the controls.
      if (timeNode) timeNode.textContent = seconds + ' s'
    }, 1000)
    measureScroll()
    render()
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
  else start()
})()
