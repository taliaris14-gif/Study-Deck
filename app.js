(function () {
  'use strict';

  var WORDS = (window.WORDS || []).filter(function (w) { return w && w.word && w.meaning; });
  var SONGS = window.SONGS || [];
  var DECKS = ['All', 'Science', 'Medical', 'Vocab', 'ASL'];
  var KOREAN_URL = 'https://taliaris14-gif.github.io/Korean-Speak/';
  var KEY = 'studydeck.v1';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function id(w) { return w.deck + '|' + w.word; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function inDeck(d) { return WORDS.filter(function (w) { return d === 'All' || w.deck === d; }); }

  /* ---------- Saved progress (stays on the phone) ---------- */
  var S = { known: {}, review: {}, day: '', todayIds: {}, deck: 'All', quizDeck: 'All' };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function dayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function rollDay() { if (S.day !== dayKey()) { S.day = dayKey(); S.todayIds = {}; save(); } }
  rollDay();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});

  /* ---------- Top + Momo ---------- */
  function renderTop() {
    rollDay();
    var now = new Date(), h = now.getHours();
    $('#greet').textContent = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    $('#date').textContent = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    $('#todayCount').textContent = Object.keys(S.todayIds).length;
    var n = WORDS.filter(function (w) { return S.review[id(w)]; }).length;
    $('#reviewCount').textContent = n ? n + (n === 1 ? ' word' : ' words') : 'Empty';
  }

  var MSG = {
    calm: ['Ready when you are. Tap the card to flip it.', 'One card at a time.', 'Swipe right if you know it, left if you want it again.'],
    happy: ['Nice. That one is yours.', 'Stamped. On to the next.', 'Got it. Keep going.', 'Good. That one stuck.'],
    think: ['Hmm. That one goes in the Review pile.', 'No rush. We will see it again.', 'Tricky one. Saved for review.']
  };
  var momoTimer;
  function momo(face, text) {
    var m = $('#momo');
    m.setAttribute('data-face', face);
    $('#momoMsg').textContent = text || pick(MSG[face]);
    clearTimeout(momoTimer);
    if (face !== 'calm') momoTimer = setTimeout(function () { m.setAttribute('data-face', 'calm'); }, 2600);
  }

  function gotIt(w) { rollDay(); var k = id(w); S.known[k] = true; S.todayIds[k] = true; delete S.review[k]; save(); renderTop(); momo('happy'); }
  function again(w) { S.review[id(w)] = true; save(); renderTop(); momo('think'); }

  /* ---------- Flashcard deck (used on Home and in Review) ---------- */
  function makeDeck(root, opts) {
    root.innerHTML =
      '<div class="card-stage"><div class="card" role="button" tabindex="0" aria-label="Flashcard. Tap to flip.">' +
        '<div class="card-inner">' +
          '<div class="face front"><span class="deck-name"></span><h2 class="word"></h2><span class="hint">Tap to flip. Swipe right: got it. Left: again.</span></div>' +
          '<div class="face back"><span class="deck-name"></span><p class="b-word"></p><p class="meaning"></p><p class="note"></p><a class="watch" target="_blank" rel="noopener">Watch the sign</a></div>' +
        '</div>' +
        '<div class="stamp got" aria-hidden="true"><b>済</b><small>GOT IT</small></div>' +
        '<div class="stamp again" aria-hidden="true"><b>再</b><small>AGAIN</small></div>' +
      '</div><div class="empty-msg"></div></div>' +
      '<p class="counter"></p>' +
      '<div class="actions"><button class="btn again" type="button">Again</button><button class="btn got" type="button">Got it</button></div>';

    var card = $('.card', root), sGot = $('.stamp.got', root), sAgain = $('.stamp.again', root);
    var queue = [], i = 0, busy = false;

    function order(list) {
      var fresh = shuffle(list.filter(function (w) { return !S.known[id(w)]; }));
      var old = shuffle(list.filter(function (w) { return S.known[id(w)]; }));
      return fresh.concat(old);
    }
    function setDrag(dx) {
      card.style.transform = dx ? 'translateX(' + dx + 'px) rotate(' + (reduce.matches ? 0 : dx / 18) + 'deg)' : '';
      sGot.style.opacity = Math.max(0, Math.min(1, dx / 110));
      sAgain.style.opacity = Math.max(0, Math.min(1, -dx / 110));
    }
    function show(anim) {
      card.classList.remove('flipped');
      setDrag(0);
      if (queue.length && i >= queue.length) {
        queue = order(opts.getList()); i = 0;
        if (opts.onRoundEnd && queue.length) opts.onRoundEnd();
      }
      if (!queue.length) {
        root.classList.add('is-empty');
        $('.empty-msg', root).textContent = opts.emptyText;
        $('.counter', root).textContent = '';
        return;
      }
      root.classList.remove('is-empty');
      var w = queue[i];
      root.querySelectorAll('.deck-name').forEach(function (e) { e.textContent = w.deck; });
      $('.word', root).textContent = w.word;
      $('.b-word', root).textContent = w.word;
      $('.meaning', root).textContent = w.meaning;
      $('.note', root).textContent = w.note || '';
      var a = $('.watch', root);
      if (w.video) { a.href = w.video; a.hidden = false; } else { a.removeAttribute('href'); a.hidden = true; }
      $('.counter', root).textContent = (i + 1) + ' of ' + queue.length;
      if (anim && !reduce.matches) { card.classList.remove('enter'); void card.offsetWidth; card.classList.add('enter'); }
    }
    function decide(kind) {
      if (busy || !queue.length) return;
      busy = true;
      var w = queue[i];
      (kind === 'got' ? gotIt : again)(w);
      (kind === 'got' ? sGot : sAgain).style.opacity = 1;
      function done() {
        card.style.transition = 'none';
        i++; show(true);
        void card.offsetWidth;
        card.style.transition = '';
        busy = false;
      }
      if (reduce.matches) { setTimeout(done, 400); return; }
      card.style.transform = 'translateX(' + (kind === 'got' ? '' : '-') + '130%) rotate(' + (kind === 'got' ? 14 : -14) + 'deg)';
      setTimeout(done, 280);
    }
    function flip() { card.classList.toggle('flipped'); }

    // Swipe and tap
    var sx = 0, sy = 0, dx = 0, down = false, moved = false, horiz = null;
    card.addEventListener('pointerdown', function (e) {
      if (busy || e.target.closest('a')) return;
      down = true; moved = false; horiz = null; dx = 0; sx = e.clientX; sy = e.clientY;
      card.style.transition = 'none';
      try { card.setPointerCapture(e.pointerId); } catch (err) {}
    });
    card.addEventListener('pointermove', function (e) {
      if (!down) return;
      var x = e.clientX - sx, y = e.clientY - sy;
      if (Math.abs(x) > 6 || Math.abs(y) > 6) moved = true;
      if (horiz === null && moved) horiz = Math.abs(x) > Math.abs(y);
      if (horiz) { dx = x; setDrag(dx); }
    });
    function end(e) {
      if (!down) return;
      down = false;
      card.style.transition = '';
      if (horiz && Math.abs(dx) > 100) decide(dx > 0 ? 'got' : 'again');
      else { setDrag(0); if (!moved && e.type === 'pointerup') flip(); }
    }
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', end);
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); }
      if (e.key === 'ArrowRight') decide('got');
      if (e.key === 'ArrowLeft') decide('again');
    });
    $('.btn.again', root).addEventListener('click', function () { decide('again'); });
    $('.btn.got', root).addEventListener('click', function () { decide('got'); });

    return { reset: function () { queue = order(opts.getList()); i = 0; show(false); } };
  }

  /* ---------- Chips ---------- */
  function chips(el, items, current, onPick) {
    el.innerHTML = items.map(function (d) {
      return '<button class="chip" type="button" aria-pressed="' + (d === current) + '" data-v="' + esc(d) + '">' + esc(d) + '</button>';
    }).join('');
    el.onclick = function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      el.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', c === b); });
      onPick(b.getAttribute('data-v'));
    };
  }

  /* ---------- Home ---------- */
  var homeDeck = makeDeck($('#homeDeck'), {
    getList: function () { return inDeck(S.deck); },
    emptyText: 'No words in this deck yet. Add some in words.js.',
    onRoundEnd: function () { momo('calm', 'That was the whole deck. Shuffled for another round.'); }
  });
  function renderFilters() { chips($('#filters'), DECKS, S.deck, function (d) { S.deck = d; save(); homeDeck.reset(); }); }

  /* ---------- Review ---------- */
  var reviewDeck = makeDeck($('#reviewDeck'), {
    getList: function () { return WORDS.filter(function (w) { return S.review[id(w)]; }); },
    emptyText: 'Nothing to review. Words you swipe left on land here.'
  });

  /* ---------- ASL ---------- */
  var aslTab = 'Alphabet';
  function renderASL() {
    chips($('#aslTabs'), ['Alphabet', 'Everyday words', 'Worship songs'], aslTab, function (t) { aslTab = t; renderASL(); });
    var body = $('#aslBody'), html = '';
    if (aslTab === 'Alphabet') {
      html = '<a class="ext" href="https://www.lifeprint.com/asl101/fingerspelling/abc.htm" target="_blank" rel="noopener">Watch the whole alphabet</a>' +
        '<div class="letters">' + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(function (l) {
          return '<a class="letter" href="https://www.signasl.org/sign/' + l.toLowerCase() + '" target="_blank" rel="noopener" aria-label="Watch the sign for ' + l + '">' + l + '</a>';
        }).join('') + '</div><p class="lead">Tap a letter to watch its sign.</p>';
    } else if (aslTab === 'Everyday words') {
      var asl = inDeck('ASL');
      html = '<button class="btn got wide" type="button" id="practiceASL">Practice these as cards</button>' +
        asl.map(function (w) {
          return '<div class="row"><b>' + esc(w.word) + '</b><p>' + esc(w.meaning) + '</p>' +
            (w.video ? '<a href="' + esc(w.video) + '" target="_blank" rel="noopener">Watch the sign</a>' : '') + '</div>';
        }).join('');
    } else {
      html = SONGS.length ? SONGS.map(function (s) {
        return '<details class="song"><summary>' + esc(s.title || 'Untitled') + '</summary>' +
          (s.lines || []).map(function (l) {
            return '<div class="row"><p>' + esc(l.text || '') + '</p>' +
              (l.video ? '<a href="' + esc(l.video) + '" target="_blank" rel="noopener">Watch the signs</a>' : '') + '</div>';
          }).join('') + '</details>';
      }).join('') :
        '<div class="howto">No songs yet. Add your first one in words.js, in the SONGS list at the bottom. Each song is a title plus its lines:' +
        '<code>{\n  title: "Song name",\n  lines: [\n    { text: "First line", video: "link" },\n  ],\n},</code></div>';
    }
    body.innerHTML = html;
    var p = $('#practiceASL');
    if (p) p.onclick = function () { S.deck = 'ASL'; save(); renderFilters(); homeDeck.reset(); go('home'); };
  }

  /* ---------- Quiz ---------- */
  var qScore = { right: 0, total: 0 }, lastQ = null;
  function renderQuizFilters() {
    chips($('#quizFilters'), DECKS, S.quizDeck, function (d) { S.quizDeck = d; save(); qScore = { right: 0, total: 0 }; nextQ(); });
  }
  function nextQ() {
    var box = $('#quizBox'), list = inDeck(S.quizDeck);
    if (!list.length) { box.innerHTML = '<div class="howto">No words in this deck yet. Add some in words.js.</div>'; return; }
    var w = pick(list);
    if (list.length > 1) while (w === lastQ) w = pick(list);
    lastQ = w;
    var same = inDeck(w.deck);
    var pool = same.length >= 3 ? same : WORDS;
    var wrong = shuffle(pool.filter(function (x) { return x !== w && x.meaning !== w.meaning; })).slice(0, 2);
    var opts = shuffle([w].concat(wrong));
    box.innerHTML =
      '<div class="q-card"><span class="deck-name">' + esc(w.deck) + '</span><h2 class="word">' + esc(w.word) + '</h2></div>' +
      '<p class="q-ask">Pick the meaning</p>' +
      opts.map(function (o, k) { return '<button class="opt" type="button" data-k="' + k + '">' + esc(o.meaning) + '</button>'; }).join('') +
      '<div class="q-foot"><p class="q-score">' + scoreText() + '</p><button class="btn got q-next" type="button" hidden>Next</button></div>';
    var answered = false;
    box.querySelectorAll('.opt').forEach(function (b) {
      b.onclick = function () {
        if (answered) return;
        answered = true;
        var chosen = opts[+b.getAttribute('data-k')], ok = chosen === w;
        qScore.total++; if (ok) qScore.right++;
        box.querySelectorAll('.opt').forEach(function (x) { if (opts[+x.getAttribute('data-k')] === w) x.classList.add('right'); });
        if (!ok) { b.classList.add('wrong'); again(w); } else gotIt(w);
        $('.q-score', box).textContent = scoreText() + (ok ? '' : ' · added to Review');
        var n = $('.q-next', box); n.hidden = false; n.onclick = nextQ; n.focus();
      };
    });
  }
  function scoreText() { return qScore.total ? qScore.right + ' of ' + qScore.total + ' right' : 'New round'; }

  /* ---------- Screens ---------- */
  function go(name) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('active', s.id === name); });
    window.scrollTo(0, 0);
    if (name === 'home') renderTop();
    if (name === 'review') reviewDeck.reset();
    if (name === 'quiz') { renderQuizFilters(); nextQ(); }
    if (name === 'asl') renderASL();
    if (name === 'korean') { var f = $('#kFrame'); if (!f.getAttribute('src')) f.src = KOREAN_URL; }
  }
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-go]'); if (b) go(b.getAttribute('data-go')); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) renderTop(); });

  renderTop();
  renderFilters();
  homeDeck.reset();
  momo('calm');

  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function () {});
})();
