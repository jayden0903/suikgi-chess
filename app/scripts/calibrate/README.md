# 봇 레이팅 측정·보정

봇의 레이팅 표시(400·700·1000·1300·1600·1900·2300)가 실제 사람 실력과 맞도록, 사람 대국 데이터에 맞춰 봇 설정을 정했습니다.

## 방법

1. **사람 기준선**: Lichess 공개 DB(2026-11, CC0)에서 레이팅이 비슷한 두 사람(차이 100 미만)의 래피드·클래식 대국을 레이팅 100 구간마다 최대 120판씩 뽑습니다(`extract_human.py`).
2. **같은 조건으로 분석**: 모든 국면을 Stockfish 19 lite(앱과 같은 엔진)로 깊이 12까지 분석해 선수별로 게임 정확도(앱 리뷰와 같은 공식)와 100수당 블런더(승률 15%p 이상 하락)를 구합니다(`run.ts analyze`).
3. **곡선 맞추기**: 레이팅 → 평균 정확도(선형), 레이팅 → log(블런더율)(선형)을 표본 수 가중 최소제곱으로 맞춥니다(`fit.py`).
4. **봇 측정**: 봇끼리(같은 봇) 대국을 두게 하고(`run.ts play`) 같은 방식으로 분석해, 두 지표를 사람 곡선에 역산한 값의 평균을 봇의 Lichess 레이팅으로 봅니다.
5. **chess.com 환산**: lucb3(2025) "Converting Chess.com to Lichess Ratings: A New Data-Driven Method"의 래피드↔래피드 변환식(같은 시간·같은 엔진 깊이로 수 정밀도를 맞춘 방식).
6. **보정**: 봇마다 강도 배율(temp·blunder)을 세 단계로 측정해(`solve.py`) 목표 레이팅이 되는 값을 보간하고, 다시 봇마다 128판으로 확인합니다. 이웃한 봇끼리의 맞대결(`run.ts match`)로 순서도 확인합니다.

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
