# 수읽기 — 무제한 게임 리뷰 체스 코치

봇과 두고, 내 게임(봇 대국 · chess.com · PGN)을 횟수 제한 없이 리뷰받는 체스 학습 PWA입니다.
Stockfish 19(WASM)가 **브라우저 안에서** 돌아가므로 서버가 없고, GitHub Pages 같은 정적 호스팅으로 배포합니다.

- 앱 소스와 실행 방법: [`app/README.md`](app/README.md)
- 기획서: [`PLAN.md`](PLAN.md) · 개편 기록: [`REDESIGN.md`](REDESIGN.md)
- 배포: `main`에 푸시하면 [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml)이 테스트 → 빌드 → Pages 배포를 합니다.

iPhone: 배포된 주소를 Safari로 열고 공유 → **홈 화면에 추가**.
