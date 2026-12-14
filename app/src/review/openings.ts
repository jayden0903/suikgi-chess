// 주요 오프닝 사전. 수순 끝 포지션 → 이름, 수순 중간 포지션 → "정석(Book)" 판정.
// 같은 포지션에 다른 수순으로 도달해도(트랜스포지션) 인식되도록 FEN 기준으로 비교합니다.
import { Chess } from 'chess.js';

const RAW: [string, string][] = [
  // 1. e4
  ['킹스 폰 오프닝', 'e4'],
  ['킹스 폰 게임', 'e4 e5'],
  ['킹스 나이트 오프닝', 'e4 e5 Nf3'],
  ['킹스 나이트 오프닝: 노멀', 'e4 e5 Nf3 Nc6'],
  ['페트로프 디펜스', 'e4 e5 Nf3 Nf6'],
  ['페트로프 디펜스: 클래시컬', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4'],
  ['필리도르 디펜스', 'e4 e5 Nf3 d6'],
  ['엘리펀트 갬빗', 'e4 e5 Nf3 d5'],
  ['라트비안 갬빗', 'e4 e5 Nf3 f5'],
  ['다미아노 디펜스', 'e4 e5 Nf3 f6'],
  ['루이 로페즈', 'e4 e5 Nf3 Nc6 Bb5'],
  ['루이 로페즈: 모피 디펜스', 'e4 e5 Nf3 Nc6 Bb5 a6'],
  ['루이 로페즈: 모피 디펜스', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6'],
  ['루이 로페즈: 클로즈드', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7'],
  ['루이 로페즈: 클로즈드', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O'],
  ['루이 로페즈: 익스체인지', 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6'],
  ['루이 로페즈: 베를린 디펜스', 'e4 e5 Nf3 Nc6 Bb5 Nf6'],
  ['루이 로페즈: 베를린 디펜스', 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4'],
  ['이탈리안 게임', 'e4 e5 Nf3 Nc6 Bc4'],
  ['이탈리안 게임: 지우오코 피아노', 'e4 e5 Nf3 Nc6 Bc4 Bc5'],
  ['이탈리안 게임: 지우오코 피아니시모', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3'],
  ['이탈리안 게임: 지우오코 피아니시모', 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 c3'],
  ['이탈리안 게임: 메인 라인', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4'],
  ['에반스 갬빗', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4'],
  ['투 나이츠 디펜스', 'e4 e5 Nf3 Nc6 Bc4 Nf6'],
  ['투 나이츠 디펜스: 나이트 어택', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5'],
  ['투 나이츠 디펜스: 메인 라인', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5'],
  ['투 나이츠 디펜스: 프라이드 리버 어택', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7'],
  ['투 나이츠 디펜스: 트랙슬러', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 Bc5'],
  ['투 나이츠 디펜스: 모던', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3'],
  ['헝가리안 디펜스', 'e4 e5 Nf3 Nc6 Bc4 Be7'],
  ['스카치 게임', 'e4 e5 Nf3 Nc6 d4'],
  ['스카치 게임', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4'],
  ['스카치 갬빗', 'e4 e5 Nf3 Nc6 d4 exd4 Bc4'],
  ['스리 나이츠 게임', 'e4 e5 Nf3 Nc6 Nc3'],
  ['포 나이츠 게임', 'e4 e5 Nf3 Nc6 Nc3 Nf6'],
  ['포 나이츠 게임: 스페니시', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5'],
  ['포 나이츠 게임: 스카치', 'e4 e5 Nf3 Nc6 Nc3 Nf6 d4'],
  ['폰치아니 오프닝', 'e4 e5 Nf3 Nc6 c3'],
  ['비엔나 게임', 'e4 e5 Nc3'],
  ['비엔나 게임', 'e4 e5 Nc3 Nf6'],
  ['비엔나 갬빗', 'e4 e5 Nc3 Nf6 f4'],
  ['비엔나 게임: 맥스 랑게', 'e4 e5 Nc3 Nc6'],
  ['킹스 갬빗', 'e4 e5 f4'],
  ['킹스 갬빗 수락', 'e4 e5 f4 exf4'],
  ['킹스 갬빗 거절', 'e4 e5 f4 Bc5'],
  ['비숍스 오프닝', 'e4 e5 Bc4'],
  ['비숍스 오프닝', 'e4 e5 Bc4 Nf6'],
  ['센터 게임', 'e4 e5 d4 exd4 Qxd4'],
  ['데니시 갬빗', 'e4 e5 d4 exd4 c3'],
  ['퀸 조기 출격(웨이워드 퀸)', 'e4 e5 Qh5'],
  ['퀸 조기 출격(웨이워드 퀸)', 'e4 e5 Qh5 Nc6'],
  ['나폴레옹 어택', 'e4 e5 Qf3'],
  ['시실리안 디펜스', 'e4 c5'],
  ['시실리안 디펜스', 'e4 c5 Nf3'],
  ['시실리안 디펜스', 'e4 c5 Nf3 d6'],
  ['시실리안 디펜스: 오픈', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3'],
  ['시실리안 디펜스: 나이도르프', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'],
  ['시실리안 디펜스: 드래곤', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6'],
  ['시실리안 디펜스: 클래시컬', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6'],
  ['시실리안 디펜스: 스헤베닝언', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6'],
  ['시실리안 디펜스: 모스크바', 'e4 c5 Nf3 d6 Bb5+'],
  ['시실리안 디펜스: 올드', 'e4 c5 Nf3 Nc6'],
  ['시실리안 디펜스: 로솔리모', 'e4 c5 Nf3 Nc6 Bb5'],
  ['시실리안 디펜스: 오픈', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4'],
  ['시실리안 디펜스: 스베시니코프', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5'],
  ['시실리안 디펜스: 가속 드래곤', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6'],
  ['시실리안 디펜스: 프렌치 변형', 'e4 c5 Nf3 e6'],
  ['시실리안 디펜스: 타이마노프', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6'],
  ['시실리안 디펜스: 칸', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6'],
  ['시실리안 디펜스: 알라핀', 'e4 c5 c3'],
  ['시실리안 디펜스: 클로즈드', 'e4 c5 Nc3'],
  ['시실리안 디펜스: 그랑프리 어택', 'e4 c5 f4'],
  ['시실리안 디펜스: 스미스-모라 갬빗', 'e4 c5 d4 cxd4 c3'],
  ['프렌치 디펜스', 'e4 e6'],
  ['프렌치 디펜스', 'e4 e6 d4 d5'],
  ['프렌치 디펜스: 어드밴스', 'e4 e6 d4 d5 e5'],
  ['프렌치 디펜스: 어드밴스', 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3'],
  ['프렌치 디펜스: 익스체인지', 'e4 e6 d4 d5 exd5 exd5'],
  ['프렌치 디펜스: 타라시', 'e4 e6 d4 d5 Nd2'],
  ['프렌치 디펜스: 위나워', 'e4 e6 d4 d5 Nc3 Bb4'],
  ['프렌치 디펜스: 클래시컬', 'e4 e6 d4 d5 Nc3 Nf6'],
  ['프렌치 디펜스: 루빈스타인', 'e4 e6 d4 d5 Nc3 dxe4'],
  ['카로칸 디펜스', 'e4 c6'],
  ['카로칸 디펜스', 'e4 c6 d4 d5'],
  ['카로칸 디펜스: 어드밴스', 'e4 c6 d4 d5 e5'],
  ['카로칸 디펜스: 어드밴스', 'e4 c6 d4 d5 e5 Bf5'],
  ['카로칸 디펜스: 클래시컬', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5'],
  ['카로칸 디펜스: 익스체인지', 'e4 c6 d4 d5 exd5 cxd5'],
  ['카로칸 디펜스: 투 나이츠', 'e4 c6 Nc3 d5 Nf3'],
  ['피르츠 디펜스', 'e4 d6'],
  ['피르츠 디펜스', 'e4 d6 d4 Nf6 Nc3 g6'],
  ['모던 디펜스', 'e4 g6'],
  ['모던 디펜스', 'e4 g6 d4 Bg7'],
  ['알레힌 디펜스', 'e4 Nf6'],
  ['알레힌 디펜스', 'e4 Nf6 e5 Nd5'],
  ['스칸디나비안 디펜스', 'e4 d5'],
  ['스칸디나비안 디펜스', 'e4 d5 exd5 Qxd5'],
  ['스칸디나비안 디펜스: 메인 라인', 'e4 d5 exd5 Qxd5 Nc3 Qa5'],
  ['스칸디나비안 디펜스: 모던', 'e4 d5 exd5 Nf6'],
  ['오웬 디펜스', 'e4 b6'],
  ['님조비치 디펜스', 'e4 Nc6'],
  // 1. d4
  ['퀸스 폰 오프닝', 'd4'],
  ['퀸스 폰 게임', 'd4 d5'],
  ['퀸스 폰 게임', 'd4 d5 Nf3'],
  ['퀸스 폰 게임', 'd4 d5 Nf3 Nf6'],
  ['퀸즈 갬빗', 'd4 d5 c4'],
  ['퀸즈 갬빗 거절', 'd4 d5 c4 e6'],
  ['퀸즈 갬빗 거절', 'd4 d5 c4 e6 Nc3 Nf6'],
  ['퀸즈 갬빗 거절: 오소독스', 'd4 d5 c4 e6 Nc3 Nf6 Bg5'],
  ['퀸즈 갬빗 거절: 익스체인지', 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5'],
  ['퀸즈 갬빗 수락', 'd4 d5 c4 dxc4'],
  ['퀸즈 갬빗 수락', 'd4 d5 c4 dxc4 Nf3 Nf6'],
  ['슬라브 디펜스', 'd4 d5 c4 c6'],
  ['슬라브 디펜스', 'd4 d5 c4 c6 Nf3 Nf6'],
  ['슬라브 디펜스', 'd4 d5 c4 c6 Nf3 Nf6 Nc3'],
  ['세미 슬라브 디펜스', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6'],
  ['알빈 카운터갬빗', 'd4 d5 c4 e5'],
  ['치고린 디펜스', 'd4 d5 c4 Nc6'],
  ['런던 시스템', 'd4 d5 Bf4'],
  ['런던 시스템', 'd4 d5 Bf4 Nf6'],
  ['런던 시스템', 'd4 Nf6 Bf4'],
  ['런던 시스템', 'd4 d5 Nf3 Nf6 Bf4'],
  ['런던 시스템', 'd4 Nf6 Nf3 d5 Bf4'],
  ['런던 시스템', 'd4 d5 Bf4 Nf6 e3'],
  ['런던 시스템', 'd4 d5 Bf4 Nf6 Nf3'],
  ['조바바 런던', 'd4 d5 Nc3 Nf6 Bf4'],
  ['콜레 시스템', 'd4 d5 Nf3 Nf6 e3'],
  ['인디언 디펜스', 'd4 Nf6'],
  ['인디언 디펜스', 'd4 Nf6 c4'],
  ['인디언 디펜스', 'd4 Nf6 Nf3'],
  ['킹스 인디언 디펜스', 'd4 Nf6 c4 g6'],
  ['킹스 인디언 디펜스', 'd4 Nf6 c4 g6 Nc3 Bg7'],
  ['킹스 인디언 디펜스', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6'],
  ['킹스 인디언 디펜스: 클래시컬', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5'],
  ['그륀펠트 디펜스', 'd4 Nf6 c4 g6 Nc3 d5'],
  ['그륀펠트 디펜스: 익스체인지', 'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4'],
  ['님조 인디언 디펜스', 'd4 Nf6 c4 e6 Nc3 Bb4'],
  ['퀸즈 인디언 디펜스', 'd4 Nf6 c4 e6 Nf3 b6'],
  ['보고 인디언 디펜스', 'd4 Nf6 c4 e6 Nf3 Bb4+'],
  ['카탈란 오프닝', 'd4 Nf6 c4 e6 g3'],
  ['카탈란 오프닝', 'd4 Nf6 c4 e6 g3 d5 Bg2'],
  ['베노니 디펜스', 'd4 Nf6 c4 c5'],
  ['모던 베노니', 'd4 Nf6 c4 c5 d5 e6'],
  ['벤코 갬빗', 'd4 Nf6 c4 c5 d5 b5'],
  ['올드 인디언 디펜스', 'd4 Nf6 c4 d6'],
  ['부다페스트 갬빗', 'd4 Nf6 c4 e5'],
  ['트롬폽스키 어택', 'd4 Nf6 Bg5'],
  ['토레 어택', 'd4 Nf6 Nf3 e6 Bg5'],
  ['더치 디펜스', 'd4 f5'],
  ['더치 디펜스: 레닌그라드', 'd4 f5 g3 Nf6 Bg2 g6'],
  ['더치 디펜스: 스톤월', 'd4 f5 c4 Nf6 g3 e6 Bg2 d5'],
  ['잉글룬드 갬빗', 'd4 e5'],
  ['퀸스 폰 게임: 모던', 'd4 g6'],
  // 기타
  ['잉글리시 오프닝', 'c4'],
  ['잉글리시 오프닝: 리버스 시실리안', 'c4 e5'],
  ['잉글리시 오프닝: 리버스 시실리안', 'c4 e5 Nc3 Nf6'],
  ['잉글리시 오프닝: 시메트리컬', 'c4 c5'],
  ['잉글리시 오프닝: 앵글로 인디언', 'c4 Nf6'],
  ['잉글리시 오프닝: 앵글로 인디언', 'c4 Nf6 Nc3'],
  ['레티 오프닝', 'Nf3'],
  ['레티 오프닝', 'Nf3 d5'],
  ['레티 오프닝', 'Nf3 d5 c4'],
  ['레티 오프닝', 'Nf3 Nf6'],
  ['킹스 인디언 어택', 'Nf3 d5 g3'],
  ['킹스 인디언 어택', 'e4 e6 d3'],
  ['버드 오프닝', 'f4'],
  ['버드 오프닝', 'f4 d5'],
  ['라슨 오프닝', 'b3'],
  ['폴리시 오프닝', 'b4'],
  ['헝가리안 오프닝', 'g3'],
  ['그롭 오프닝', 'g4'],
  ['반트 크라위스 오프닝', 'e3'],
  ['미세스 오프닝', 'd3'],
  ['사라고사 오프닝', 'c3'],
  ['던스트 오프닝', 'Nc3'],
];

/** 사전의 모든 수순이 합법인지 검사(테스트용) — 잘못된 항목 목록 반환 */
export function invalidOpenings(): string[] {
  const bad: string[] = [];
  for (const [name, line] of RAW) {
    const c = new Chess();
    try {
      for (const san of line.split(' ')) c.move(san);
    } catch {
      bad.push(`${name}: ${line}`);
    }
  }
  return bad;
}

function key(fen: string) {
  // 수 카운터 제외(포지션만 비교)
  return fen.split(' ').slice(0, 4).join(' ');
}

let BOOK: Set<string> | null = null;
let NAMES: Map<string, string> | null = null;

function build() {
  BOOK = new Set();
  NAMES = new Map();
  for (const [name, line] of RAW) {
    const c = new Chess();
    let ok = true;
    for (const san of line.split(' ')) {
      try {
        c.move(san);
      } catch {
        ok = false;
        console.warn('opening line invalid', name, line, san);
        break;
      }
      BOOK.add(key(c.fen()));
    }
    if (ok) NAMES.set(key(c.fen()), name);
  }
}

export function isBookPosition(fen: string): boolean {
  if (!BOOK) build();
  return BOOK!.has(key(fen));
}

export function openingNameAt(fen: string): string | undefined {
  if (!NAMES) build();
  return NAMES!.get(key(fen));
}

/** 게임의 포지션 목록에서 마지막으로 인식된 오프닝 이름 */
export function detectOpening(fens: string[]): { name: string; ply: number } | null {
  let found: { name: string; ply: number } | null = null;
  for (let i = 1; i < fens.length && i <= 30; i++) {
    const n = openingNameAt(fens[i]);
    if (n) found = { name: n, ply: i };
  }
  return found;
}
