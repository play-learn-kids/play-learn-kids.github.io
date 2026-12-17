/* screens/village.js */
/* 우리 마을: 단계를 끝낼 때마다 마을에 건물이 하나씩 생긴다(12칸). '오늘의 놀이' 선물은 마을 길가에 놓인다. */
(function () {
  'use strict';
  const P = 's-village-';
  const SFX = ['pop', 'ding', 'star'];

  HG.registerScreen('village', {
    render(app, p) {
      const T = HG.T;
      let alive = true, helloT = null, n = 0;
      const cleared = HG.progress.cleared();
      const all = (HG.progress.stickers() || []).filter((s) => typeof s === 'string' && s);
      const pieces = HG.STAGES.map((s) => s.sticker);
      const count = {}, bonus = [];
      all.forEach((s) => {
        if (!(s in count)) { count[s] = 0; if (!pieces.includes(s)) bonus.push(s); }
        count[s]++;
      });
      const isDone = (i) => i < cleared || !!count[HG.STAGES[i].sticker];
      const doneN = HG.STAGES.filter((s, i) => isDone(i)).length;
      const none = doneN === 0 && bonus.length === 0;

      const wiggle = (el) => {
        if (!el.animate) return;
        try {
          el.animate([{ rotate: '0deg', scale: 1 }, { rotate: '-12deg', scale: 1.25 }, { rotate: '10deg', scale: 1.2 }, { rotate: '-5deg', scale: 1.08 }, { rotate: '0deg', scale: 1 }],
            { duration: 520, easing: 'ease-out' });
        } catch (e) { /* 무시 */ }
      };

      const sky = HG.el('div', P + 'sky', [HG.el('span', P + 'sun', '☀️'), HG.el('span', P + 'cloud', '☁️'), HG.el('span', P + 'cloud ' + P + 'cloud2', '☁️')]);
      const lots = HG.el('div', P + 'lots');
      HG.STAGES.forEach((s, i) => {
        const label = T.stageAria(i + 1, s.label);
        const done = isDone(i);
        const b = HG.el('button', P + 'lot' + (done ? ' ' + P + 'built' : ''));
        b.type = 'button';
        b.style.setProperty('--i', i);
        if (done) {
          const pic = HG.el('span', P + 'pic', s.sticker);
          b.append(pic, HG.el('span', P + 'no', String(i + 1)));
          b.setAttribute('aria-label', label);
          if (p.fresh && p.fresh === s.sticker) b.classList.add(P + 'fresh');
          b.onclick = () => { HG.audio.sfx(SFX[n++ % SFX.length]); HG.fx.bounce(b); wiggle(pic); };
        } else {
          b.append(HG.el('span', P + 'q', '?'), HG.el('span', P + 'no', String(i + 1)));
          b.setAttribute('aria-label', label + T.notYet);
          b.onclick = () => { HG.audio.sfx('tap'); HG.fx.shake(b); };
        }
        lots.append(b);
      });
      const road = HG.el('div', P + 'road');
      if (bonus.length) {
        bonus.forEach((s) => {
          const b = HG.el('button', P + 'deco', s);
          b.type = 'button'; b.setAttribute('aria-label', T.bonus);
          if (count[s] > 1) b.append(HG.el('span', P + 'n', String(count[s])));
          b.onclick = () => { HG.audio.sfx(SFX[n++ % SFX.length]); wiggle(b); };
          road.append(b);
        });
      } else road.append(HG.el('span', P + 'roadhint', '🌟 ' + T.daily));
      const scene = HG.el('div', P + 'scene', [sky, lots, road]);

      const head = HG.el('div', P + 'head', [HG.el('span', P + 'headico', '🏘️'), HG.el('span', P + 'headtxt', T.village), HG.el('span', P + 'headn', doneN + ' / ' + HG.STAGES.length)]);
      const body = HG.el('div', P + 'body', [head, scene]);
      if (none) {
        const go = HG.el('button', 'hg-btn hg-btn-main', ['▶ ', T.firstHouse]);
        go.type = 'button';
        go.onclick = () => { HG.audio.sfx('tap'); HG.go('session', { stage: Math.min(cleared, HG.STAGES.length - 1) }); };
        body.append(HG.el('div', P + 'empty', go));
      }
      app.append(HG.topbar(T.village), body);
      helloT = setTimeout(() => { if (alive) HG.audio.play(none ? 'village_empty' : 'village_hello'); }, 350);
      const fresh = lots.querySelector('.' + P + 'fresh');
      if (fresh) { HG.fx.confetti(24); HG.audio.sfx('star'); }
      return () => { alive = false; clearTimeout(helloT); };
    },
  });
})();
