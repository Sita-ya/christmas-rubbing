(function () {
  var deck = document.getElementById('deck');
  var slides = Array.prototype.slice.call(deck.querySelectorAll(':scope > section'));
  var bar = document.getElementById('bar');
  var count = document.getElementById('count');
  var notes = document.getElementById('notes');
  var help = document.getElementById('help');
  var current = 0;
  // <x-embed> slides are built into <iframe data-src>; they run only on the active slide.
  function embeds(n, on) {
    Array.prototype.slice.call(slides[n].querySelectorAll('iframe[data-src]')).forEach(function (f) {
      f.srcdoc = on ? f.dataset.src : '';
    });
  }
  var step = 0;

  // Group each slide's fragments into click steps (same data-fragment-index = same click).
  function stepsOf(slide) {
    var frags = Array.prototype.slice.call(slide.querySelectorAll('.fragment'));
    var groups = [];
    var byIndex = {};
    frags.forEach(function (el, i) {
      var key = el.hasAttribute('data-fragment-index') ? 'i' + el.getAttribute('data-fragment-index') : 'd' + i;
      if (!byIndex[key]) {
        byIndex[key] = { order: el.hasAttribute('data-fragment-index') ? Number(el.getAttribute('data-fragment-index')) : i + 0.5, els: [] };
        groups.push(byIndex[key]);
      }
      byIndex[key].els.push(el);
    });
    groups.sort(function (a, b) { return a.order - b.order; });
    return groups.map(function (g) { return g.els; });
  }

  function fit() {
    var s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    deck.style.transform = 'scale(' + s + ')';
  }

  function paint() {
    var groups = stepsOf(slides[current]);
    groups.forEach(function (els, i) {
      els.forEach(function (el) {
        el.classList.toggle('visible', i < step);
        el.classList.toggle('current-fragment', i === step - 1);
      });
    });
    var aside = slides[current].querySelector('aside');
    notes.textContent = aside ? aside.textContent.trim() : '（這張沒有講稿）';
    bar.style.width = ((current + 1) / slides.length * 100) + '%';
    count.textContent = (current + 1) + ' / ' + slides.length;
  }

  function show(n, atEnd) {
    if (n < 0 || n >= slides.length) return;
    slides[current].classList.remove('active');
    embeds(current, false);
    current = n;
    slides[current].classList.add('active');
    embeds(current, true);
    step = atEnd ? stepsOf(slides[current]).length : 0;
    paint();
    if (history.replaceState) history.replaceState(null, '', '#slide-' + (current + 1));
  }

  function next() {
    if (step < stepsOf(slides[current]).length) { step++; paint(); }
    else show(current + 1, false);
  }

  function prev() {
    if (step > 0) { step--; paint(); }
    else show(current - 1, true);
  }

  document.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'ArrowRight' || k === 'ArrowDown' || k === ' ' || k === 'PageDown' || k === 'Enter') { e.preventDefault(); next(); }
    else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp' || k === 'Backspace') { e.preventDefault(); prev(); }
    else if (k === 'Home') show(0, false);
    else if (k === 'End') show(slides.length - 1, true);
    else if (k === 'n' || k === 'N') notes.classList.toggle('show');
    else if (k === 'f' || k === 'F') {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
      else document.exitFullscreen && document.exitFullscreen();
    }
  });

  document.getElementById('prev').addEventListener('click', function (e) { e.stopPropagation(); prev(); });
  document.getElementById('next').addEventListener('click', function (e) { e.stopPropagation(); next(); });

  // img-fallback：圖片放錯資料夾時（assets/img ↔ img），自動改到另一個位置找
  document.addEventListener('error', function (e) {
    var el = e.target;
    if (!el || el.tagName !== 'IMG' || el.dataset.tried) return;
    var src = el.getAttribute('src') || '';
    var alt = src.indexOf('assets/img/') === 0 ? src.replace('assets/img/', 'img/') : (src.indexOf('img/') === 0 ? 'assets/' + src : null);
    if (alt) { el.dataset.tried = '1'; el.src = alt; }
  }, true);
  function fixBroken() {
    [].forEach.call(document.images, function (el) {
      if (el.complete && el.naturalWidth === 0 && !el.dataset.tried) el.dispatchEvent(new Event('error'));
    });
  }
  fixBroken(); window.addEventListener('load', fixBroken);

  // 圖片點一下放大，再點一下（或按任意鍵）關閉
  var zoom = document.createElement('div');
  zoom.id = 'zoom';
  document.body.appendChild(zoom);
  function zoomOpen(el) {
    zoom.innerHTML = '';
    var c;
    if (el.tagName.toLowerCase() === 'img') { c = document.createElement('img'); c.src = el.currentSrc || el.src; c.alt = el.alt || ''; }
    else { c = el.cloneNode(true); c.removeAttribute('width'); c.removeAttribute('height'); c.removeAttribute('style'); }
    zoom.appendChild(c);
    zoom.classList.add('show');
  }
  function zoomClose() { zoom.classList.remove('show'); zoom.innerHTML = ''; }
  zoom.addEventListener('click', function (e) { e.stopPropagation(); zoomClose(); });
  document.addEventListener('keydown', function (e) {
    if (zoom.classList.contains('show')) { e.preventDefault(); e.stopImmediatePropagation(); zoomClose(); }
  }, true);

  document.getElementById('stage').addEventListener('click', function (e) {
    var pic = e.target.closest && e.target.closest('section img, section svg');
    if (pic && !pic.closest('.fragment:not(.visible)') && !pic.closest('#prev,#next')) { zoomOpen(pic); return; }
    if (e.clientX < window.innerWidth * 0.25) prev(); else next();
  });

  var touchX = null;
  document.addEventListener('touchstart', function (e) { touchX = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (touchX === null || zoom.classList.contains('show')) return;
    var dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) { if (dx < 0) next(); else prev(); }
    touchX = null;
  });

  window.addEventListener('resize', fit);
  setTimeout(function () { help.style.display = 'none'; }, 6000);

  var m = /#slide-(\d+)/.exec(location.hash);
  var start = m ? Math.max(0, Math.min(slides.length - 1, Number(m[1]) - 1)) : 0;
  slides.forEach(function (s) { s.classList.remove('active'); });
  current = start;
  slides[current].classList.add('active');
  embeds(current, true);
  fit();
  paint();
})();
