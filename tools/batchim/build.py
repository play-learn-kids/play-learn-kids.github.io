#!/usr/bin/env python3
"""받침놀이(ko/batchim.html, en/batchim.html)를 한글놀이 페이지에서 조립한다.
사용: python3 build.py <repo 폴더>
- 한글놀이(ko|en/hangul.html)에서 공통 CSS, 그대로 쓰는 놀이(풍선·냠냠이·낚시·듣기·낱말), 합치기·보호자 화면(고쳐서)과 녹음(받침 없는 글자·글자 이름·공용 안내 말)을 가져온다.
- src/ 의 받침놀이 전용 코드를 더한다.
- 이미 batchim.html이 있으면 그 안의 녹음(받침 소리 등)을 지우지 않고 이어 쓴다."""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'src')
REPO = sys.argv[1] if len(sys.argv) > 1 else '.'

def rd(p): return open(p, encoding='utf8').read()

def sounds_of(html):
    m = re.search(r'window\.HG_SOUNDS=', html)
    if not m: return {}
    obj, _ = json.JSONDecoder().raw_decode(html, m.end())
    return obj

def is_syl(c): return len(c) == 1 and '가' <= c <= '힣'
def jong(c): return (ord(c) - 0xAC00) % 28 if is_syl(c) else 0

# ---------------- 단계·낱말 데이터 (두 언어 같음) ----------------
BASES = list('가고구코바사소누도다무마야지이')
PAIR = {'ㅇ': '코', 'ㄴ': '사', 'ㅁ': '고', 'ㄹ': '다', 'ㄱ': '구', 'ㅂ': '바', 'ㅅ': '오'}
def stages(lang):
    L = (lambda ko, en: ko if lang == 'ko' else en)
    S = [
        dict(label='코+ㅇ', jongs=['ㅇ'], bases=['코', '고', '바'], intro=['ㅇ'], focus=['ㅇ'], mode='meet', piece='🏠'),
        dict(label='ㅇ', jongs=[], focus=['ㅇ'], mode='letter', piece='🌳'),
        dict(label='ㄴ', jongs=['ㄴ'], intro=['ㄴ'], focus=['ㄴ'], piece='🏡'),
        dict(label='ㅁ', jongs=['ㅁ'], intro=['ㅁ'], focus=['ㅁ'], piece='🏫'),
        dict(label='ㄹ', jongs=['ㄹ'], intro=['ㄹ'], focus=['ㄹ'], piece='🏪'),
        dict(label='ㄱ', jongs=['ㄱ'], intro=['ㄱ'], focus=['ㄱ'], piece='🌷'),
        dict(label='ㅂ', jongs=['ㅂ'], intro=['ㅂ'], focus=['ㅂ'], piece='⛲'),
        dict(label=L('섞어 읽기', 'Mix'), jongs=[], mode='mix', piece='🏥'),
        dict(label=L('낱말', 'Words'), jongs=[], mode='word', piece='🚒'),
        dict(label=L('받침 채우기', 'Fill in'), jongs=[], mode='fill', piece='🎡'),
        dict(label='ㅅ ㅊ ㅌ', jongs=[], extra=['옷', '꽃', '밭', '붓', '빗'], intro=['ㅅ'], focus=['ㅅ', 'ㅊ', 'ㅌ'], piece='🌉'),
        dict(label=L('문장', 'Sentences'), jongs=[], mode='sentence', piece='🏰'),
    ]
    for s in S: s['pair'] = PAIR
    return S

WORDS = [('공', '⚽'), ('콩', '🫘'), ('가방', '🎒'), ('사탕', '🍬'), ('공주', '👸'),
         ('산', '⛰️'), ('손', '✋'), ('눈', '👀'), ('기린', '🦒'), ('우산', '☂️'),
         ('곰', '🐻'), ('사슴', '🦌'), ('엄마', '👩'),
         ('달', '🌙'), ('물', '💧'), ('발', '🦶'), ('말', '🐴'), ('별', '⭐'),
         ('국', '🍲'), ('약', '💊'), ('수박', '🍉'), ('책', '📕'),
         ('밥', '🍚'), ('집', '🏠'), ('입', '👄'), ('컵', '🥤'),
         ('공룡', '🦕'), ('양말', '🧦'), ('연필', '✏️'), ('신발', '👟'), ('사람', '🧑'), ('거북', '🐢'),
         ('옷', '👕'), ('꽃', '🌸'), ('붓', '🖌️')]
SENTENCES = [('큰 곰 한 마리', '🐻'), ('빨간 공 하나', '🔴'), ('노란 별 두 개', '⭐')]

TIPS = {
 'ko': {
  'ㅇ': '코 아래에 ㅇ을 붙이면 콩! 받침 ㅇ은 코로 "응" 하고 울려요.',
  'ㄴ': '받침 ㄴ은 혀끝을 윗잇몸에 대고 "은" 하고 끝나요. 사 + ㄴ = 산',
  'ㅁ': '받침 ㅁ은 입술을 닫고 "음" 하고 끝나요. 고 + ㅁ = 곰',
  'ㄹ': '받침 ㄹ은 혀끝을 윗잇몸에 댄 채 "을" 하고 끝나요. 다 + ㄹ = 달',
  'ㄱ': '받침 ㄱ은 목에서 소리를 딱 막아요. 숨이 터지지 않아요. 구 + ㄱ = 국',
  'ㅂ': '받침 ㅂ은 입술을 꼭 닫고 멈춰요. 숨이 터지지 않아요. 바 + ㅂ = 밥',
  'ㅅ': '받침 ㅅ·ㅊ·ㅌ은 모두 똑같이 "읃" 소리로 끝나요. 옷은 [옫], 꽃은 [꼳]으로 읽어요.',
 },
 'en': {
  'ㅇ': 'Put ㅇ under 코 and you get 콩! At the bottom, ㅇ sounds like "ng" in "sing".',
  'ㄴ': 'At the bottom, ㄴ sounds like "n". 사 + ㄴ = 산 (san, mountain).',
  'ㅁ': 'At the bottom, ㅁ sounds like "m": close your lips. 고 + ㅁ = 곰 (gom, bear).',
  'ㄹ': 'At the bottom, ㄹ is a clear "l", like in "ball". 다 + ㄹ = 달 (dal, moon).',
  'ㄱ': 'At the bottom, ㄱ is a "k" you never let go: stop the sound in your throat, no puff of air. 구 + ㄱ = 국 (guk, soup).',
  'ㅂ': 'At the bottom, ㅂ is a "p" you never let go: close your lips and stop, no puff. 바 + ㅂ = 밥 (bap, rice).',
  'ㅅ': 'At the bottom, ㅅ, ㅊ and ㅌ all end the same way, like a "t" you never let go. 옷 (clothes) sounds like 옫 (ot).',
 },
}

TEXT = {
 'ko': dict(title='받침놀이', home='처음 화면', homeBtn='🏠 처음으로', next='다음 ▶', again='한 번 더 ▶', great='참 잘했어요!',
            newPiece='마을에 새 건물이 생겼어요!', village='우리 마을', daily='오늘의 놀이', playground='받침 놀이터',
            locked=' 잠김', otherGames='← 다른 놀이', parent='보호자', noGames='아직 놀이가 없어요.', listenAgain='다시 듣기',
            pickBase='글자', pickJong='받침', notYet=' 아직 안 지었어요', bonus='선물', firstHouse='첫 집 짓기'),
 'en': dict(title='Batchim Play', home='Home', homeBtn='🏠 Home', next='Next ▶', again='Again ▶', great='Great job!',
            newPiece='A new building for your village!', village='My Village', daily='Daily Mix', playground='Playground',
            locked=' (locked)', otherGames='← Other games', parent='Grown-ups', noGames='No games yet.', listenAgain='Listen again',
            pickBase='Letter', pickJong='Batchim', notYet=' (not built yet)', bonus='Gift', firstHouse='Build the first house'),
}
STAGE_ARIA = {'ko': "(n, l) => n + '단계 ' + l", 'en': "(n, l) => 'Stage ' + n + ': ' + l"}

SAY = {
 'ko': dict(b_hello='받침놀이에 온 걸 환영해!', b_new='새 받침 친구를 만나 볼까?', b_meet='두 친구를 붙여 봐!',
            b_merge='받침이 붙으면 소리가 달라져!', b_make='빈칸에 맞는 받침을 넣어 봐!', b_sent='그림을 보고 문장을 만들어 봐!',
            b_play='글자를 골라 받침을 붙여 봐!', village_hello='우리 마을이야! 놀이를 하면 마을이 커져!',
            village_empty='놀이를 하면 마을에 집이 생겨!', b_clear='참 잘했어! 마을이 커졌어!'),
 'en': dict(b_hello='Welcome to Batchim Play!', b_new="Let's meet a new batchim friend!", b_meet='Put the two friends together!',
            b_merge='Add a batchim and the sound changes!', b_make='Put the right batchim in the empty spot!',
            b_sent='Look at the picture and build the sentence!', b_play='Pick a letter and add a batchim!',
            village_hello='This is your village! Play to make it grow!', village_empty='Play a game to build your first house!',
            b_clear='Great job! Your village grew!'),
}
REUSED_PROMPTS = ['p_good1', 'p_good2', 'p_good3', 'p_good4', 'p_retry', 'p_find', 'p_word',
                  'balloon_go', 'build_made', 'feed_hungry', 'feed_more']
NAMES = ['기역', '니은', '디귿', '리을', '미음', '비읍', '시옷', '이응', '지읒', '치읓', '키읔', '티읕', '피읖', '히읗']

# ---------------- 보호자 화면 고치기 ----------------
PARENT = {
 'ko': dict(
  progress=r"""  /* ---------- ① 진도 ---------- */
  function progressCard() {
    const total = HG.STAGES.length;
    const cleared = Math.max(0, Math.min(total, num(HG.progress.cleared())));
    const bar = el('div', 's-parent-prog', el('i'));
    bar.firstChild.style.width = (cleared / total) * 100 + '%';
    const kids = [
      el('div', 's-parent-big', [String(cleared), el('small', '', ' / ' + total + ' 단계')]),
      bar,
    ];
    if (cleared > 0) {
      const un = HG.unlocked(cleared - 1);
      kids.push(el('div', 's-parent-line', [el('span', 's-parent-tag', '받침 ' + un.letters.length), el('span', 's-parent-letters', un.letters.join(' ') || '-')]));
    } else {
      kids.push(el('p', 's-parent-dim', '아직 끝낸 단계가 없어요. 첫 단계는 코 + ㅇ = 콩입니다.'));
    }
    return card('진도', kids);
  }

""",
  heat=r"""  function heatCard() {
    const keys = HG.STAGES.reduce((a, s) => a.concat(s.jongs, s.focus).filter((k, i, all) => all.indexOf(k) === i), []);
    return card('받침별 익힘', [
      el('div', 's-parent-heat cons', keys.map(heatCell)),
      el('p', 's-parent-dim', '숫자는 정답률(%). 색이 진할수록 잘 아는 받침, 빈 칸은 아직 기록이 없어요.'),
    ]);
  }

""",
  help=r"""  /* ---------- ⑥ 도움말 ---------- */
  function helpCard() {
    const ul = el('ul', 's-parent-help');
    [
      '한글놀이에서 자음·모음을 웬만큼 읽은 뒤에 시작하면 좋아요.',
      '받침은 소리 7개로 끝나요(ㄱ ㄴ ㄷ ㄹ ㅁ ㅂ ㅇ). ㅅ·ㅈ·ㅊ·ㅌ·ㅎ 받침은 모두 [ㄷ] 소리예요(옷 → [옫]).',
      '받침이 있는 말 뒤에 모음이 오면 소리가 넘어가요(옷이 → [오시]). 그래서 문장은 넘어가지 않는 말로만 골랐어요.',
      '하루 10분쯤이면 충분해요. 아이가 틀려도 고쳐 주지 말고 나오는 소리를 같이 따라 말해 주세요.',
      '홈 화면에 추가: 크롬 메뉴(⋮) → "홈 화면에 추가". 아이폰은 사파리 공유 단추 → "홈 화면에 추가".',
    ].forEach((t) => ul.append(el('li', '', t)));
    return card('도움말', ul);
  }
"""),
 'en': dict(
  progress=r"""  /* ---------- ① 진도 ---------- */
  function progressCard() {
    const total = HG.STAGES.length;
    const cleared = Math.max(0, Math.min(total, num(HG.progress.cleared())));
    const bar = el('div', 's-parent-prog', el('i'));
    bar.firstChild.style.width = (cleared / total) * 100 + '%';
    const kids = [
      el('div', 's-parent-big', [String(cleared), el('small', '', ' / ' + total + ' stages')]),
      bar,
    ];
    if (cleared > 0) {
      const un = HG.unlocked(cleared - 1);
      kids.push(el('div', 's-parent-line', [el('span', 's-parent-tag', 'Batchim ' + un.letters.length), el('span', 's-parent-letters', un.letters.map((k) => k + '\u2060(' + ({ 'ㅇ': 'ng', 'ㄴ': 'n', 'ㅁ': 'm', 'ㄹ': 'l', 'ㄱ': 'k', 'ㅂ': 'p', 'ㅅ': 't', 'ㅊ': 't', 'ㅌ': 't' }[k] || '') + ')').join(' ') || '-')]));
    } else {
      kids.push(el('p', 's-parent-dim', 'No stages finished yet. Stage 1 is 코 + ㅇ = 콩 (kong).'));
    }
    return card('Progress', kids);
  }

""",
  heat=r"""  function heatCard() {
    const keys = HG.STAGES.reduce((a, s) => a.concat(s.jongs, s.focus).filter((k, i, all) => all.indexOf(k) === i), []);
    return card('Batchim by batchim', [
      el('div', 's-parent-heat cons', keys.map(heatCell)),
      el('p', 's-parent-dim', 'Numbers show % right. Darker green = knows it well. Empty boxes = not tried yet.'),
    ]);
  }

""",
  help=r"""  /* ---------- ⑥ 도움말 ---------- */
  function helpCard() {
    const ul = el('ul', 's-parent-help');
    [
      'Start once your child reads most consonants and vowels in Hangul Play.',
      'A batchim is the consonant at the bottom of a block. It always ends the sound: 코 (ko) + ㅇ = 콩 (kong).',
      'Only 7 end sounds exist. ㄱ, ㄷ and ㅂ at the bottom are "k", "t" and "p" you never let go: stop the sound with no puff of air. ㅅ, ㅈ, ㅊ, ㅌ and ㅎ all end like ㄷ (옷 sounds like 옫).',
      'Before a vowel the batchim moves over (옷이 sounds like 오시). The sentences here avoid that on purpose.',
      'About 10 minutes a day is plenty. Don\'t correct mistakes. Just say the sounds out loud together.',
      'Add to home screen: Chrome menu (⋮) → "Add to Home screen". On iPhone: Safari Share button → "Add to Home Screen".',
    ].forEach((t) => ul.append(el('li', '', t)));
    return card('Tips', ul);
  }
"""),
}

def cut(text, start, end):
    a = text.index(start); b = text.index(end, a)
    return a, b

def patch_parent(js, lang):
    P = PARENT[lang]
    a, b = cut(js, '  /* ---------- ① 진도', '  /* ---------- ② 최근 7일')
    js = js[:a] + P['progress'] + js[b:]
    a = js.index('  function heatCard()'); b = js.index('  /* ---------- ④ 어려워하는 글자')
    js = js[:a] + P['heat'] + js[b:]
    a, b = cut(js, '  /* ---------- ⑥ 도움말', "  HG.registerScreen('parent'")
    js = js[:a] + P['help'] + '\n' + js[b:]
    js = js.replace('진도·스티커·기록', '진도·마을·기록').replace('progress, stickers, records', 'progress, village, records')
    return js

def patch_merge(js):
    for old, new in [('const pair = HG.split(targets[idx]);', 'const pair = [HG.base(targets[idx]), HG.jong(targets[idx])];'),
                     ('pair = HG.split(syl);', 'pair = [HG.base(syl), HG.jong(syl)];'),
                     ("'p_meet'", "'b_meet'"), ("'p_merge'", "'b_merge'")]:
        assert old in js, old
        js = js.replace(old, new)
    return js

def module(js_all, name):
    m = re.search(r'^/\* ' + re.escape(name) + r' \*/$', js_all, re.M)
    nxt = re.search(r'^/\* (games|screens)/[\w.]+ \*/$|^HG\.boot\(\);', js_all[m.end():], re.M)
    return js_all[m.start(): m.end() + nxt.start()].rstrip() + '\n'

def needed_keys(lang):
    """녹음이 필요한 모든 소리 (도구 목록용)"""
    keys = {}
    def add(k, text=None, l='ko'): keys.setdefault(k, {'key': k, 'text': text or k, 'lang': l})
    st = stages(lang)
    jongs = [j for s in st for j in s['jongs']]
    for b in BASES:
        add(b)
        for j in jongs:
            p = ord(b) - 0xAC00
            add(chr(0xAC00 + (p // 28) * 28 + ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'].index(j)))
    for s in st:
        for x in s.get('extra', []): add(x)
    for w, _ in WORDS:
        add(w)
        for c in w: add(c)
    for s, _ in SENTENCES:
        add(s)
        for w in s.split(' '): add(w)
    for k in list(keys):  # 받침 글자의 바탕 글자(꽃 → 꼬)도 읽는다
        if is_syl(k) and jong(k): add(chr(0xAC00 + (ord(k) - 0xAC00) // 28 * 28))
    for k in ['응', '은', '음', '을', '윽', '읍', '읃']: add(k)
    for n in ['이응', '니은', '미음', '리을', '기역', '비읍', '시옷', '치읓', '티읕']: add(n)
    for k, t in SAY[lang].items(): add(k, t, lang)
    return keys

def build(lang):
    src_html = rd(os.path.join(REPO, lang, 'hangul.html'))
    out_path = os.path.join(REPO, lang, 'batchim.html')
    old_sounds = sounds_of(rd(out_path)) if os.path.exists(out_path) else {}
    hs = sounds_of(src_html)
    # 받침놀이에 쓰는 한글놀이 녹음: 받침 없는 글자 전부(헷갈리기 보기용), 글자 이름, 공용 안내 말
    snd = {k: v for k, v in hs.items() if (is_syl(k) and not jong(k)) or k in NAMES or k in REUSED_PROMPTS}
    snd.update(old_sounds)  # PC에서 만든 녹음이 이미 들어 있으면 그대로 둔다

    head_end = src_html.index('<style>', src_html.index('<link rel="stylesheet"'))
    head = src_html[:head_end]
    head = re.sub(r'<title>[^<]*</title>', '<title>' + TEXT[lang]['title'] + '</title>', head)
    css_end = src_html.index('</style>', head_end)
    css = src_html[head_end:css_end] + '\n' + rd(os.path.join(SRC, 'extra.css')) + '</style>\n'

    js_start = src_html.index('<script>\n', src_html.index('window.HG_SOUNDS='))
    js_all = src_html[js_start + len('<script>\n'): src_html.rindex('</script>')]
    reused = ''.join(module(js_all, 'games/' + g + '.js') for g in ['balloon', 'feed', 'fishing', 'listen', 'word'])
    merge = patch_merge(module(js_all, 'games/merge.js'))
    parent = patch_parent(module(js_all, 'screens/parent.js'), lang)
    own = ''.join(rd(os.path.join(SRC, f)) + '\n' for f in ['core.js', 'intro.js', 'fill.js', 'sentence.js'])
    own2 = ''.join(rd(os.path.join(SRC, f)) + '\n' for f in ['playground.js', 'village.js'])

    T = dict(TEXT[lang]); T['tips'] = TIPS[lang]
    text_js = 'window.BC_TEXT=' + json.dumps(T, ensure_ascii=False)[:-1] + ',"stageAria":' + STAGE_ARIA[lang] + '};'
    data = ('<script>window.HG_WORDS=' + json.dumps([{'w': w, 'e': e} for w, e in WORDS], ensure_ascii=False)
            + ';window.HG_SENTENCES=' + json.dumps([{'s': s, 'e': e} for s, e in SENTENCES], ensure_ascii=False)
            + ';window.BC_STAGES=' + json.dumps(stages(lang), ensure_ascii=False)
            + ';window.BC_BASES=' + json.dumps(BASES, ensure_ascii=False)
            + ';window.BC_STORE_KEY=' + json.dumps('batchim-nori-v1' if lang == 'ko' else 'batchim-nori-en-v1')
            + ';' + text_js
            + 'window.BC_SAY=' + json.dumps(SAY[lang], ensure_ascii=False)
            + ';window.HG_SOUNDS=' + json.dumps(snd, ensure_ascii=False, separators=(',', ':')) + ';</script>\n')
    body = ('<div id="app" class="hg-app"></div>\n' + data + '<script>\n' + own + reused + merge + parent + own2
            + '\nHG.boot();\n</script>\n\n</body></html>\n')
    open(out_path, 'w', encoding='utf8').write(head + css + body)
    missing = [k for k in needed_keys(lang) if k not in snd]
    print(lang, 'written', out_path, round(os.path.getsize(out_path) / 1024), 'KB; recordings missing:', len(missing))
    return missing

if __name__ == '__main__':
    for lang in ['ko', 'en']:
        build(lang)
