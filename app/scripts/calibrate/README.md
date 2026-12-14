# 봇 레이팅 측정·보정

봇의 레이팅 표시(400·700·1000·1300·1600·1900·2300)가 실제 사람 실력과 맞도록, 사람 대국 데이터에 맞춰 봇 설정을 정했습니다.

## 방법

1. **사람 기준선**: Lichess 공개 DB(2026-11, CC0)에서 레이팅이 비슷한 두 사람(차이 100 미만)의 래피드·클래식 대국을 레이팅 100 구간마다 최대 120판씩 뽑습니다(`extract_human.py`).
2. **같은 조건으로 분석**: 모든 국면을 Stockfish 19 lite(앱과 같은 엔진)로 깊이 12까지 분석해 선수별로 게임 정확도(앱 리뷰와 같은 공식)와 100수당 블런더(승률 15%p 이상 하락)를 구합니다(`run.ts analyze`).
3. **곡선 맞추기**: 레이팅 → 평균 정확도(선형), 레이팅 → log(블런더율)(선형)을 표본 수 가중 최소제곱으로 맞춥니다(`fit.py`).
4. **봇 측정**: 봇끼리(같은 봇) 대국을 두게 하고(`run.ts play`) 같은 방식으로 분석해, 두 지표를 사람 곡선에 역산한 값의 평균을 봇의 Lichess 레이팅으로 봅니다.
5. **chess.com 환산**: lucb3(2025) "Converting Chess.com to Lichess Ratings: A New Data-Driven Method"의 래피드↔래피드 변환식(같은 시간·같은 엔진 깊이로 수 정밀도를 맞춘 방식).
6. **보정**: 봇마다 강도 배율(temp·blunder)을 세 단계로 측정해(`solve.py`) 목표 레이팅이 되는 값을 보간하고, 다시 봇마다 128판으로 확인합니다. 이웃한 봇끼리의 맞대결(`run.ts match`)로 순서도 확인합니다.

## 봇 모델(2차): Maia

엔진 후보를 흔들어 고르는 1차 모델은 블런더 횟수는 사람과 맞았지만 **블런더 크기**가 달랐습니다(사람은 대부분 폰·작은 손해, 퀸급은 1000급에서도 100수당 약 1번). 그래서 지금은 대부분의 봇이 **Maia**(CSSLab, 사람 대국으로 학습한 lc0 신경망, GPL-3.0)로 수를 고릅니다.

- `scripts/maia/convert.py`: lc0 가중치(.pb.gz) → 배치 정규화를 접어 넣은 float16(`public/maia/*.bin`)
- `src/engine/maia.ts`: 순수 JS 추론(국면당 노드 약 37ms), 브라우저에서는 웹 워커로 실행
- `scripts/maia/probe.ts`: 검증. Lichess 900~1400 대국에서 Maia-1100 1순위 수 일치율 52.6%(논문 약 51%)
- 봇 설정: Maia 단계·온도·top-p, 약한 봇은 작은 손해 위주의 추가 실수, 강한 봇은 엔진 검토(`src/engine/bots.ts`)
- 측정 지표에 블런더 크기(500cp+, 800cp+) 추가(`summarize.py`)

## 현재 측정값(Maia 봇, 캐슬링 수정 뒤, chess.com 래피드 기준)

| 봇 | 표시 | 측정(여러 번의 평균, 회당 봇당 96~192판) |
|---|---|---|
| 병아리 | 400 | 378 (192판) |
| 새싹 | 700 | 713 |
| 다람쥐 | 1000 | 약 1000 (온도 0.86~0.90에서 925~1097) |
| 여우 | 1300 | 1328 |
| 늑대 | 1600 | 약 1590 |
| 독수리 | 1900 | 1937 (192판, 온도 0.52·검사 확률 0.32) |
| 용 | 2300 | 약 2260 |

같은 설정으로도 측정할 때마다 ±100~150 차이가 나므로 여러 번의 평균으로 판단합니다. 이웃한 봇끼리의 맞대결은 모두 레이팅 순서대로 이깁니다.

## 한계

- 사람 표본은 2200 위로 적어서 독수리·용(1900·2300)은 곡선을 연장한 값이라 오차가 큽니다.
- 정확도·블런더율이 같다고 실전 결과가 같다는 보장은 없습니다(사람과 직접 둔 결과로 잰 값이 아님).
- chess.com 환산식 자체도 추정입니다. 오차는 대략 ±100~150으로 봐야 합니다.

## 재현

```bash
node scripts/calibrate/build.mjs scripts/calibrate/.calib.mjs
python3 scripts/calibrate/extract_human.py part.pgn human.jsonl 120
node scripts/calibrate/.calib.mjs analyze human.jsonl human.res.jsonl 0 1   # 여러 프로세스로 나눠 실행 가능(shard, shards)
node scripts/calibrate/.calib.mjs play squirrel 16 games.jsonl
node scripts/calibrate/.calib.mjs analyze games.jsonl res.jsonl 0 1
python3 scripts/calibrate/fit.py human.res.jsonl res.jsonl
```
