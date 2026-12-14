# 수읽기 — 무제한 게임 리뷰 체스 코치

봇과 두고, 내 게임(봇 대국 · chess.com · PGN)을 횟수 제한 없이 리뷰받는 체스 학습 PWA입니다.
Stockfish 19(WASM)와 Maia 신경망이 **브라우저 안에서** 돌아가므로 서버가 없고, GitHub Pages 같은 정적 호스팅으로 배포합니다.

## 기능

- **대국**: 사람처럼 두는 봇 8종(400~2300, 최강 엔진). 봇은 Maia(사람 대국으로 학습한 신경망)로 "그 레이팅의 사람이 둘 법한 수"를 둡니다. 레이팅은 Lichess 실제 대국 데이터에 맞춰 측정했습니다([방법](app/scripts/calibrate/README.md)). 미리 두기, 실시간 코칭, 시간 제한, 상황에 맞는 생각 시간.
- **리뷰**: 수별 분류(최선·묘수·실수·블런더…), 원인(방치한 위협·무방비 기물·메이트 허용), 최선 수가 하는 일, "이대로 두면" 수순, 놓친 기회, 이번 게임의 배울 점.
- **퍼즐**: Lichess 퍼즐 4,300여 개(레이팅 퍼즐·퍼즐 러시) + 내 실수로 만든 퍼즐.
- **학습**: 강의 26개(기초·전술·메이트·엔드게임·오프닝 원칙, 일부는 Lichess 퍼즐 예제) + 오프닝 21개 수순 연습.
- **분석 보드**, **기록·통계**, 백업/복원.

## 개발

- 앱 소스와 실행 방법: [`app/README.md`](app/README.md)
- 기획서: [`PLAN.md`](PLAN.md) · 개편 기록: [`REDESIGN.md`](REDESIGN.md) · 봇 측정: [`app/scripts/calibrate/README.md`](app/scripts/calibrate/README.md)
- 배포: `main`에 푸시하면 [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml)이 테스트 → 빌드 → Pages 배포를 합니다.

iPhone: 배포된 주소를 Safari로 열고 공유 → **홈 화면에 추가**. 새 버전은 앱을 다시 열 때 자동으로 받습니다(대국 중에는 버튼으로 알림).

## 출처·라이선스

Stockfish(GPLv3) · Maia 가중치(CSSLab, GPLv3) · chess.js(BSD-2) · 기물 그림 cburnett(GPLv2+) · Lichess 퍼즐·대국 DB(CC0). chess.com과 관련 없는 독립 프로젝트입니다.
