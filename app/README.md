# 수읽기 — 무제한 게임 리뷰 체스 코치 (PWA)

봇과 대국하고, 내 게임(봇 대국 / chess.com / PGN)을 **횟수 제한 없이** 리뷰받는 체스 학습 앱입니다.
분석 엔진(Stockfish 19 WASM)이 브라우저 안에서 돌기 때문에 서버가 필요 없고, 설치 후에는 오프라인에서도 동작합니다.

## 실행

```bash
npm install
npm run dev        # 개발 서버 http://localhost:5173
npm run build      # dist/ 에 배포용 정적 파일 생성(아이콘 생성 포함)
npm run preview    # 빌드 결과 확인 http://localhost:4173
npm run typecheck
npm test           # Vitest 약 190개(유틸·분류·엔진 큐·저장소·보드·Maia·강의/오프닝 검증·실제 엔진 리뷰)
```

## iPhone(Safari)에 앱으로 설치하기

iOS에서 서비스워커(오프라인/설치)는 **HTTPS**에서만 동작합니다. `dist/` 폴더를 아무 정적 호스팅에 올리세요.

- **Netlify Drop**: https://app.netlify.com/drop 에 `dist` 폴더를 끌어다 놓기
- **Cloudflare Pages / Vercel**: 빌드 명령 `npm run build`, 출력 폴더 `dist`
- **GitHub Pages**: `dist` 내용을 `gh-pages` 브랜치에 푸시(상대 경로 빌드라 하위 경로에서도 동작)

배포한 주소를 iPhone **Safari**로 열고 → 공유(□↑) → **홈 화면에 추가**.

## 구조

| 경로 | 역할 |
|---|---|
| `src/engine/stockfish.ts` | Stockfish Worker 래퍼(우선순위 큐 + 선점, 태그 취소, 장애 시 재시작, 평가값 백 기준 정규화). Worker 팩토리 주입으로 테스트 가능 |
| `src/engine/bots.ts` | 봇 8종(약 400~최강). Maia 정책으로 사람처럼 수 선택(온도·top-p, 약한 봇은 작은 실수 추가, 강한 봇은 엔진 검토), Maia를 못 쓰면 엔진 모델 |
| `src/engine/maia.ts`, `maia.worker.ts`, `maiaRunner.ts` | Maia(lc0 SE 정책망) 순수 JS 추론, 112평면 입력 인코딩, 웹 워커 실행 |
| `src/engine/humanize.ts` | 사람다운 생각 시간, 겉보기 자연스러움 점수 |
| `src/play/useBotGame.ts` | 대국 규칙·비동기 처리 훅(봇 수, 시계, 무르기, 힌트, 실시간 코칭). 늦게 온 결과는 게임·포지션이 같을 때만 반영 |
| `src/review/analyzeGame.ts` | 리뷰: `analyzePositions`(엔진) → `verifyBigDrops`(승률이 크게 떨어진 수의 앞뒤 국면을 깊이 max(설정+6, 16)으로 재확인) → `buildReview`(순수 함수: 분류·원인 태그·설명·요약) |
| `src/review/classify.ts` | 분류 경계·종료 포지션 평가의 단일 출처 |
| `src/review/attempt.ts` | "이 수가 얼마나 좋은가" 판정(실시간 코칭·다시 두기·퍼즐 공용) |
| `src/review/coach.ts` | 규칙 기반 한국어 코치(수별 설명, 게임 요약, 배울 점) |
| `src/review/purpose.ts` | 수의 목적을 말로(피하기·지키기·공짜·되잡기·포크·체크 대응·위협 미리 막기…), 두기 직전 위협 탐지 |
| `src/review/openings.ts` | 오프닝 사전(FEN 기준, 트랜스포지션 인식) |
| `src/chess/Board.tsx` | 보드(탭/드래그, 합법수, 이동 애니메이션, 화살표, 분류 배지, 승격 선택) |
| `src/screens/*` | 대국 / 퍼즐(레이팅·러시·내 실수) / 학습(강의·오프닝, `learn/`) / 리뷰(`review/`) / 분석 / 기록·설정 |
| `src/learn/*` | 강의(직접 작성 + Lichess 퍼즐 예제, `scripts/learn`), 오프닝 수순·아이디어 |
| `src/pwa.ts` | 서비스워커 등록·업데이트(대국·리뷰 분석·퍼즐 러시 중엔 새로고침하지 않고 '새 버전' 버튼만) |
| `scripts/calibrate`, `scripts/maia` | 봇 레이팅 측정(사람 대국 데이터), Maia 가중치 변환·검증 |
| `src/store/db.ts` | IndexedDB(게임·리뷰·퍼즐) — 모든 목록 쓰기는 원자적 `update()` |
| `src/stats/computeStats.ts` | 누적 통계(순수 함수) |
| `src/ui/*` | SVG 아이콘, 기물 메달 아바타, 플레이어 바, 평가 막대·그래프, 불러오기 패널 |
| `tests/*` | Vitest 테스트 |

## 수 분류 기준

기대 점수(승률, 0~1) 손실: 최선 0 · 훌륭함 <0.02 · 좋음 <0.05 · 부정확 <0.10 · 실수 <0.20 · 블런더 ≥0.20.
묘수 = 손실이 거의 없는 기물 희생(이미 완승인 상황은 제외), 좋은 발견 = 유일한 수 또는 승부를 바꾼 수,
놓침 = 상대 실수로 생긴 기회를 날린 수, 정석 = 오프닝 사전 수순. 상대에게 메이트를 허용한 수는 블런더로 표시합니다.

## 라이선스 고지

- Stockfish 19 / stockfish.js: GPLv3 (`public/engine/STOCKFISH-LICENSE.txt`)
- chess.js: BSD-2-Clause
- 기물 그림: Colin M.L. Burnett (GPLv2+ / BSD / GFDL)
- Maia 가중치(`public/maia/`): [CSSLab/maia-chess](https://github.com/CSSLab/maia-chess), GPLv3
- 봇 측정용 사람 대국: Lichess 공개 대국 DB(CC0, 2026-11 일부) — 저장소에는 포함하지 않음
- 레이팅 퍼즐: [Lichess 퍼즐 데이터베이스](https://database.lichess.org/#puzzles) (CC0) — 품질 기준(평가 편차 ≤90, 인기 ≥85, 풀이 ≥300회)으로 레이팅 400~2800 구간별 4,348문제를 골라 `public/puzzles/tactics.json`에 포함
- chess.com과 무관한 독립 프로젝트입니다. chess.com 게임은 공개 API(api.chess.com/pub)로 가져옵니다.
