/* games/sentence.js */
/* 문장 만들기: 그림을 보고 문장을 듣고, 낱말 카드를 앞에서부터 차례로 칸에 넣는다. (큰 곰 한 마리) */
(function () {
  'use strict';

  function moveInto(el, parent, ms) {
    const a = el.getBoundingClientRect();
    parent.append(el);
    el.style.transform = '';
    const b = el.getBoundingClientRect();
    const dx = a.left - b.left, dy = a.top - b.top;
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || !el.animate || (Math.abs(dx) < 1 && Math.abs(dy) < 1)) return;
    el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1.1)' }, { transform: 'translate(0,0) scale(1)' }],
      { duration: ms || 380, easing: 'cubic-bezier(.3,1.3,.6,1)' });
  }
  const card = (w) => {
    const b = HG.el('button', 'g-sent-card');
    b.type = 'button'; b.textContent = w; b.setAttribute('aria-label', w);
    b.style.setProperty('--h', HG.hue([...w].find((c) => HG.isSyl(c)) || w));
    return b;
  };

  HG.registerGame({
    id: 'sentence',
    kind: 'sentence',
    canPlay(ctx) { return ctx.sentences.length >= 1; },
    start(ctx) {
      const T = HG.T;
      const root = ctx.root;
      let alive = true, busy = false, finished = false, idleT = 0, idleN = 0;
      let talking = false, talkP = Promise.resolve();
      function announce(keys, gap) {
        talking = true;
        const p = HG.audio.seq(keys, gap).then(() => { if (talkP === p) talking = false; });
        talkP = p;
      }
      const timers = new Set();
      const sleep = (ms) => new Promise((res) => { const t = setTimeout(() => { timers.delete(t); res(); }, ms); timers.add(t); });
      const listeners = [];
      const on = (el, fn) => { el.addEventListener('click', fn); listeners.push([el, fn]); };
      const finish = () => { if (finished || !alive) return; finished = true; clearTimeout(idleT); ctx.done(); };
      const cleanup = () => {
        alive = false;
        clearTimeout(idleT);
        timers.forEach((t) => clearTimeout(t)); timers.clear();
        listeners.forEach(([el, fn]) => el.removeEventListener('click', fn)); listeners.length = 0;
      };

      const x = ctx.pickSentence();
      if (!x) { sleep(300).then(finish); return cleanup; }
      const words = x.s.split(' ');
      let next = 0, lastSay = Promise.resolve();
      const wrongs = words.map(() => 0);

      const pic = HG.el('button', 'g-word-pic', HG.el('span', 'g-word-emoji', x.e));
      pic.type = 'button'; pic.setAttribute('aria-label', x.s);
      const speaker = HG.el('button', 'hg-speaker g-word-speaker', '🔊');
      speaker.type = 'button'; speaker.setAttribute('aria-label', T.listenAgain);
      const head = HG.el('div', 'g-word-head', [pic, speaker]);
      const slots = words.map((w) => HG.el('div', 'g-sent-slot', HG.el('span', 'g-sent-ghost', w)));
      const board = HG.el('div', 'g-sent-board', slots);
      const tray = HG.el('div', 'g-sent-tray');
      const cards = HG.rand.shuffle(words.map((w, i) => ({ w, i }))).map((o, n) => {
        const home = HG.el('div', 'g-sent-home');
        const el = card(o.w);
        el.classList.add('g-word-in');
        el.style.animationDelay = n * 70 + 'ms';
        home.append(el);
        tray.append(home);
        sleep(n * 70 + 450).then(() => { el.classList.remove('g-word-in'); el.style.animationDelay = ''; });
        return { w: o.w, el, used: false };
      });
      root.append(head, board, tray);
      slots[0].classList.add('g-sent-cur');

      function poke(keep) { if (!keep) idleN = 0; clearTimeout(idleT); idleT = setTimeout(hint, 5000); }
      function hint() {
        if (!alive || finished) return;
        if (!busy && next < words.length) {
          HG.fx.bounce(pic);
          idleN++;
          if (wrongs[next] >= 2 || idleN >= 2) { const c = cards.find((q) => !q.used && q.w === words[next]); if (c) HG.fx.bounce(c.el); }
        }
        poke(true);
      }
      function hear() {
        if (!alive || busy) return;
        poke();
        HG.fx.bounce(pic);
        HG.audio.play(x.s);
      }
      on(pic, hear);
      on(speaker, hear);

      function tapCard(c) {
        if (!alive || busy || c.used || next >= words.length) return;
        poke();
        const need = words[next];
        if (c.w !== need) {
          HG.audio.sfx('wrong');
          HG.fx.shake(c.el);
          if (!talking) HG.audio.play(c.w);
          wrongs[next]++;
          if (wrongs[next] >= 2) slots[next].classList.add('g-sent-hint');
          if (wrongs[next] >= 4) { const g = cards.find((q) => !q.used && q.w === need); if (g) g.el.classList.add('g-word-glow'); }
          return;
        }
        [...need].forEach((ch) => { if (HG.isSyl(ch) && HG.jong(ch)) ctx.mark(ch, wrongs[next] === 0); });
        c.used = true;
        cards.forEach((q) => q.el.classList.remove('g-word-glow'));
        slots[next].classList.remove('g-sent-cur', 'g-sent-hint');
        slots[next].classList.add('g-sent-full');
        moveInto(c.el, slots[next], 380);
        HG.audio.sfx('pop');
        lastSay = talking ? talkP : HG.audio.play(c.w);
        next++;
        if (next < words.length) slots[next].classList.add('g-sent-cur');
        else celebrate();
      }
      cards.forEach((c) => on(c.el, () => tapCard(c)));

      async function celebrate() {
        busy = true;
        clearTimeout(idleT);
        await Promise.race([talkP, sleep(4500)]); if (!alive) return;
        await Promise.race([lastSay, sleep(900)]); if (!alive) return;
        await sleep(280); if (!alive) return;
        for (let i = 0; i < words.length; i++) {
          const el = slots[i].querySelector('.g-sent-card');
          if (el) HG.fx.bounce(el);
          await HG.audio.play(words[i]); if (!alive) return;
          await sleep(110); if (!alive) return;
        }
        HG.audio.sfx('ding');
        pic.classList.add('g-word-dance');
        board.classList.add('g-sent-done');
        await sleep(260); if (!alive) return;
        await HG.audio.play(x.s); if (!alive) return;
        await sleep(550); if (!alive) return;
        finish();
      }

      poke();
      announce(['b_sent', x.s], 200);
      return cleanup;
    },
  });
})();
