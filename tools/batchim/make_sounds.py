#!/usr/bin/env python3
"""받침놀이 녹음 만들기 (PC에서 한 번 실행).

하는 일
1. build.py가 정한 '필요한 소리' 가운데 ko/batchim.html, en/batchim.html에 아직 녹음이 없는 것을 찾는다.
   (글자·낱말·문장·받침 소리는 한국어 목소리, 안내 말은 그 페이지 언어의 목소리)
2. edge-tts로 읽게 하고, ffmpeg로 한글놀이와 같은 형식(AAC, 24 kHz, 모노, 64 kb/s, m4a)으로 바꾼다.
3. base64로 바꿔 각 페이지의 window.HG_SOUNDS에 넣는다. 이미 있는 녹음은 건드리지 않는다.

준비: Python 3.9+, ffmpeg(명령줄), pip install edge-tts
사용 예:
  python tools/batchim/make_sounds.py --list            # 무엇을 만들지 sounds.json에 적기만
  python tools/batchim/make_sounds.py                   # 만들어서 두 페이지에 넣기
  python tools/batchim/make_sounds.py --ko-voice ko-KR-SunHiNeural --en-voice en-US-AnaNeural --rate +0%
  python tools/batchim/make_sounds.py --redo 응,은       # 마음에 안 드는 소리만 다시
목소리는 한글놀이 녹음과 같은 것을 쓰는 것이 좋다(같은 목소리여야 아이가 헷갈리지 않는다).
"""
import argparse, asyncio, base64, importlib.util, json, os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))

def load_build():
    spec = importlib.util.spec_from_file_location('batchim_build', os.path.join(HERE, 'build.py'))
    m = importlib.util.module_from_spec(spec)
    argv = sys.argv; sys.argv = [argv[0], REPO]
    try: spec.loader.exec_module(m)
    finally: sys.argv = argv
    return m

def page(lang): return os.path.join(REPO, lang, 'batchim.html')

def todo(b, redo):
    """언어별로 만들 소리: {lang: [(key, text, voice_lang)]}"""
    out = {}
    for lang in ['ko', 'en']:
        have = b.sounds_of(open(page(lang), encoding='utf8').read())
        items = []
        for k, v in b.needed_keys(lang).items():
            if k in have and k not in redo: continue
            items.append((k, v['text'], 'en' if (lang == 'en' and k in b.SAY['en']) else 'ko'))
        out[lang] = items
    return out

async def tts(text, voice, rate, path):
    import edge_tts
    await edge_tts.Communicate(text, voice, rate=rate).save(path)

def to_m4a(src, dst):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-ac', '1', '-ar', '24000',
                    '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', dst], check=True)

def put_sounds(lang, new):
    p = page(lang)
    html = open(p, encoding='utf8').read()
    m = re.search(r'window\.HG_SOUNDS=', html)
    obj, end = json.JSONDecoder().raw_decode(html, m.end())
    obj.update(new)
    html = html[:m.end()] + json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + html[end:]
    open(p, 'w', encoding='utf8').write(html)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ko-voice', default='ko-KR-SunHiNeural')
    ap.add_argument('--en-voice', default='en-US-AnaNeural')
    ap.add_argument('--rate', default='-10%', help='말 빠르기, 예: -10%%, +0%%')
    ap.add_argument('--list', action='store_true', help='만들지 않고 목록만 sounds.json에 적기')
    ap.add_argument('--redo', default='', help='이미 있어도 다시 만들 소리, 쉼표로 구분')
    a = ap.parse_args()
    b = load_build()
    redo = set(x for x in a.redo.split(',') if x)
    work = todo(b, redo)
    listing = {lang: [{'key': k, 'text': t, 'voice': vl} for k, t, vl in items] for lang, items in work.items()}
    json.dump(listing, open(os.path.join(HERE, 'sounds.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print('만들 소리: ko', len(work['ko']), '개, en', len(work['en']), '개 (목록: tools/batchim/sounds.json)')
    if a.list: return
    if not shutil.which('ffmpeg'): sys.exit('ffmpeg가 없습니다. 먼저 설치해 주세요.')
    cache = {}  # (text, voice) → base64, 두 페이지에 같은 한국어 소리를 한 번만 만든다
    tmp = tempfile.mkdtemp()
    for lang, items in work.items():
        new = {}
        for i, (k, text, vl) in enumerate(items, 1):
            voice = a.en_voice if vl == 'en' else a.ko_voice
            if (text, voice) not in cache:
                mp3, m4a = os.path.join(tmp, 'a.mp3'), os.path.join(tmp, 'a.m4a')
                for attempt in range(3):
                    try:
                        asyncio.run(tts(text, voice, a.rate, mp3)); break
                    except Exception as e:
                        if attempt == 2: raise
                        print('  다시 시도:', k, e)
                to_m4a(mp3, m4a)
                cache[(text, voice)] = base64.b64encode(open(m4a, 'rb').read()).decode()
            new[k] = cache[(text, voice)]
            print(f'  [{lang}] {i}/{len(items)} {k}')
        put_sounds(lang, new)
        print(lang, '페이지에', len(new), '개 넣음')
    shutil.rmtree(tmp, ignore_errors=True)
    print('끝. 브라우저에서 ko/batchim.html, en/batchim.html을 열어 소리를 들어 보세요.')

if __name__ == '__main__':
    main()
