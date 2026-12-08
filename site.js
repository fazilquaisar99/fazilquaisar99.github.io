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
      if (e.key === 'Escape') { closeTabs(null); }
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
            ' .gallery figure, .indexbox, .sec-head, .secintro, .about-card,' +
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
