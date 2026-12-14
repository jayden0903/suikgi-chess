// 분류 기준과 평가값 규칙의 단일 출처
import type { Chess, Color } from 'chess.js';
import type { Score } from '../engine/stockfish';
import type { Cls } from './types';

/** 기대 점수(0~1) 손실 경계 */
export const LOSS = { excellent: 0.02, good: 0.05, inaccuracy: 0.1, mistake: 0.2 } as const;

/** 손실만으로 정하는 기본 분류(특수 분류 Book/Great/Brilliant/Miss는 analyzeGame에서) */
export function clsFromLoss(loss: number, isBest: boolean): Cls {
  if (isBest) return 'best';
  if (loss < LOSS.excellent) return 'excellent';
  if (loss < LOSS.good) return 'good';
  if (loss < LOSS.inaccuracy) return 'inaccuracy';
  if (loss < LOSS.mistake) return 'mistake';
  return 'blunder';
}

/**
 * 게임이 끝난 포지션의 평가(백 기준). 진행 중이면 null.
 * 체크메이트는 mate: ±0.5 로 표기합니다(메이트 "0수"인데 승자 부호가 필요해서).
 */
export function terminalScore(chess: Chess): Score | null {
  if (chess.isCheckmate()) return { mate: chess.turn() === 'w' ? -0.5 : 0.5 };
  if (chess.isStalemate() || chess.isInsufficientMaterial()) return { cp: 0 };
  return null;
}

/** 둔 사람 기준 메이트 수(+N: 내가 메이트, -N: 내가 당함) */
export function mateFor(s: Score, c: Color): number | undefined {
  if (s.mate === undefined) return undefined;
  return c === 'w' ? s.mate : -s.mate;
}

/** 판세 등급: 0 지는 중 / 1 비슷 / 2 이기는 중 */
export function bucket(w: number): 0 | 1 | 2 {
  return w >= 0.7 ? 2 : w <= 0.3 ? 0 : 1;
}

/** 재생이 멈출 "짚어볼 만한" 분류 */
export const STOP_CLS = ['brilliant', 'great', 'inaccuracy', 'mistake', 'miss', 'blunder'] as const;

/**
 * 재생 버튼이 멈추는 수(ply) 목록: 묘수·좋은 발견·부정확·실수·놓침·블런더,
 * 오프닝 정석이 끝나는 수, 그리고 마지막 수.
 */
export function stopPlies(moves: { ply: number; cls: Cls }[]): number[] {
  const out = new Set<number>();
  let bookEnd = 0;
  for (const m of moves) {
    if (m.cls === 'book') bookEnd = m.ply;
    if ((STOP_CLS as readonly string[]).includes(m.cls)) out.add(m.ply);
  }
  if (bookEnd > 0 && bookEnd < moves.length) out.add(bookEnd);
  if (moves.length) out.add(moves[moves.length - 1].ply);
  return [...out].sort((a, b) => a - b);
}
