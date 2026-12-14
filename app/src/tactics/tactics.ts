// 레이팅 퍼즐(Lichess 퍼즐 DB, CC0) — 순수 로직: 불러오기, 레이팅 계산, 출제, 풀이 판정
import { Chess } from 'chess.js';
import { tryMove } from '../chess/util';

export interface Tactic {
  id: string;
  fen: string; // 상대 수(moves[0]) 직전 포지션
  moves: string[]; // UCI: [상대 수, 내 수, 상대 응수, 내 수, …]
  rating: number;
  themes: string[];
}

type Raw = [string, string, string, number, string];

let cache: Promise<Tactic[]> | null = null;

export function parseTactics(raw: Raw[]): Tactic[] {
  return raw.map(([id, fen, moves, rating, themes]) => ({ id, fen, moves: moves.split(' '), rating, themes: themes.split(' ') }));
}

export function loadTactics(): Promise<Tactic[]> {
  if (!cache) {
    cache = fetch(`${import.meta.env.BASE_URL}puzzles/tactics.json`)
      .then((r) => {
        if (!r.ok) throw new Error('퍼즐 데이터를 불러오지 못했어요');
        return r.json() as Promise<Raw[]>;
      })
      .then(parseTactics);
    cache.catch(() => (cache = null));
  }
  return cache;
}

/** 테마 한국어 이름(자주 나오는 것 위주) */
export const THEME_KO: Record<string, string> = {
  mate: '메이트',
  mateIn1: '1수 메이트',
  mateIn2: '2수 메이트',
  mateIn3: '3수 메이트',
  mateIn4: '4수 메이트',
  fork: '포크',
  pin: '핀',
  skewer: '스큐어',
  sacrifice: '희생',
  hangingPiece: '무방비 기물',
  discoveredAttack: '디스커버드 어택',
  discoveredCheck: '디스커버드 체크',
  doubleCheck: '더블 체크',
  deflection: '디플렉션',
  attraction: '유인',
  clearance: '길 비우기',
  interference: '차단',
  intermezzo: '사이수',
  quietMove: '조용한 수',
  defensiveMove: '방어 수',
  backRankMate: '백랭크 메이트',
  smotheredMate: '스모더드 메이트',
  promotion: '승격',
  underPromotion: '언더 프로모션',
  advancedPawn: '전진한 폰',
  trappedPiece: '갇힌 기물',
  exposedKing: '드러난 킹',
  kingsideAttack: '킹사이드 공격',
  queensideAttack: '퀸사이드 공격',
  zugzwang: '추크추방',
  capturingDefender: '수비수 제거',
  xRayAttack: 'X선 공격',
  opening: '오프닝',
  middlegame: '미들게임',
  endgame: '엔드게임',
  rookEndgame: '룩 엔드게임',
  pawnEndgame: '폰 엔드게임',
  bishopEndgame: '비숍 엔드게임',
  knightEndgame: '나이트 엔드게임',
  queenEndgame: '퀸 엔드게임',
  crushing: '결정타',
  advantage: '우세 확보',
  equality: '균형 회복',
  oneMove: '한 수',
  short: '짧은 문제',
  long: '긴 문제',
  veryLong: '아주 긴 문제',
};

/** 화면에 보여줄 테마(길이·평가 같은 분류용 태그는 뺌) */
export function shownThemes(t: Tactic): string[] {
  const skip = new Set(['short', 'long', 'veryLong', 'oneMove', 'master', 'masterVsMaster', 'superGM', 'crushing', 'advantage', 'equality']);
  return t.themes.filter((x) => !skip.has(x) && THEME_KO[x]).map((x) => THEME_KO[x]);
}

export const THEME_FILTERS: { key: string; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'mate', label: '메이트' },
  { key: 'fork', label: '포크' },
  { key: 'pin', label: '핀' },
  { key: 'sacrifice', label: '희생' },
  { key: 'hangingPiece', label: '무방비 기물' },
  { key: 'discoveredAttack', label: '디스커버드' },
  { key: 'endgame', label: '엔드게임' },
  { key: 'opening', label: '오프닝' },
];

/** Elo 기대 점수 */
export function expected(user: number, puzzle: number): number {
  return 1 / (1 + Math.pow(10, (puzzle - user) / 400));
}

/** 레이팅 갱신: 처음엔 크게, 판수가 쌓이면 작게 움직임 */
export function updateRating(user: number, puzzle: number, win: boolean, games: number): { rating: number; delta: number } {
  const k = games < 15 ? 48 : games < 50 ? 30 : 20;
  let delta = Math.round(k * ((win ? 1 : 0) - expected(user, puzzle)));
  if (delta === 0) delta = win ? 1 : -1;
  const rating = Math.max(400, Math.min(3000, user + delta));
  return { rating, delta: rating - user };
}

/** 내 레이팅 근처(±창)에서, 최근에 본 문제는 피해서 무작위 출제 */
export function pickTactic(
  all: Tactic[],
  o: { rating: number; seen: Record<string, number>; theme?: string; rand?: () => number; now?: number },
): Tactic | null {
  const rand = o.rand ?? Math.random;
  const now = o.now ?? Date.now();
  const pool = o.theme && o.theme !== 'all' ? all.filter((t) => t.themes.includes(o.theme!)) : all;
  if (!pool.length) return null;
  const fresh = (t: Tactic) => !o.seen[t.id] || now - o.seen[t.id] > 30 * 864e5;
  for (let w = 100; w <= 1600; w += 150) {
    const c = pool.filter((t) => Math.abs(t.rating - o.rating) <= w && fresh(t));
    if (c.length >= 8 || w >= 1600) {
      const list = c.length ? c : pool.filter(fresh);
      if (!list.length) break;
      return list[Math.floor(rand() * list.length)];
    }
  }
  return pool[Math.floor(rand() * pool.length)];
}

export type Verdict = 'correct' | 'solved' | 'wrong';

/**
 * 내 수 판정. step = 지금 두어야 할 수의 인덱스(1, 3, 5…).
 * 정답 수와 같으면 정답, 마지막 수에서는 다른 수라도 체크메이트면 정답(Lichess와 같은 규칙).
 */
export function judgeTacticMove(t: Tactic, step: number, fen: string, uci: string): Verdict {
  const last = step >= t.moves.length - 1;
  if (uci === t.moves[step]) return last ? 'solved' : 'correct';
  const c = new Chess(fen);
  const m = tryMove(c, uci);
  if (m && c.isCheckmate()) return 'solved';
  return 'wrong';
}

/** 퍼즐 시작 포지션(상대 첫 수를 둔 뒤)과 내 색 */
export function startOf(t: Tactic): { fen: string; color: 'w' | 'b'; last: [string, string] } {
  const c = new Chess(t.fen);
  const m = tryMove(c, t.moves[0])!;
  return { fen: c.fen(), color: c.turn(), last: [m.from, m.to] };
}
