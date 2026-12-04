/* ============================================
   TORONTO YACHT CLUB: Main JS
   ============================================ */

// Mobile nav toggle
document.addEventListener('DOMContentLoaded', function () {
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('main-nav');

  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      const isOpen = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', isOpen);
      toggle.innerHTML = isOpen ? '&times;' : '&#9776;';
    });

    // Close nav when a link is clicked (mobile)
    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.innerHTML = '&#9776;';
      });
    });
  }
});

// Footer water texture: add it after the page has loaded so it never slows the first screen.
window.addEventListener('load', function () {
  var f = document.querySelector('.site-footer');
  if (f) f.classList.add('has-water');
});

// Photo galleries: the enlarged view gets round arrow buttons, a photo counter ("3 / 12"),
// swipe on touch screens and the arrow keys. Two kinds of gallery use it:
// service and Our Work pages (.gallery-item photos + #lightbox) and listing pages
// ([data-gallery-thumb] thumbnails, [data-gallery-main] photo, [data-lightbox] view).
document.addEventListener('DOMContentLoaded', function () {
  var box = document.querySelector('[data-lightbox]') || document.getElementById('lightbox');
  if (!box) return;
  var big = box.querySelector('img');
  var main = document.querySelector('[data-gallery-main]');
  var thumbs = Array.prototype.slice.call(document.querySelectorAll('[data-gallery-thumb]'));
  var items = thumbs.length ? thumbs : Array.prototype.slice.call(document.querySelectorAll('.gallery-item'));
  items = items.filter(function (el) { return el.querySelector('img'); });
  if (!big || !items.length) return;
  var n = items.length, idx = 0, opener = null;
  var chev = function (d) { return '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'; };

  function control(cls, label, html) {
    var b = box.querySelector('.' + cls);
    if (!b) { b = document.createElement('button'); b.className = cls; box.appendChild(b); }
    b.type = 'button';
    b.setAttribute('aria-label', label);
    if (html) b.innerHTML = html;
    return b;
  }
  var closeBtn = control('lightbox-close', 'Close');
  var prev = control('lightbox-prev', 'Previous photo', chev('M15 5l-7 7 7 7'));
  var next = control('lightbox-next', 'Next photo', chev('M9 5l7 7-7 7'));
  prev.classList.add('lightbox-nav'); next.classList.add('lightbox-nav');
  var count = box.querySelector('.lightbox-count');
  if (!count) { count = document.createElement('p'); count.className = 'lightbox-count'; count.setAttribute('aria-live', 'polite'); box.appendChild(count); }
  if (n < 2) { prev.hidden = true; next.hidden = true; count.hidden = true; }

  function photo(i) {
    var el = items[i], im = el.querySelector('img');
    if (thumbs.length) return { src: el.getAttribute('data-full'), alt: im.alt };
    return { src: im.closest('picture') ? (im.currentSrc || im.src) : im.src, alt: im.alt || 'Photo' };
  }
  function place() {
    // Keep the arrows just inside the photo's edges (never off screen).
    var r = big.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    if (!r.width) return;
    prev.style.left = Math.max(8, r.left + 10) + 'px';
    next.style.right = Math.max(8, vw - r.right + 10) + 'px';
  }
  function show(i) {
    idx = (i + n) % n;
    var p = photo(idx);
    big.src = p.src; big.alt = p.alt;
    count.textContent = (idx + 1) + ' / ' + n;
    if (thumbs.length) {
      if (main) { main.src = p.src; main.alt = p.alt; }
      thumbs.forEach(function (t, j) { t.classList.toggle('active', j === idx); });
    }
  }
  function open(i, from) {
    opener = from || null;
    show(i);
    box.classList.add('active');
    box.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    place();
    closeBtn.focus();
  }
  function close() {
    box.classList.remove('active');
    box.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (opener && opener.focus) opener.focus();
  }

  if (thumbs.length) {
    thumbs.forEach(function (t, i) { t.addEventListener('click', function () { show(i); }); });
    if (main) {
      main.tabIndex = 0;
      main.setAttribute('role', 'button');
      main.setAttribute('aria-label', 'Open photo gallery');
      main.addEventListener('click', function () { open(idx, main); });
      main.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(idx, main); } });
    }
  } else {
    items.forEach(function (el, i) { el.addEventListener('click', function () { open(i, el); }); });
  }

  big.addEventListener('load', place);
  window.addEventListener('resize', function () { if (box.classList.contains('active')) place(); });
  prev.addEventListener('click', function () { show(idx - 1); });
  next.addEventListener('click', function () { show(idx + 1); });
  closeBtn.addEventListener('click', close);
  box.addEventListener('click', function (e) { if (e.target === box) close(); });
  document.addEventListener('keydown', function (e) {
    if (!box.classList.contains('active')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft' && n > 1) { e.preventDefault(); show(idx - 1); }
    else if (e.key === 'ArrowRight' && n > 1) { e.preventDefault(); show(idx + 1); }
    else if (e.key === 'Tab') {
      var c = [closeBtn, prev, next].filter(function (b) { return !b.hidden; });
      var k = c.indexOf(document.activeElement);
      e.preventDefault();
      c[(k + (e.shiftKey ? -1 : 1) + c.length) % c.length].focus();
    }
  });

  // Swipe left or right to change photos.
  var sx = null, sy = 0;
  box.addEventListener('touchstart', function (e) {
    sx = e.touches.length === 1 ? e.touches[0].clientX : null;
    sy = e.touches.length === 1 ? e.touches[0].clientY : 0;
  }, { passive: true });
  box.addEventListener('touchend', function (e) {
    if (sx === null || n < 2) return;
    var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    sx = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) show(idx + (dx < 0 ? 1 : -1));
  }, { passive: true });
});

// MailerLite newsletter form: it is injected after load, so it is tagged here
// once it appears. Names it as a WebMCP tool for agents, and sets its "Get the
// Calendar" h4 to heading level 2 so heading levels never skip.
(function () {
  function tag(box) {
    var form = box.querySelector('form.ml-block-form');
    if (!form) return false;
    if (form.hasAttribute('toolname')) return true;
    // Chrome checks a form after each attribute change, so the form leaves the
    // page while both are set, then the same element goes back (MailerLite's
    // submit handling stays attached).
    var parent = form.parentNode, next = form.nextSibling;
    parent.removeChild(form);
    form.setAttribute('tooldescription', 'Sign up for the free Toronto Yacht Club boat maintenance calendar and monthly checklist emails.');
    form.setAttribute('toolname', 'get_maintenance_calendar');
    form.querySelectorAll('input:not([type="hidden"])').forEach(function (i) {
      if (i.type === 'email') i.setAttribute('toolparamdescription', 'Email address to send the calendar to.');
      else if (!i.hasAttribute('toolparamdescription')) {
        var d = i.getAttribute('aria-label') || i.getAttribute('placeholder');
        if (d) i.setAttribute('toolparamdescription', d);
      }
    });
    parent.insertBefore(form, next);
    box.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach(function (h) {
      h.setAttribute('role', 'heading');
      h.setAttribute('aria-level', '2');
    });
    return true;
  }
  document.querySelectorAll('.ml-embedded').forEach(function (box) {
    if (tag(box)) return;
    var mo = new MutationObserver(function () { if (tag(box)) mo.disconnect(); });
    mo.observe(box, { childList: true, subtree: true });
  });
})();
