/* screens/playground.js */
/* 받침 놀이터: 정답 없는 자유 놀이. 바탕 글자 하나 + 받침 하나를 고르면 무대에서 붙는다 (고 + ㅁ → 곰). */
(function () {
  'use strict';
  const P = 's-playground-';

  HG.registerScreen('playground', {
    render(app) {
      const T = HG.T;
      let alive = true, tok = 0, selC = null, selV = null, hintT = null, helloT = null, acted = false;
      const learned = HG.progress.learned();
      const grid = HG.STAGES.reduce((a, s) => a.concat(s.jongs.filter((j) => !a.includes(j))), []);
      const knownJ = learned.jongs.length ? learned.jongs : grid.slice(0, 1);
      const keys = {};
      const waveT = [];
      const stale = (my) => !alive || my !== tok;

      const mkRow = (list, known, kind) => {
        const inner = HG.el('div', P + 'rowin');
        list.forEach((k) => {
          const b = HG.char(k);
          b.classList.add(P + 'key');
          if (!known.includes(k)) b.classList.add(P + 'dim');
          b.onclick = () => pick(kind, k);
          keys[kind + k] = b;
          inner.append(b);
        });
        return HG.el('div', P + 'row', inner);
      };
      const rowC = mkRow(HG.BASES, HG.BASES, 'c');
      const rowV = mkRow(grid, knownJ, 'v');

      const spot = HG.el('div', P + 'spot');
      const wordsBox = HG.el('div', P + 'words');
      const stage = HG.el('div', P + 'stage', [spot, wordsBox]);
      app.append(HG.topbar(T.playground), HG.el('div', P + 'wrap', [rowC, rowV, stage]));

      function nudge() {
        const pool = [];
        if (!selC || selV) pool.push(...HG.BASES.filter((k) => k !== selC).map((k) => 'c' + k));
        if (!selV || selC) pool.push(...knownJ.filter((k) => k !== selV).map((k) => 'v' + k));
        const k = pool.length ? HG.rand.pick(pool) : null;
        if (k && keys[k]) HG.fx.bounce(keys[k]);
      }
      function touch() {
        acted = true;
        clearTimeout(hintT);
        hintT = setTimeout(function again() {
          if (!alive) return;
          nudge();
          hintT = setTimeout(again, 5000);
        }, 5000);
      }
      function markSel() {
        Object.keys(keys).forEach((k) => keys[k].classList.toggle(P + 'on', k === 'c' + selC || k === 'v' + selV));
      }
      function hole(kind) {
        const h = HG.el('button', P + 'hole ' + P + 'hole-' + (kind === 'c' ? 'c' : 'c'));
        h.type = 'button';
        h.setAttribute('aria-label', kind === 'c' ? T.pickBase : T.pickJong);
        h.onclick = () => {
          touch();
          HG.audio.sfx('tap');
          const pool = kind === 'c' ? HG.BASES.map((k) => 'c' + k) : knownJ.map((k) => 'v' + k);
          pool.forEach((k, i) => waveT.push(setTimeout(() => { if (alive && keys[k]) HG.fx.bounce(keys[k]); }, i * 90)));
          HG.audio.play('b_play');
        };
        return h;
      }
      function showPair(fresh) {
        spot.innerHTML = '';
        wordsBox.innerHTML = '';
        spot.classList.remove(P + 'busy');
        const mk = (k, kind) => {
          if (!k) return hole(kind);
          const ch = HG.char(k);
          ch.onclick = () => { touch(); HG.audio.sfx('tap'); HG.fx.bounce(ch); HG.say(k); };
          return ch;
        };
        const cEl = mk(selC, 'c'), vEl = mk(selV, 'v');
        const plus = HG.el('span', P + 'plus', '+');
        spot.append(HG.el('div', P + 'pair', [cEl, plus, vEl]));
        const f = fresh === 'c' ? cEl : fresh === 'v' ? vEl : null;
        if (f) HG.fx.pop(f);
        return { cEl, vEl, plus };
      }
      function showWords(s) {
        wordsBox.innerHTML = '';
        const known = (w) => [...w.w].every((ch) => !HG.jong(ch) || learned.letters.includes(HG.jong(ch)));
        const list = HG.WORDS.filter((w) => w && w.w && w.w.includes(s));
        const sorted = list.filter(known).concat(list.filter((w) => !known(w))).slice(0, 4);
        sorted.forEach((w, i) => {
          const b = HG.el('button', P + 'word ' + P + 'fresh');
          b.type = 'button';
          b.style.setProperty('--i', i);
          b.setAttribute('aria-label', w.w);
          const txt = HG.el('span', P + 'wordtxt');
          [...w.w].forEach((ch) => txt.append(ch === s ? HG.el('em', '', ch) : ch));
          b.append(HG.el('span', P + 'wordemo', w.e || '💬'), txt);
          b.addEventListener('animationend', () => b.classList.remove(P + 'fresh'), { once: true });
          b.onclick = () => { touch(); HG.audio.sfx('tap'); HG.fx.bounce(b); HG.audio.play(w.w); };
          wordsBox.append(b);
        });
      }
      function showResult(c, v) {
        const s = HG.addJong(c, v);
        spot.innerHTML = '';
        spot.classList.remove(P + 'busy');
        const small = (k) => {
          const ch = HG.char(k);
          ch.onclick = () => { touch(); HG.audio.sfx('tap'); HG.fx.bounce(ch); HG.say(k); };
          return ch;
        };
        const recipe = HG.el('div', P + 'recipe', [small(c), HG.el('span', P + 'plus ' + P + 'plus-s', '+'), small(v)]);
        const big = HG.char(s);
        big.onclick = () => { touch(); HG.audio.sfx('pop'); HG.fx.bounce(big); HG.say(s); };
        spot.append(recipe, HG.el('div', P + 'hop', big));
        HG.fx.pop(big);
        showWords(s);
        return { s, big };
      }
      async function merge(my, fresh) {
        const c = selC, v = selV;
        const { cEl, vEl, plus } = showPair(fresh);
        spot.classList.add(P + 'busy');
        await HG.wait(140);
        if (stale(my)) return;
        HG.fx.bounce(cEl);
        await HG.audio.play(c);
        if (stale(my)) return;
        await HG.wait(110);
        if (stale(my)) return;
        HG.fx.bounce(vEl);
        await HG.say(v);
        if (stale(my)) return;
        await HG.wait(110);
        if (stale(my)) return;
        HG.audio.sfx('merge');
        await Promise.all([HG.fx.flyTo(cEl, plus, 300), HG.fx.flyTo(vEl, plus, 300)]);
        if (stale(my)) return;
        const r = showResult(c, v);
        await HG.say(r.s);
        if (stale(my)) return;
        HG.fx.bounce(r.big);
      }
      function pick(kind, k) {
        const my = ++tok;
        touch();
        HG.audio.stop();
        HG.audio.sfx('tap');
        if (kind === 'c') selC = k; else selV = k;
        markSel();
        HG.fx.bounce(keys[kind + k]);
        if (selC && selV) merge(my, kind);
        else { showPair(kind); HG.say(k); }
      }

      showPair(null);
      touch();
      acted = false;
      helloT = setTimeout(() => { if (alive && !acted) HG.audio.play('b_play'); }, 350);

      return () => {
        alive = false;
        tok++;
        clearTimeout(hintT);
        clearTimeout(helloT);
        waveT.forEach(clearTimeout);
      };
    },
  });
})();
