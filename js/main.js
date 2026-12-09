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

// Photo galleries (December 5, 2026). Tapping a photo opens it large in a native
// <dialog>. It steps through the photos of the gallery that was tapped, with round
// arrows on the sides, a "2 of 5" counter, arrow keys and a photo-app swipe. No
// captions in the large view: the description stays in the alt text.
// Two kinds of gallery use it: service and Our Work pages (.gallery-grid with
// .gallery-item photos) and listing pages ([data-gallery-main] photo plus
// [data-gallery-thumb] thumbnails). The viewer is built here, so pages need no
// lightbox markup of their own.
document.addEventListener('DOMContentLoaded', function () {
  var gridItems = document.querySelectorAll('.gallery-grid .gallery-item');
  var main = document.querySelector('[data-gallery-main]');
  var thumbs = Array.prototype.slice.call(document.querySelectorAll('[data-gallery-thumb]'));
  if (!gridItems.length && !(main && thumbs.length)) return;

  var chev = function (d) { return '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="' + d + '"></path></svg>'; };
  var dialog = document.createElement('dialog');
  dialog.className = 'lightbox';
  dialog.setAttribute('aria-label', 'Photo');
  dialog.innerHTML =
    '<p class="lightbox-count" aria-live="polite"></p>' +
    '<button class="lightbox-close" type="button">Close</button>' +
    '<div class="lightbox-content">' +
      '<div class="lightbox-frame"><div class="lightbox-stage">' +
        '<img class="lightbox-image" alt="">' +
        '<img class="lightbox-side lightbox-side-prev" alt="" aria-hidden="true">' +
        '<img class="lightbox-side lightbox-side-next" alt="" aria-hidden="true">' +
      '</div></div>' +
      '<button class="lightbox-step lightbox-prev" type="button" aria-label="Previous photo">' + chev('m15 18-6-6 6-6') + '</button>' +
      '<button class="lightbox-step lightbox-next" type="button" aria-label="Next photo">' + chev('m9 18 6-6-6-6') + '</button>' +
    '</div>';
  document.body.appendChild(dialog);

  var big = dialog.querySelector('.lightbox-image');
  var content = dialog.querySelector('.lightbox-content');
  var stage = dialog.querySelector('.lightbox-stage');
  var prevImg = dialog.querySelector('.lightbox-side-prev');
  var nextImg = dialog.querySelector('.lightbox-side-next');
  var count = dialog.querySelector('.lightbox-count');
  var closeBtn = dialog.querySelector('.lightbox-close');
  var prevBtn = dialog.querySelector('.lightbox-prev');
  var nextBtn = dialog.querySelector('.lightbox-next');
  var GAP = 16;
  var group = [], idx = 0, opener = null, listing = false;

  // Largest file named in a srcset, so the large view gets the sharpest copy.
  function largest(srcset) {
    var best = null, bestW = 0;
    (srcset || '').split(',').forEach(function (part) {
      var bits = part.trim().split(/\s+/), w = parseInt(bits[1], 10) || 1;
      if (bits[0] && w >= bestW) { best = bits[0]; bestW = w; }
    });
    return best;
  }
  function photo(el) {
    var im = el.querySelector('img');
    if (el.hasAttribute('data-full')) return { src: el.getAttribute('data-full'), alt: main.alt };
    if (el.hasAttribute('data-large')) return { src: el.getAttribute('data-large'), alt: im.alt };
    var source = el.querySelector('picture source[type="image/webp"]') || el.querySelector('picture source');
    var src = (source && largest(source.getAttribute('srcset'))) || largest(im.getAttribute('srcset')) || im.getAttribute('src');
    return { src: src, alt: im.alt };
  }
  function setSide(img, el) {
    if (el) img.src = photo(el).src;
    else img.removeAttribute('src');
  }

  function show(i) {
    idx = i;
    var p = photo(group[idx]);
    big.src = p.src;
    big.alt = p.alt;
    setSide(prevImg, group[idx - 1]);
    setSide(nextImg, group[idx + 1]);
    var several = group.length > 1;
    count.textContent = several ? (idx + 1) + ' of ' + group.length : '';
    prevBtn.hidden = nextBtn.hidden = !several;
    prevBtn.disabled = idx === 0;
    nextBtn.disabled = idx === group.length - 1;
    if (listing) {
      main.src = p.src;
      thumbs.forEach(function (t, j) { t.classList.toggle('active', j === idx); });
    }
  }

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var sliding = false;
  function setX(x, ms) {
    stage.style.transition = ms ? 'transform ' + ms + 'ms cubic-bezier(.2,.8,.2,1)' : 'none';
    stage.style.transform = x ? 'translateX(' + x + 'px)' : '';
  }

  // Finish the slide: the neighbour moves fully into the frame, then becomes the
  // main photo once it has decoded, and the stage resets with no transition.
  function step(delta) {
    var i = idx + delta;
    if (i < 0 || i >= group.length || sliding) { if (!sliding) setX(0, reduced.matches ? 0 : 220); return; }
    if (reduced.matches) { show(i); return; }
    sliding = true;
    setX(-delta * (stage.clientWidth + GAP), 260);
    setTimeout(function () {
      big.src = photo(group[i]).src;
      var ready = big.decode ? big.decode().catch(function () {}) : Promise.resolve();
      ready.then(function () {
        setX(0, 0);
        show(i);
        sliding = false;
      });
    }, 260);
  }

  function open(list, i, from) {
    group = list;
    opener = from;
    sliding = false;
    setX(0, 0);
    show(i);
    dialog.showModal();
    closeBtn.focus();
  }

  if (gridItems.length) {
    Array.prototype.forEach.call(gridItems, function (el) {
      el.tabIndex = 0;
      el.setAttribute('role', 'button');
      el.setAttribute('aria-haspopup', 'dialog');
      function go() {
        var grid = el.closest('.gallery-grid');
        var list = Array.prototype.slice.call(grid.querySelectorAll('.gallery-item')).filter(function (g) { return g.querySelector('img'); });
        listing = false;
        open(list, list.indexOf(el), el);
      }
      el.addEventListener('click', go);
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
  }

  if (main && thumbs.length) {
    var current = 0;
    thumbs.forEach(function (t, i) {
      t.addEventListener('click', function () {
        current = i;
        main.src = t.getAttribute('data-full');
        thumbs.forEach(function (o, j) { o.classList.toggle('active', j === i); });
      });
    });
    main.tabIndex = 0;
    main.setAttribute('role', 'button');
    main.setAttribute('aria-haspopup', 'dialog');
    main.setAttribute('aria-label', 'Open photo gallery');
    function goMain() { listing = true; open(thumbs, current, main); }
    main.addEventListener('click', goMain);
    main.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goMain(); } });
    dialog.addEventListener('close', function () { if (listing) current = idx; });
  }

  prevBtn.addEventListener('click', function () { step(-1); });
  nextBtn.addEventListener('click', function () { step(1); });
  dialog.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  });

  // Swipe: the photo and its neighbour follow the finger. Let go past a fifth of
  // the width, or with a quick flick, and it carries on to the next photo;
  // otherwise it springs back. At the first and last photo it drags stiffly.
  var startX = null, startY = 0, startT = 0, dragging = false, dx = 0;
  content.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1 || sliding) { startX = null; return; }
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    startT = Date.now();
    dragging = false;
    dx = 0;
  }, { passive: true });
  content.addEventListener('touchmove', function (e) {
    if (startX === null) return;
    var mx = e.touches[0].clientX - startX, my = e.touches[0].clientY - startY;
    if (!dragging) {
      if (Math.abs(mx) < 6 && Math.abs(my) < 6) return;
      if (Math.abs(my) > Math.abs(mx)) { startX = null; return; }
      dragging = true;
    }
    var atEnd = (mx > 0 && idx === 0) || (mx < 0 && idx === group.length - 1);
    dx = atEnd ? mx / 3 : mx;
    setX(dx, 0);
  }, { passive: true });
  function endSwipe() {
    if (startX === null) return;
    startX = null;
    if (!dragging) return;
    var fast = Math.abs(dx) / Math.max(1, Date.now() - startT) > 0.4;
    if (Math.abs(dx) > stage.clientWidth / 5 || (fast && Math.abs(dx) > 20)) step(dx < 0 ? 1 : -1);
    else setX(0, 220);
  }
  content.addEventListener('touchend', endSwipe, { passive: true });
  content.addEventListener('touchcancel', endSwipe, { passive: true });

  closeBtn.addEventListener('click', function () { dialog.close(); });
  dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', function () {
    // No src while closed, so nothing large loads until a photo is tapped.
    big.removeAttribute('src');
    prevImg.removeAttribute('src');
    nextImg.removeAttribute('src');
    // The gallery scrolls to the last photo viewed; focus goes back to the one tapped.
    if (opener) {
      (listing ? main : group[idx]).scrollIntoView({ block: 'nearest', inline: 'nearest' });
      opener.focus({ preventScroll: true });
    }
  });
});

// Form success panel (December 8, 2026): when any form's .form-success panel gets
// .show, bring it to the middle of the screen. Hiding a long form otherwise leaves
// the customer looking at the footer on a phone.
document.addEventListener('DOMContentLoaded', function () {
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.form-success').forEach(function (panel) {
    new MutationObserver(function () {
      if (!panel.classList.contains('show')) return;
      panel.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
      panel.focus({ preventScroll: true });
    }).observe(panel, { attributes: true, attributeFilter: ['class'] });
  });
});
