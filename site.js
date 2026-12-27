/* Round 44/45: shared interactions for the portfolio.
   - Floating "Back to top" pill: appears after scrolling.
   - Reveal on scroll: sections, cards and images fade + blur-in as they
     enter the viewport. Elements already on screen are never hidden.
   - Respects prefers-reduced-motion (no hiding, no animation). */
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Scribble draw-in: strokes animate in once the page settles.
     Under reduced motion the CSS shows them statically. */
  var makeReady = function () { document.body.classList.add('ready'); };
  requestAnimationFrame(function () { requestAnimationFrame(makeReady); });
  window.addEventListener('load', makeReady);

  /* Back to top pill */
  var pill = document.querySelector('.toTop');
  if (pill) {
    var onScroll = function () {
      if (window.scrollY > 700) { pill.classList.add('show'); }
      else { pill.classList.remove('show'); }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* "Back to top" links (the pill and the footer link): their target
     #top is the fixed header, which the browser treats as already in
     view, so a plain anchor jump never scrolls. Scroll explicitly. */
  Array.prototype.forEach.call(document.querySelectorAll('a[href="#top"]'), function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    });
  });

  /* Header dropdown tabs: the button toggles its menu (touch and
     keyboard); on fine pointers CSS :hover / :focus-within also opens
     it. Only one menu open at a time; outside click or Escape closes. */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[data-tab]'));
  if (tabs.length) {
    var closeTabs = function (except) {
      tabs.forEach(function (t) {
        if (t === except) { return; }
        t.classList.remove('open');
        var b = t.querySelector('.tabbtn');
        if (b) { b.setAttribute('aria-expanded', 'false'); }
      });
    };
    tabs.forEach(function (t) {
      var btn = t.querySelector('.tabbtn');
      if (!btn) { return; }
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = t.classList.toggle('open');
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        closeTabs(t);
      });
      t.addEventListener('click', function (e) { e.stopPropagation(); });
    });
    document.addEventListener('click', function () { closeTabs(null); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var openBtn = document.querySelector('[data-tab].open .tabbtn');
        closeTabs(null);
        if (openBtn) { openBtn.focus(); }
      }
    });
    /* A resize across breakpoints repositions the panels (fixed
       full-width on phones); close rather than leave one stranded. */
    var tabRzT;
    window.addEventListener('resize', function () {
      clearTimeout(tabRzT);
      tabRzT = setTimeout(function () { closeTabs(null); }, 150);
    });
  }

  /* Design 2 process chain: tag the step that ends each wrapped row
     so CSS swaps its right-pointing arrow for a down-turn arrow.
     The final step is never tagged (it has no next sibling). */
  var flow = document.querySelector('.processflow');
  if (flow) {
    var steps = Array.prototype.slice.call(flow.querySelectorAll('.pstep'));
    var tagRows = function () {
      steps.forEach(function (s, i) {
        var next = steps[i + 1];
        var isRowEnd = !!next && next.offsetTop > s.offsetTop + 2;
        s.classList.toggle('rowend', isRowEnd);
      });
    };
    tagRows();
    window.addEventListener('load', tagRows);
    if (document.fonts && document.fonts.ready) { document.fonts.ready.then(tagRows); }
    var flowT;
    window.addEventListener('resize', function () {
      clearTimeout(flowT);
      flowT = setTimeout(tagRows, 150);
    });
  }

  if (reduce || !('IntersectionObserver' in window)) { return; }

  var sel = '.card, .addcard, .case-hero, .datapanel, .snapshot, .methodrow,' +
            ' .gallery figure, .indexbox, .sec-head, .secintro, .about-card, .sowhat,' +
            ' .csec, .methods-grid > div, .nextrow, .processflow,' +
            ' .hero .eyebrow, .hero .display, .hero .lede, .cta h2,' +
            ' .pull, .vizfig, .statrow, .fwcards, .storyphoto, .sticker, .proj';
  var els = Array.prototype.slice.call(document.querySelectorAll(sel));
  if (!els.length) { return; }

  var reveal = function (t) {
    t.classList.add('in');
    setTimeout(function () {
      t.classList.remove('rv');
      t.classList.remove('in');
      t.style.transitionDelay = '';
    }, 1500);
    io.unobserve(t);
    var i = pending.indexOf(t);
    if (i >= 0) { pending.splice(i, 1); }
  };

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { reveal(e.target); }
    });
  }, { threshold: 0, rootMargin: '0px 0px -6% 0px' });

  /* Insurance: lazy images can shift the layout after the observer's
     last check. Sweep on load and on resize so anything sitting in
     the viewport is revealed even if the observer missed the shift. */
  var pending = [];
  var sweep = function () {
    pending.slice().forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) { reveal(el); }
    });
  };
  window.addEventListener('load', sweep);
  var rzT;
  window.addEventListener('resize', function () {
    clearTimeout(rzT);
    rzT = setTimeout(sweep, 200);
  });

  var fold = window.innerHeight * 0.94;
  var perParent = new Map();
  els.forEach(function (el) {
    if (el.getBoundingClientRect().top > fold) {
      el.classList.add('rv');
      var idx = perParent.get(el.parentElement) || 0;
      perParent.set(el.parentElement, idx + 1);
      el.style.transitionDelay = Math.min(idx, 4) * 80 + 'ms';
      pending.push(el);
      io.observe(el);
    }
  });
})();

/* Round 50: Product Design project page carousels. One slide at a
   time on a framed stage; the caption above the stage and the mono
   counter follow the active slide. Arrow buttons, left/right keys
   while the carousel has focus, and horizontal swipe all drive it.
   It stops at both ends (no wrap): the previous button is disabled
   on the first slide and the next button on the last, which suits
   the book and the process arcs. Narrative carousels also fill a
   slim progress bar. No auto-advance. */
(function () {
  var cars = document.querySelectorAll('[data-carousel]');
  if (!cars.length) { return; }
  Array.prototype.forEach.call(cars, function (car) {
    var slides = Array.prototype.slice.call(car.querySelectorAll('.car-slide'));
    if (!slides.length) { return; }
    var cap = car.querySelector('.car-cap');
    var count = car.querySelector('.car-count');
    var prev = car.querySelector('.car-prev');
    var next = car.querySelector('.car-next');
    var bar = car.querySelector('.car-bar');
    var stage = car.querySelector('.car-stage');
    var book = car.classList.contains('carousel-book');
    var i = 0;
    var show = function (n) {
      i = Math.max(0, Math.min(n, slides.length - 1));
      slides.forEach(function (s, k) {
        s.classList.toggle('is-active', k === i);
      });
      var img = slides[i].querySelector('img');
      if (cap && img) { cap.textContent = img.getAttribute('alt') || ''; }
      if (count) {
        count.textContent = book
          ? 'Page ' + (i + 1) + ' of ' + slides.length
          : (i + 1) + ' / ' + slides.length;
      }
      if (prev) { prev.disabled = i === 0; }
      if (next) { next.disabled = i === slides.length - 1; }
      if (bar) { bar.style.width = ((i + 1) / slides.length * 100) + '%'; }
    };
    if (prev) { prev.addEventListener('click', function () { show(i - 1); }); }
    if (next) { next.addEventListener('click', function () { show(i + 1); }); }
    car.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(i - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); show(i + 1); }
    });
    if (stage) {
      var x0 = null;
      stage.addEventListener('pointerdown', function (e) { x0 = e.clientX; });
      stage.addEventListener('pointerup', function (e) {
        if (x0 === null) { return; }
        var dx = e.clientX - x0;
        x0 = null;
        if (Math.abs(dx) > 40) { show(dx < 0 ? i + 1 : i - 1); }
      });
      stage.addEventListener('pointercancel', function () { x0 = null; });
    }
    show(0);
  });
})();

/* Round 54: the sticky outcome strip (.ostrip) repeats the Outcome
   block (.pull) that closes each case study. Fade the strip out as
   the real Outcome block reaches the strip's line, and back in if
   the reader scrolls back up, so the two never overlap or read as
   a duplicate. The release line is computed from the strip's own
   height (offsetHeight, so the fade transform cannot feed back
   into the check) with a viewport-relative floor. On small screens
   the strip is
   static and far above the Outcome block by the time it arrives,
   so hiding it then is never visible. */
(function () {
  var strip = document.querySelector('.ostrip');
  var pull = document.querySelector('.pull');
  if (!strip || !pull) { return; }
  var check = function () {
    /* Release line: just below the stuck strip, but never less than
       60% of the viewport height. The Outcome block sits near the
       foot of the page, so on taller screens it cannot scroll all
       the way up to the strip; the strip releases as the block
       arrives in the upper viewport instead. */
    var line = Math.max(92 + strip.offsetHeight + 12,
                        Math.round(window.innerHeight * 0.6));
    var hit = pull.getBoundingClientRect().top <= line;
    strip.classList.toggle('oend', hit);
  };
  window.addEventListener('scroll', check, { passive: true });
  /* Every image that finishes loading can move the Outcome block;
     re-check on each load (capture phase catches image loads). */
  document.addEventListener('load', check, true);
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(check); }
  window.addEventListener('resize', check);
  window.addEventListener('load', function () {
    check();
    setTimeout(check, 1000);
  });
  /* Layout can still shift after the last scroll event (images and
     fonts settling), which fires no scroll event. An observer on
     the Outcome block re-runs the check whenever the block moves
     through the release region for any reason. */
  if ('IntersectionObserver' in window) {
    var line0 = Math.max(92 + strip.offsetHeight + 12,
                         Math.round(window.innerHeight * 0.6));
    var oio = new IntersectionObserver(function () { check(); }, {
      rootMargin: '0px 0px -' + Math.max(0, window.innerHeight - line0) + 'px 0px',
      threshold: [0, 0.25, 0.5, 0.75, 1]
    });
    oio.observe(pull);
  }
  check();
})();
