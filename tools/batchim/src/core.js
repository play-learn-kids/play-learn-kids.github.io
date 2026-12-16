/* core.js */
/* 받침놀이 공통 엔진 (HG). 한글놀이 엔진을 바탕으로, 글자를 '바탕 글자(코) + 받침(ㅇ) = 콩'으로 다루도록 고쳤다.
   녹음(HG_SOUNDS)이 없는 소리는 기기 목소리(speechSynthesis)로 읽는다. 녹음은 tools/make_batchim_sounds.py로 채운다. */
(function () {
  'use strict';
  const HG = (window.HG = {});
  const SOUNDS = window.HG_SOUNDS || {};
  const T = (HG.T = window.BC_TEXT || {});
  const SAY = window.BC_SAY || {};

  /* ---------- 한글 데이터 ---------- */
  const CONS = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'.split('');
  const VOWS = 'ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ'.split('');
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
  const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  const NAMES = ['기역', '니은', '디귿', '리을', '미음', '비읍', '시옷', '이응', '지읒', '치읓', '키읔', '티읕', '피읖', '히읗'];
  /* 받침이 실제로 내는 소리(대표음). ㅅ·ㅈ·ㅊ·ㅌ·ㅎ → ㄷ, ㅋ → ㄱ, ㅍ → ㅂ (표준 발음법 제9항) */
  const FINAL = { 'ㄱ': 'ㄱ', 'ㄲ': 'ㄱ', 'ㅋ': 'ㄱ', 'ㄴ': 'ㄴ', 'ㄷ': 'ㄷ', 'ㅅ': 'ㄷ', 'ㅆ': 'ㄷ', 'ㅈ': 'ㄷ', 'ㅊ': 'ㄷ', 'ㅌ': 'ㄷ', 'ㅎ': 'ㄷ', 'ㄹ': 'ㄹ', 'ㅁ': 'ㅁ', 'ㅂ': 'ㅂ', 'ㅍ': 'ㅂ', 'ㅇ': 'ㅇ' };
  HG.CONS = CONS;
  HG.VOWS = VOWS;
  HG.WORDS = window.HG_WORDS || [];
  HG.SENTENCES = window.HG_SENTENCES || [];
  HG.BASES = window.BC_BASES || [];
  HG.isSyl = (s) => typeof s === 'string' && s.length === 1 && s >= '가' && s <= '힣';
  HG.syl = (c, v, j) => String.fromCharCode(0xac00 + CHO.indexOf(c) * 588 + JUNG.indexOf(v) * 28 + (j ? Math.max(0, JONG.indexOf(j)) : 0));
  HG.split = (s) => {
    const n = s.charCodeAt(0) - 0xac00;
    return [CHO[Math.floor(n / 588)], JUNG[Math.floor((n % 588) / 28)], JONG[n % 28]];
  };
  HG.base = (s) => { const p = HG.split(s); return HG.syl(p[0], p[1]); }; // 콩 → 코
  HG.jong = (s) => HG.split(s)[2];                                   // 콩 → ㅇ ('' = 받침 없음)
  HG.addJong = (b, j) => { const p = HG.split(b); return HG.syl(p[0], p[1], j); };
  HG.finalOf = (j) => FINAL[j] || j;
  /* 들리는 소리가 같은지(옷 = 옫) */
  HG.sound = (s) => (HG.isSyl(s) ? HG.addJong(HG.base(s), HG.finalOf(HG.jong(s))) : s);
  HG.isCons = (k) => CONS.includes(k);
  HG.isVow = (k) => VOWS.includes(k);
  /* 받침 글자가 내는 소리: 'ㅇ' → 응, 'ㄴ' → 은 … 'ㅅ' → 읃. 이름: 'ㅇ' → 이응 */
  HG.soundKey = (k) => (HG.isCons(k) ? HG.syl('ㅇ', 'ㅡ', HG.finalOf(k)) : HG.isVow(k) ? HG.syl('ㅇ', k) : k);
  HG.nameKey = (k) => (HG.isCons(k) ? NAMES[CONS.indexOf(k)] : HG.soundKey(k));

  /* 단계: jongs = 이 단계부터 바탕 글자에 붙는 받침, extra = 따로 넣는 글자(옷·꽃…),
     intro = 새로 소개할 받침, focus = 더 자주 나올 받침, mode = 한 판 짜는 방식 */
  HG.STAGES = (window.BC_STAGES || []).map((s, i) => ({
    id: i, jongs: s.jongs || [], extra: s.extra || [], bases: s.bases || null, intro: s.intro || [], focus: s.focus || [],
    mode: s.mode || 'letter', sticker: s.piece, label: s.label, pair: s.pair || {},
    cons: s.intro || [], vows: [], // 보호자 화면·옛 코드와 맞추기 위한 이름
  }));
  HG.BONUS_STICKERS = (window.BC_BONUS || '🐕🐈🌼🚗🚲🎈🐓🌲🍎⛺🪁🦋🐥🌻').match(/\p{Extended_Pictographic}️?/gu);

  /* idx 단계까지 배운 받침과 글자 */
  HG.unlocked = (idx) => {
    const jongs = [], extra = [];
    HG.STAGES.slice(0, idx + 1).forEach((s) => {
      s.jongs.forEach((j) => { if (!jongs.includes(j)) jongs.push(j); });
      s.extra.forEach((x) => { if (!extra.includes(x)) extra.push(x); });
    });
    const letters = jongs.slice();
    extra.forEach((x) => { const j = HG.jong(x); if (j && !letters.includes(j)) letters.push(j); });
    return { jongs, extra, letters, cons: letters, vows: [] };
  };

  /* ---------- 작은 도구 ---------- */
  HG.el = (tag, cls, kids) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (kids != null) [].concat(kids).forEach((k) => e.append(k));
    return e;
  };
  HG.wait = (ms) => new Promise((r) => setTimeout(r, ms));
  HG.rand = {
    int: (n) => Math.floor(Math.random() * n),
    pick: (a) => a[Math.floor(Math.random() * a.length)],
    shuffle: (a) => {
      a = a.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    },
    sample: (a, n) => HG.rand.shuffle(a).slice(0, n),
  };

  /* ---------- 저장 ---------- */
  const KEY = window.BC_STORE_KEY || 'batchim-nori-v1';
  let data = {};
  try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { data = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* 저장 불가 환경 */ } };
  HG.store = {
    get: (k, d) => (k in data ? data[k] : d),
    set: (k, v) => { data[k] = v; save(); },
    reset: () => { data = {}; try { localStorage.removeItem(KEY); } catch (e) { /* 무시 */ } },
  };
  HG.today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  /* ---------- 진도·통계 ---------- */
  HG.progress = {
    cleared: () => HG.store.get('cleared', 0),
    isOpen: (idx) => HG.store.get('unlockAll', false) || idx <= HG.progress.cleared(),
    learned: () => HG.unlocked(Math.max(0, Math.min(HG.STAGES.length, HG.progress.cleared()) - 1)),
    stickers: () => HG.store.get('stickers', []),
    addSticker: (s) => { const a = HG.progress.stickers().concat([s]); HG.store.set('stickers', a); },
  };
  HG.stats = {
    /* item: 글자 또는 받침. 받침 있는 글자면 그 받침에도 함께 기록 */
    record(item, ok) {
      const st = HG.store.get('stats', {});
      const keys = HG.isSyl(item) && HG.jong(item) ? [item, HG.jong(item)] : [item];
      keys.forEach((k) => { const r = st[k] || [0, 0]; r[ok ? 0 : 1]++; st[k] = r; });
      HG.store.set('stats', st);
    },
    get: (k) => HG.store.get('stats', {})[k] || [0, 0],
    weakness(k) { const [o, n] = HG.stats.get(k); return o + n === 0 ? 0.5 : n / (o + n); },
  };

  /* ---------- 소리 ---------- */
  const A = (HG.audio = {});
  let ac = null, cur = null, tok = 0;
  const bufs = {};
  function actx() {
    if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (C) { try { ac = new C(); } catch (e) { ac = null; } } }
    if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  window.addEventListener('pointerdown', actx, true);
  function toBuf(b64) { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }
  async function load(key) {
    if (key in bufs) return bufs[key];
    const a = actx();
    if (!a || !SOUNDS[key]) return null;
    try { bufs[key] = await new Promise((res, rej) => a.decodeAudioData(toBuf(SOUNDS[key]), res, rej)); } catch (e) { bufs[key] = null; }
    return bufs[key];
  }
  function stopCur() { if (cur) { try { cur.stop(); } catch (e) { /* 이미 끝남 */ } cur = null; } }

  /* 녹음이 아직 없는 소리: 기기 목소리로 읽는다(녹음을 채우면 저절로 녹음이 쓰인다) */
  const ss = window.speechSynthesis;
  if (ss && ss.getVoices) { try { ss.getVoices(); ss.onvoiceschanged = () => ss.getVoices(); } catch (e) { /* 무시 */ } }
  function speak(key) {
    const text = SAY[key] || key;
    if (!ss || !window.SpeechSynthesisUtterance || !text) return HG.wait(250);
    return new Promise((res) => {
      const ko = /[가-힣ㄱ-ㅣ]/.test(text);
      const u = new SpeechSynthesisUtterance(text);
      u.lang = ko ? 'ko-KR' : 'en-US';
      try {
        const vs = ss.getVoices().filter((v) => (v.lang || '').toLowerCase().replace('_', '-').startsWith(ko ? 'ko' : 'en'));
        if (vs.length) u.voice = vs.find((v) => v.localService) || vs[0];
      } catch (e) { /* 무시 */ }
      u.rate = ko ? 0.85 : 0.95;
      u.volume = A.volume();
      let fin = false, t = 0;
      const end = () => { if (fin) return; fin = true; clearTimeout(t); res(); };
      t = setTimeout(end, 1200 + text.length * 380);
      u.onend = u.onerror = end;
      cur = { stop: () => { try { ss.cancel(); } catch (e) { /* 무시 */ } end(); } };
      try { ss.cancel(); ss.speak(u); } catch (e) { end(); }
    });
  }
  async function playRaw(key) {
    stopCur();
    const my = tok;
    const buf = await load(key);
    if (my !== tok) return;
    if (!buf) {
      if (!SOUNDS[key]) return speak(key);
      return new Promise((res) => { // 디코딩이 안 되는 브라우저용
        const au = new Audio('data:audio/mp4;base64,' + SOUNDS[key]);
        au.volume = A.volume(); au.onended = au.onerror = res;
        cur = { stop: () => { au.pause(); res(); } };
        au.play().catch(res);
      });
    }
    return new Promise((res) => {
      const src = ac.createBufferSource(), g = ac.createGain();
      src.buffer = buf; g.gain.value = A.volume();
      src.connect(g); g.connect(ac.destination);
      src.onended = () => { if (cur === src) cur = null; res(); };
      cur = src; src.start();
    });
  }
  A.volume = () => HG.store.get('volume', 1);
  A.has = (key) => !!SOUNDS[key];
  A.play = (key) => { tok++; return playRaw(key).catch(() => {}); };
  A.seq = async (keys, gap) => {
    const my = ++tok;
    for (const k of keys) {
      await playRaw(k).catch(() => {});
      if (my !== tok) return false;
      await HG.wait(gap == null ? 140 : gap);
      if (my !== tok) return false;
    }
    return true;
  };
  A.stop = () => { tok++; stopCur(); };
  /* 받침 글자는 그 소리(응, 은 …)로, 글자·낱말·문장은 그대로 읽는다 */
  HG.say = (x) => A.play(HG.soundKey(x));

  function tone(f0, f1, dur, type, at, vol) {
    const a = actx(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + (at || 0);
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const v = (vol || 0.18) * A.volume();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  const SFX = {
    tap: () => tone(620, 760, 0.07, 'sine', 0, 0.12),
    pop: () => tone(380, 900, 0.12, 'sine', 0, 0.2),
    ding: () => { tone(880, 0, 0.25, 'sine', 0, 0.16); tone(1320, 0, 0.35, 'sine', 0.09, 0.14); },
    wrong: () => tone(300, 170, 0.28, 'triangle', 0, 0.16),
    whoosh: () => tone(240, 900, 0.22, 'triangle', 0, 0.08),
    star: () => { tone(1180, 1560, 0.16, 'sine', 0, 0.14); tone(1560, 2080, 0.2, 'sine', 0.1, 0.12); },
    merge: () => { tone(330, 660, 0.18, 'square', 0, 0.06); tone(660, 990, 0.25, 'sine', 0.14, 0.16); },
    fanfare: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0, i === 3 ? 0.5 : 0.18, 'triangle', i * 0.14, 0.16)),
  };
  A.sfx = (name) => { try { (SFX[name] || SFX.tap)(); } catch (e) { /* 무시 */ } };

  /* ---------- 글자 친구(캐릭터) ---------- */
  const HUE_C = [4, 26, 44, 88, 140, 168, 192, 214, 236, 262, 286, 310, 334, 356];
  const HUE_V = [200, 330, 150, 30, 270, 90, 220, 0, 180, 50];
  const CHO_BASE = { 'ㄲ': 'ㄱ', 'ㄸ': 'ㄷ', 'ㅃ': 'ㅂ', 'ㅆ': 'ㅅ', 'ㅉ': 'ㅈ' };
  HG.hue = (k) => {
    if (HG.isCons(k)) return HUE_C[CONS.indexOf(k)];
    if (CHO_BASE[k]) return HUE_C[CONS.indexOf(CHO_BASE[k])];
    if (HG.isVow(k)) return HUE_V[VOWS.indexOf(k)];
    if (HG.isSyl(k)) return HG.hue(HG.split(k)[0]);
    return 200;
  };
  HG.char = (k, opts) => {
    const type = HG.isCons(k) ? 'c' : HG.isVow(k) ? 'v' : 's';
    const b = HG.el('button', 'hg-char hg-' + type + (type === 's' && HG.jong(k) ? ' hg-sj' : ''));
    b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-label', k);
    b.style.setProperty('--h', HG.hue(k));
    if (type === 's') {
      const p = HG.split(k);
      b.style.setProperty('--h2', JUNG.includes(p[1]) && HG.isVow(p[1]) ? HG.hue(p[1]) : 200);
      if (p[2]) b.style.setProperty('--h3', HG.hue(p[2]));
    }
    if (opts && opts.size) b.style.setProperty('--sz', opts.size);
    b.innerHTML = '<span class="hg-glyph"></span><span class="hg-face"><i></i><i></i><b></b></span>';
    b.firstChild.textContent = k;
    return b;
  };

  /* ---------- 움직임 ---------- */
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function once(el, cls, ms) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }
  HG.fx = {
    bounce: (el) => once(el, 'hg-bounce', 600),
    shake: (el) => once(el, 'hg-shake', 500),
    pop: (el) => once(el, 'hg-pop', 450),
    flyTo(el, target, ms) {
      const a = el.getBoundingClientRect(), b = target.getBoundingClientRect();
      const m = new DOMMatrix(getComputedStyle(el).transform);
      const x = m.e + (b.left + b.width / 2) - (a.left + a.width / 2), y = m.f + (b.top + b.height / 2) - (a.top + a.height / 2);
      const to = 'translate(' + x + 'px,' + y + 'px)';
      if (reduce() || !el.animate) { el.style.transform = to; return Promise.resolve(); }
      const an = el.animate([{ transform: getComputedStyle(el).transform === 'none' ? 'translate(0,0)' : getComputedStyle(el).transform }, { transform: to }],
        { duration: ms || 380, easing: 'cubic-bezier(.3,1.3,.6,1)' });
      return an.finished.catch(() => {}).then(() => { el.style.transform = to; });
    },
    confetti(n) {
      if (reduce()) return;
      const box = HG.el('div', 'hg-confetti');
      document.body.append(box);
      for (let i = 0; i < (n || 28); i++) {
        const p = HG.el('i');
        p.style.left = Math.random() * 100 + '%';
        p.style.background = 'hsl(' + HG.rand.int(360) + ' 85% 60%)';
        p.style.animationDelay = Math.random() * 0.3 + 's';
        p.style.animationDuration = 1 + Math.random() * 0.9 + 's';
        box.append(p);
      }
      setTimeout(() => box.remove(), 2400);
    },
  };

  HG.drag = (el, o) => {
    let sx = 0, sy = 0, moved = false, on = false;
    el.style.touchAction = 'none';
    const down = (e) => { on = true; moved = false; sx = e.clientX; sy = e.clientY; try { el.setPointerCapture(e.pointerId); } catch (x) { /* 무시 */ } el.classList.add('hg-dragging'); };
    const move = (e) => {
      if (!on) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) > 10) moved = true;
      if (moved) el.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(1.08)';
    };
    const back = () => { el.style.transition = 'transform .25s'; el.style.transform = ''; setTimeout(() => { el.style.transition = ''; }, 260); };
    const up = (e) => {
      if (!on) return; on = false; el.classList.remove('hg-dragging');
      if (!moved) { el.style.transform = ''; if (e.type === 'pointerup' && o.onTap) o.onTap(el); return; }
      const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, pad = 24;
      const ts = typeof o.targets === 'function' ? o.targets() : o.targets || [];
      const hit = e.type === 'pointerup' && ts.find((t) => { const q = t.getBoundingClientRect(); return cx > q.left - pad && cx < q.right + pad && cy > q.top - pad && cy < q.bottom + pad; });
      if (!hit || (o.onDrop && o.onDrop(hit, el) === false)) back();
    };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
  };

  /* ---------- 화면·놀이 등록 ---------- */
  const screens = {}, games = [];
  let cleanup = null;
  HG.registerScreen = (id, def) => { screens[id] = def; };
  HG.hasScreen = (id) => !!screens[id];
  HG.registerGame = (g) => { games.push(g); };
  HG.games = games;
  HG.go = (id, params) => {
    A.stop();
    if (cleanup) { try { cleanup(); } catch (e) { /* 무시 */ } cleanup = null; }
    const app = document.getElementById('app');
    app.innerHTML = ''; app.className = 'hg-app hg-scr-' + id;
    cleanup = (screens[id] || screens.home).render(app, params || {}) || null;
  };
  HG.topbar = (title, right) => {
    const home = HG.el('button', 'hg-iconbtn', '🏠');
    home.type = 'button'; home.setAttribute('aria-label', T.home || '처음 화면');
    home.onclick = () => { A.sfx('tap'); HG.go('home'); };
    return HG.el('div', 'hg-top', [home, HG.el('div', 'hg-top-mid', title || ''), right || HG.el('span', 'hg-top-pad')]);
  };

  /* ---------- 놀이 환경(ctx) ---------- */
  function makeEnv(stageIdx, review) {
    const st = HG.STAGES[stageIdx];
    const un = review ? HG.progress.learned() : HG.unlocked(stageIdx);
    const focus = review ? { cons: [], vows: [] } : { cons: st.focus, vows: [] };
    const bases = (!review && st.bases) || HG.BASES;
    const syllables = [];
    bases.forEach((b) => un.jongs.forEach((j) => { const s = HG.addJong(b, j); if (!syllables.includes(s)) syllables.push(s); }));
    un.extra.forEach((s) => { if (!syllables.includes(s)) syllables.push(s); });
    /* 받침 없는 바탕 글자(코)도 헷갈리기 후보로 쓴다: 코 / 콩 */
    const bare = [];
    syllables.forEach((s) => { const b = HG.base(s); if (!bare.includes(b)) bare.push(b); });
    const words = HG.WORDS.filter((w) => {
      const sy = [...w.w];
      return sy.every((ch) => HG.isSyl(ch) && (!HG.jong(ch) || un.letters.includes(HG.jong(ch)))) && sy.some((ch) => HG.jong(ch));
    });
    const sentences = HG.SENTENCES.filter((x) => [...x.s.replace(/ /g, '')].every((ch) => !HG.jong(ch) || un.letters.includes(HG.jong(ch))));
    const recent = [];
    const weight = (s) => {
      const j = HG.jong(s);
      let w = 1 + HG.stats.weakness(s) * 2 + (j ? HG.stats.weakness(j) : 0);
      if (j && focus.cons.includes(j)) w += 4;
      if (recent.includes(s)) w *= 0.08;
      return w;
    };
    const weighted = (arr, wf) => {
      const ws = arr.map(wf), sum = ws.reduce((a, b) => a + b, 0);
      let r = Math.random() * sum;
      for (let i = 0; i < arr.length; i++) { r -= ws[i]; if (r <= 0) return arr[i]; }
      return arr[arr.length - 1];
    };
    return {
      stage: stageIdx, review: !!review, cons: un.letters, vows: [], jongs: un.jongs, letters: un.letters, focus, syllables, bare, words, sentences,
      pickSyllable(filter) {
        const pool = filter ? syllables.filter(filter) : syllables;
        const s = weighted(pool.length ? pool : syllables, weight);
        recent.push(s); if (recent.length > 4) recent.shift();
        return s;
      },
      pickWord() {
        if (!words.length) return null;
        const w = weighted(words, (x) => (recent.includes(x.w) ? 0.05 : 1 + [...x.w].filter((s) => HG.jong(s)).reduce((a, s) => a + weight(s), 0)));
        recent.push(w.w); if (recent.length > 4) recent.shift();
        return w;
      },
      pickSentence() {
        if (!sentences.length) return null;
        const pool = sentences.filter((x) => !recent.includes(x.s));
        const x = HG.rand.pick(pool.length ? pool : sentences);
        recent.push(x.s); if (recent.length > 4) recent.shift();
        return x;
      },
      /* target과 헷갈리기 쉬운 글자: 같은 바탕에 받침만 다른 것(콩·코·콘) 먼저. 소리가 똑같은 것(옷·옫)은 뺀다. */
      distractors(target, n) {
        const b = HG.isSyl(target) ? HG.base(target) : target, snd = HG.sound(target);
        const pool = syllables.concat(bare).filter((s) => s !== target && HG.sound(s) !== snd);
        const near = HG.rand.shuffle(pool.filter((s) => HG.base(s) === b));
        const tj = HG.isSyl(target) ? HG.jong(target) : '';
        const mid = HG.rand.shuffle(pool.filter((s) => !near.includes(s) && tj && HG.jong(s) === tj));
        const far = HG.rand.shuffle(pool.filter((s) => !near.includes(s) && !mid.includes(s) && HG.jong(s)));
        return near.concat(mid, far).slice(0, n);
      },
      mark(item, ok) { HG.stats.record(item, ok); },
    };
  }

  /* 한 판의 순서 짜기: 단계 모드에 따라 놀이 종류를 고른다 */
  function plan(env, mode) {
    const can = (g) => !g.canPlay || g.canPlay(env);
    const of = (kind) => games.filter((g) => g.kind === kind && can(g));
    const n = HG.store.get('rounds', 6);
    const slots = [];
    const st = HG.STAGES[env.stage];
    if (!env.review) {
      st.intro.forEach((l) => slots.push({ kind: 'intro', letter: l }));
      if (slots.length) slots.push({ kind: 'merge' });
    }
    const rest = Math.max(1, n - slots.length);
    let kinds = ['listen', 'build', 'action', 'merge'];
    if (mode === 'meet') kinds = ['listen', 'action', 'merge'];
    let last = slots.length ? 'merge' : null;
    for (let i = 0; i < rest - 1; i++) {
      let k;
      if (mode === 'word') k = i % 2 === 0 ? 'word' : HG.rand.pick(['listen', 'action']);
      else if (mode === 'fill') k = i % 2 === 0 ? 'build' : HG.rand.pick(['listen', 'action', 'merge']);
      else if (mode === 'sentence') k = i % 2 === 0 ? 'sentence' : HG.rand.pick(['word', 'listen', 'action']);
      else k = HG.rand.pick(kinds.filter((x) => x !== last && !(x === 'merge' && i % 3 !== 2)));
      slots.push({ kind: k }); last = k;
    }
    let lastKind;
    if (mode === 'sentence') lastKind = 'sentence';
    else if (mode === 'fill') lastKind = 'build';
    else if (mode === 'meet') lastKind = 'merge';
    else lastKind = env.words.length >= 2 ? 'word' : last === 'listen' ? 'action' : 'listen';
    slots.push({ kind: lastKind });
    let prev = null;
    return slots.map((s) => {
      let pool = of(s.kind);
      if (!pool.length) pool = games.filter((g) => g.kind !== 'intro' && g.kind !== 'sentence' && can(g));
      if (pool.length > 1) pool = pool.filter((g) => g !== prev);
      const g = HG.rand.pick(pool);
      prev = g;
      return g ? { game: g, letter: s.letter } : null;
    }).filter(Boolean);
  }

  /* ---------- 한 판 진행 화면 ---------- */
  HG.registerScreen('session', {
    render(app, p) {
      const review = !!p.review;
      const stageIdx = review ? Math.max(0, HG.progress.cleared() - 1) : p.stage;
      const env = makeEnv(stageIdx, review);
      const mode = review ? 'mix' : HG.STAGES[stageIdx].mode;
      const rounds = p.only
        ? games.filter((g) => g.id === p.only).map((g) => ({ game: g, letter: env.focus.cons[0] || env.letters[0] }))
        : plan(env, mode);
      const stars = HG.el('div', 'hg-stars');
      rounds.forEach(() => stars.append(HG.el('i')));
      const root = HG.el('div', 'hg-stage');
      app.append(HG.topbar(stars), root);
      let i = -1, alive = true, gameCleanup = null;
      const endGame = () => { if (gameCleanup) { try { gameCleanup(); } catch (e) { /* 무시 */ } gameCleanup = null; } };
      async function next() {
        endGame();
        if (!alive) return;
        i++;
        if (i >= rounds.length) return finish();
        root.innerHTML = '';
        root.className = 'hg-stage g-' + rounds[i].game.id;
        let fired = false;
        const ctx = Object.assign({}, env, {
          root, letter: rounds[i].letter, round: i, total: rounds.length, stageInfo: HG.STAGES[stageIdx],
          async done() {
            if (fired || !alive) return; fired = true;
            A.sfx('star'); stars.children[i].classList.add('on'); HG.fx.pop(stars.children[i]);
            HG.fx.confetti(14);
            const d = HG.store.get('days', {}); d[HG.today()] = (d[HG.today()] || 0) + 1; HG.store.set('days', d);
            await HG.wait(250);
            if (!alive) return;
            await A.play('p_good' + (1 + HG.rand.int(4)));
            await HG.wait(250);
            next();
          },
        });
        try { gameCleanup = rounds[i].game.start(ctx) || null; } catch (e) { console.error(e); next(); }
      }
      function finish() {
        let sticker;
        if (review) sticker = HG.rand.pick(HG.BONUS_STICKERS);
        else {
          sticker = HG.STAGES[stageIdx].sticker;
          if (HG.progress.cleared() < stageIdx + 1) HG.store.set('cleared', stageIdx + 1);
        }
        HG.progress.addSticker(sticker);
        HG.go('result', { sticker, stage: stageIdx, review });
      }
      if (!rounds.length) { root.append(HG.el('p', 'hg-note', T.noGames)); } else next();
      return () => { alive = false; endGame(); };
    },
  });

  /* ---------- 결과 화면: 마을에 새 건물 ---------- */
  HG.registerScreen('result', {
    render(app, p) {
      const big = HG.el('div', 'hg-result-sticker', p.sticker);
      const hasNext = !p.review && p.stage + 1 < HG.STAGES.length;
      const nextBtn = HG.el('button', 'hg-btn hg-btn-main', hasNext ? T.next : T.again);
      nextBtn.type = 'button';
      nextBtn.onclick = () => HG.go('session', hasNext ? { stage: p.stage + 1 } : p.review ? { review: true } : { stage: p.stage });
      const homeBtn = HG.el('button', 'hg-btn', T.homeBtn);
      homeBtn.type = 'button'; homeBtn.onclick = () => HG.go('home');
      const villBtn = HG.el('button', 'hg-btn', [HG.el('span', 'hg-btn-ico', '🏘️'), T.village]);
      villBtn.type = 'button'; villBtn.onclick = () => HG.go('village', { fresh: p.sticker });
      app.append(HG.el('div', 'hg-result', [
        HG.el('h1', 'hg-title', T.great), big, HG.el('p', 'hg-result-cap', T.newPiece),
        HG.el('div', 'hg-row', [homeBtn, villBtn, nextBtn]),
      ]));
      A.sfx('fanfare'); HG.fx.confetti(40);
      const t = setTimeout(() => A.play('b_clear'), 700);
      return () => clearTimeout(t);
    },
  });

  /* ---------- 처음 화면 ---------- */
  HG.registerScreen('home', {
    render(app) {
      const title = HG.el('h1', 'hg-title hg-home-title');
      T.title.split('').forEach((ch, i) => { const s = HG.el('span', '', ch === ' ' ? ' ' : ch); s.style.setProperty('--i', i); title.append(s); });
      const mascot = HG.char('콩', { size: 'clamp(40px, 9vmin, 64px)' });
      mascot.onclick = () => { HG.fx.bounce(mascot); A.play('b_hello'); };
      const head = HG.el('div', 'hg-home-head', [mascot, title]);

      const menu = HG.el('div', 'hg-home-menu');
      const add = (label, icon, fn, cls) => {
        const b = HG.el('button', 'hg-btn ' + (cls || ''), [HG.el('span', 'hg-btn-ico', icon), label]);
        b.type = 'button'; b.onclick = () => { A.sfx('tap'); fn(); };
        menu.append(b); return b;
      };
      if (HG.progress.cleared() > 0) add(T.daily, '🌟', () => HG.go('session', { review: true }), 'hg-btn-main');
      if (HG.hasScreen('playground')) add(T.playground, '🧩', () => HG.go('playground'));
      if (HG.hasScreen('village')) add(T.village, '🏘️', () => HG.go('village'));

      const map = HG.el('div', 'hg-map');
      HG.STAGES.forEach((s, i) => {
        const open = HG.progress.isOpen(i), done = i < HG.progress.cleared();
        const b = HG.el('button', 'hg-stagebtn' + (open ? '' : ' locked') + (done ? ' done' : '') + (i === HG.progress.cleared() ? ' now' : ''));
        b.type = 'button';
        b.append(HG.el('span', 'hg-stage-no', String(i + 1)), HG.el('span', 'hg-stage-letters' + (s.label.length > 4 ? ' long' : ''), s.label), HG.el('span', 'hg-stage-badge', done ? s.sticker : open ? '▶' : '🔒'));
        b.setAttribute('aria-label', T.stageAria(i + 1, s.label) + (open ? '' : T.locked));
        b.onclick = () => { if (!open) { A.sfx('wrong'); HG.fx.shake(b); return; } A.sfx('tap'); HG.go('session', { stage: i }); };
        map.append(b);
      });
      const foot = HG.el('div', 'hg-home-foot');
      const back = HG.el('a', 'hg-linkbtn', T.otherGames);
      back.href = 'index.html';
      foot.append(back);
      if (HG.hasScreen('parent')) {
        const pb = HG.el('button', 'hg-linkbtn', T.parent);
        pb.type = 'button'; pb.onclick = () => HG.go('parent');
        foot.append(pb);
      }
      app.append(HG.el('div', 'hg-home', [head, menu, map, foot]));
      const now = map.querySelector('.now');
      if (now && now.scrollIntoView) now.scrollIntoView({ block: 'nearest' });
    },
  });

  HG.boot = () => HG.go('home');
})();
