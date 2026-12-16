/* games/intro.js */
/* 새 받침 친구 소개: 받침 친구가 위에서 통 → 세 번 눌러 이름·소리 듣기 → 바탕 글자 밑에 붙어 새 글자가 되는 모습 (코 + ㅇ → 콩) */
(function () {
  'use strict';
  const NEED = 3;
  const NOTES = ['🎵', '✨', '💛', '🎶'];

  HG.registerGame({
    id: 'intro',
    kind: 'intro',
    canPlay(ctx) { return ctx.letters.length > 0; },
    start(ctx) {
      const T = HG.T;
      const letter = ctx.letter || ctx.focus.cons[0] || ctx.letters[0];
      const keys = [HG.nameKey(letter), HG.soundKey(letter)]; // 이응 → 응
      /* 짝(바탕 글자): 단계가 정해 둔 첫 낱말의 바탕(코 → 콩), 없으면 이 받침이 붙는 아무 바탕 */
      const st = ctx.stageInfo || {};
      let partner = st.pair && st.pair[letter];
      if (!partner) {
        const withJ = ctx.syllables.filter((s) => HG.jong(s) === letter);
        partner = withJ.length ? HG.base(HG.rand.pick(withJ)) : null;
      }

      let alive = true, finished = false, locked = false, taps = 0, acts = 0, hintT = null;
      const timers = new Set();
      const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms); timers.add(t); return t; };
      const cancel = (t) => { clearTimeout(t); timers.delete(t); };
      const pause = (ms) => new Promise((res) => later(res, ms));
      const still = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const once = (el, cls, ms) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); later(() => el.classList.remove(cls), ms); };
      const SIZE = { size: 'var(--g-intro-sz)' };

      const friend = HG.char(letter, SIZE);
      friend.classList.add('g-intro-friend', 'g-intro-drop');
      const mid = HG.el('span', 'g-intro-mid');
      const flash = HG.el('span', 'g-intro-flash');
      const finger = HG.el('span', 'g-intro-finger', '👆');
      const arena = HG.el('div', 'g-intro-arena', [mid, flash, friend, finger]);
      const dots = HG.el('div', 'g-intro-dots');
      for (let i = 0; i < NEED; i++) dots.append(HG.el('i'));
      const speaker = HG.el('button', 'hg-speaker g-intro-speaker', '🔊');
      speaker.type = 'button'; speaker.setAttribute('aria-label', T.listenAgain);
      ctx.root.append(arena, dots, speaker);
      const tipText = T.tips && T.tips[letter];
      if (tipText) ctx.root.append(HG.el('p', 'bc-tip', tipText));

      function clearHint() { if (hintT) { cancel(hintT); hintT = null; } finger.classList.remove('on'); }
      function armHint(ms) { clearHint(); hintT = later(showHint, ms); }
      function showHint() {
        hintT = null;
        if (locked) return;
        once(finger, 'on', 1500);
        HG.fx.bounce(friend);
        hintT = later(showHint, 4200);
      }
      function sparkle() {
        if (still()) return;
        for (let i = 0; i < 3; i++) {
          const n = HG.el('span', 'g-intro-note', HG.rand.pick(NOTES));
          n.style.setProperty('--x', (HG.rand.int(140) - 70) + '%');
          n.style.animationDelay = i * 0.08 + 's';
          arena.append(n);
          later(() => n.remove(), 1100);
        }
      }
      function react(n) {
        const kind = n % 3;
        if (kind === 1) HG.fx.bounce(friend);
        else if (kind === 2) once(friend, 'g-intro-spin', 620);
        else HG.fx.pop(friend);
        sparkle();
      }
      function finish() {
        if (finished || !alive) return;
        finished = true;
        ctx.done();
      }

      async function finale() {
        await HG.audio.seq(keys, 160);
        if (!alive) return;
        await pause(300);
        if (!partner) return finish();

        const syl = HG.addJong(partner, letter);
        const p = HG.char(partner, SIZE);
        p.classList.add('g-intro-friend', 'g-intro-partner');
        p.tabIndex = -1;
        const before = friend.getBoundingClientRect().left;
        arena.insertBefore(p, friend); // 바탕 글자가 왼쪽, 받침이 오른쪽
        const dx = before - friend.getBoundingClientRect().left;
        if (dx && friend.animate && !still()) friend.animate([{ transform: 'translate(' + dx + 'px,0)' }, { transform: 'translate(0,0)' }], { duration: 320, easing: 'ease-out' });
        HG.audio.sfx('pop');
        await pause(650);
        p.classList.remove('g-intro-partner');

        HG.fx.bounce(p);
        await HG.audio.play(partner);   // 코
        if (!alive) return;
        await pause(160);
        HG.fx.bounce(friend);
        await HG.say(letter);           // 응
        if (!alive) return;
        await pause(220);

        p.classList.add('g-intro-go'); friend.classList.add('g-intro-go');
        HG.audio.sfx('whoosh');
        await Promise.all([HG.fx.flyTo(p, mid, 380), HG.fx.flyTo(friend, mid, 380)]);
        if (!alive) return;
        p.remove(); friend.remove();
        const big = HG.char(syl, SIZE);
        big.classList.add('g-intro-big');
        big.tabIndex = -1;
        arena.append(big);
        HG.audio.sfx('merge');
        HG.fx.pop(big);
        once(flash, 'on', 600);
        await pause(420);
        HG.fx.bounce(big);
        await HG.audio.play(syl);       // 콩
        if (!alive) return;
        await pause(350);
        finish();
      }

      function tap() {
        if (!alive || locked) return;
        acts++; taps++;
        clearHint();
        react(taps);
        const d = dots.children[taps - 1];
        if (d) { d.classList.add('on'); HG.fx.pop(d); }
        HG.audio.sfx('tap');
        if (taps >= NEED) { locked = true; finale(); return; }
        HG.audio.seq(keys, 160);
        armHint(4200);
      }
      function replay() {
        if (!alive || locked) return;
        acts++;
        HG.audio.sfx('tap');
        HG.fx.bounce(friend);
        HG.audio.seq(keys, 160);
        armHint(4200);
      }
      friend.addEventListener('click', tap);
      speaker.addEventListener('click', replay);

      (async () => {
        HG.audio.sfx('whoosh');
        await pause(430);
        HG.audio.sfx('pop');
        await pause(470);
        friend.classList.remove('g-intro-drop');
        if (acts === 0 && !locked) {
          await HG.audio.play('b_new');
          if (!alive || locked) return;
        }
        if (!locked) armHint(acts === 0 ? 1500 : 4200);
      })();

      return () => {
        alive = false;
        timers.forEach(clearTimeout); timers.clear();
        friend.removeEventListener('click', tap);
        speaker.removeEventListener('click', replay);
      };
    },
  });
})();
