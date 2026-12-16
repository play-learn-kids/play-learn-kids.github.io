/* games/fill.js (id: build) */
/* 받침 채우기: 들은 글자(곰)를 만들도록 바탕 글자(고) 아래 빈칸에 맞는 받침(ㅁ)을 넣는다. 한 라운드 2문제.
   한글놀이의 '글자 만들기' 화면을 그대로 쓰고, 왼쪽 칸에는 바탕 글자가 미리 들어가 있다. */
(function () {
  'use strict';
  const QUESTIONS = 2;

  function moveInto(el, parent, ms) {
    const a = el.getBoundingClientRect();
    parent.append(el);
    el.style.transition = '';
    el.style.transform = '';
    const b = el.getBoundingClientRect();
    const dx = a.left - b.left, dy = a.top - b.top;
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || !el.animate || (Math.abs(dx) < 1 && Math.abs(dy) < 1)) return;
    el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'translate(0,0)' }],
      { duration: ms || 320, easing: 'cubic-bezier(.3,1.3,.6,1)' });
  }
  /* s와 바탕이 같고 받침만 다른, 녹음 후보 안에 있는 글자들의 받침 */
  const others = (ctx, s) => {
    const b = HG.base(s), j = HG.jong(s), snd = HG.sound(s);
    return ctx.syllables.filter((x) => x !== s && HG.base(x) === b && HG.sound(x) !== snd).map(HG.jong).filter((x) => x && x !== j);
  };

  HG.registerGame({
    id: 'build',
    kind: 'build',
    canPlay(ctx) { return ctx.syllables.some((s) => others(ctx, s).length >= 1); },
    start(ctx) {
      const T = HG.T;
      const root = ctx.root;
      let alive = true, busy = true, finished = false, idleT = 0;
      let qn = 0, target = '', base = '', tj = '', wrongs = 0, friends = [], filled = null, baseEl = null;
      const timers = new Set();
      let undrag = [];
      let talking = false, talkP = Promise.resolve();
      function announce(keys, gap) {
        talking = true;
        const p = HG.audio.seq(keys, gap).then(() => { if (talkP === p) talking = false; });
        talkP = p;
      }
      const voice = (k) => { if (!talking) HG.say(k); };
      const sleep = (ms) => new Promise((res) => {
        const t = setTimeout(() => { timers.delete(t); res(); }, ms);
        timers.add(t);
      });

      const speaker = HG.el('button', 'hg-speaker g-build-speaker', '🔊');
      speaker.type = 'button'; speaker.setAttribute('aria-label', T.listenAgain);
      const ghostV = HG.el('span', 'g-build-ghost');
      const slotC = HG.el('div', 'g-build-slot g-build-slot-c bc-fixed');
      const slotV = HG.el('div', 'g-build-slot g-build-slot-v', ghostV);
      const made = HG.el('div', 'g-build-made');
      const board = HG.el('div', 'g-build-board', [slotC, HG.el('span', 'g-build-plus', '+'), slotV, made]);
      const trayV = HG.el('div', 'g-build-tray');
      const trays = HG.el('div', 'g-build-trays', [trayV]);
      root.append(speaker, board, trays);

      function poke() { clearTimeout(idleT); idleT = setTimeout(hint, 5000); }
      function hint() {
        if (!alive || finished) return;
        if (!busy) {
          HG.fx.bounce(speaker);
          if (!filled) HG.fx.bounce(slotV);
          if (wrongs >= 2) friends.forEach((f) => { if (!f.placed && f.k === tj) HG.fx.bounce(f.el); });
        }
        poke();
      }
      function onSpeaker() {
        if (!alive || busy || !target) return;
        poke();
        HG.fx.bounce(speaker);
        HG.say(target);
      }
      speaker.addEventListener('click', onSpeaker);

      function sendHome(f) {
        f.placed = false;
        if (filled === f) filled = null;
        moveInto(f.el, f.home, 300);
      }
      function place(f) {
        if (filled && filled !== f) sendHome(filled);
        filled = f;
        f.placed = true;
        f.el.classList.remove('g-build-glow');
        moveInto(f.el, slotV, 320);
        HG.audio.sfx('pop');
        voice(f.k);
        check();
      }
      function tap(f) {
        if (!alive || busy) return;
        poke();
        if (f.placed) { sendHome(f); HG.audio.sfx('tap'); voice(f.k); return; }
        place(f);
      }
      function drop(f) {
        if (!alive || busy || f.placed) return false;
        poke();
        place(f);
        return true;
      }
      function clearQuestion() {
        undrag.forEach((off) => off());
        undrag = [];
        friends.forEach((f) => f.el.remove());
        friends = [];
        trayV.textContent = ''; made.textContent = ''; slotC.textContent = '';
        board.classList.remove('g-build-fused');
        slotV.classList.remove('g-build-hint');
        filled = null;
      }

      function ask() {
        clearQuestion();
        let t = ctx.pickSyllable((s) => others(ctx, s).length >= 1);
        for (let i = 0; i < 6 && t === target; i++) t = ctx.pickSyllable((s) => others(ctx, s).length >= 1);
        target = t; base = HG.base(t); tj = HG.jong(t);
        wrongs = 0;
        ghostV.textContent = tj;
        baseEl = HG.char(base);
        baseEl.classList.add('g-build-friend');
        baseEl.onclick = () => { if (!alive || busy) return; poke(); HG.fx.bounce(baseEl); voice(base); };
        slotC.append(baseEl);
        const js = HG.rand.shuffle([tj].concat(HG.rand.sample(others(ctx, target), 2)));
        js.forEach((k, i) => {
          const home = HG.el('div', 'g-build-home g-build-home-c');
          const el = HG.char(k);
          el.classList.add('g-build-friend', 'g-build-in');
          el.style.animationDelay = i * 70 + 'ms';
          home.append(el);
          trayV.append(home);
          const f = { k, el, home, placed: false };
          friends.push(f);
          undrag.push(HG.drag(el, { targets: [slotV], onTap: () => tap(f), onDrop: () => drop(f) }));
          sleep(i * 70 + 450).then(() => { el.classList.remove('g-build-in'); el.style.animationDelay = ''; });
        });
        busy = false;
        poke();
        announce(qn === 0 ? ['b_make', target] : [target], 200);
      }

      /* 칸이 찼다: 고 + 음 → 곰 으로 합쳐 보여 주고 목표와 견준다 */
      async function check() {
        busy = true;
        clearTimeout(idleT);
        const f = filled;
        const m = HG.addJong(base, f.k), ok = HG.sound(m) === HG.sound(target);
        ctx.mark(target, ok);
        await Promise.race([talkP, sleep(4500)]); if (!alive) return;
        await sleep(420); if (!alive) return;
        HG.fx.bounce(baseEl);
        await HG.audio.play(base); if (!alive) return;
        await sleep(90); if (!alive) return;
        HG.fx.bounce(f.el);
        await HG.say(f.k); if (!alive) return;
        await sleep(120); if (!alive) return;

        const big = HG.char(m);
        big.classList.add('g-build-big');
        big.tabIndex = -1;
        made.append(big);
        board.classList.add('g-build-fused');
        HG.audio.sfx('merge');
        HG.fx.pop(big);
        await sleep(380); if (!alive) return;

        if (ok) {
          HG.audio.sfx('ding');
          HG.fx.bounce(big);
          await sleep(260); if (!alive) return;
          await HG.audio.play(m); if (!alive) return;
          await sleep(450); if (!alive) return;
          qn++;
          if (qn >= QUESTIONS) {
            if (!finished) { finished = true; clearTimeout(idleT); ctx.done(); }
          } else ask();
          return;
        }

        HG.audio.sfx('wrong');
        HG.fx.shake(big);
        await sleep(300); if (!alive) return;
        await HG.audio.seq(['build_made', m], 60); if (!alive) return;
        await sleep(300); if (!alive) return;
        made.textContent = '';
        board.classList.remove('g-build-fused');
        sendHome(f);
        wrongs++;
        if (wrongs >= 2) slotV.classList.add('g-build-hint');
        if (wrongs >= 4) friends.forEach((x) => { if (x.k === tj) x.el.classList.add('g-build-glow'); });
        await sleep(320); if (!alive) return;
        busy = false;
        poke();
        announce(['p_retry', target], 160);
      }

      ask();

      return () => {
        alive = false;
        clearTimeout(idleT);
        timers.forEach((t) => clearTimeout(t));
        timers.clear();
        undrag.forEach((off) => off());
        undrag = [];
        speaker.removeEventListener('click', onSpeaker);
      };
    },
  });
})();
