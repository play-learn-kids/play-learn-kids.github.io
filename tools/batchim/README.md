# 받침놀이 만드는 도구

`ko/batchim.html`, `en/batchim.html`은 이 폴더의 파일로 만든 결과물입니다. 페이지를 직접 고치지 말고 여기서 고친 뒤 다시 만드세요.

| 파일 | 하는 일 |
|---|---|
| `build.py` | 한글놀이 페이지에서 공통 화면·놀이·녹음을 가져오고 `src/`를 더해 두 페이지를 만듭니다. 단계·낱말·문장·문구도 여기 있습니다. 이미 넣은 녹음은 지우지 않습니다. |
| `src/` | 받침놀이 전용 코드(엔진, 받침 소개, 받침 채우기, 문장 만들기, 받침 놀이터, 우리 마을, 추가 스타일) |
| `make_sounds.py` | 아직 녹음이 없는 소리를 만들어 두 페이지에 넣습니다(PC에서 실행). |
| `sounds.json` | 만들어야 할 소리 목록(`make_sounds.py --list`가 새로 씁니다) |

녹음이 없는 소리는 페이지가 기기 목소리로 대신 읽습니다. 그래서 녹음을 넣기 전에도 놀이는 돌아갑니다.

## PC에서 녹음 넣기

준비: Python 3.9 이상, ffmpeg, `pip install edge-tts`

```
git checkout claude/batchim-play
python tools/batchim/make_sounds.py --list      # 만들 소리 확인
python tools/batchim/make_sounds.py             # 만들어서 두 페이지에 넣기
```

- 한글놀이 녹음을 만들 때 쓴 목소리가 따로 있으면 같은 목소리로 맞추세요: `--ko-voice <이름> --en-voice <이름> --rate <빠르기>`
- 들어 보고 어색한 소리만 다시: `--redo 읃,윽`
- 끝나면 두 페이지를 브라우저로 열어 들어 보고 커밋·푸시합니다.

## 페이지 다시 만들기(내용을 고쳤을 때)

```
python tools/batchim/build.py .
```
