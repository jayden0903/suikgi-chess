// 봇을 사람처럼: ① 사람이 "그럴듯하다"고 느끼는 수(자연스러움) ② 상황에 맞는 생각 시간
import { Chess, type Move, type PieceSymbol } from 'chess.js';

const VAL: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function pieceCount(c: Chess): number {
  let n = 0;
  for (const row of c.board()) for (const p of row) if (p && p.type !== 'k' && p.type !== 'p') n++;
  return n;
}

/**
 * 수의 "자연스러움" 점수: 수읽기 없이 겉보기로 끌리는 정도.
 * 안전 여부(상대 응수)는 일부러 보지 않음 → 이 점수로 고른 수가 사람다운 실수가 됨
 * (지켜진 기물을 덥석 잡기, 상대 위협을 못 보고 자기 계획대로 두기 등).
 */
export function naturalness(fen: string, m: Move): number {
  const c = new Chess(fen);
  const ply = (parseInt(fen.split(' ')[5], 10) - 1) * 2 + (c.turn() === 'b' ? 1 : 0);
  const opening = ply < 20;
  const endgame = pieceCount(c) <= 4;
  const backRank = m.color === 'w' ? '1' : '8';
  const inCheck = c.inCheck();
  let s = 0;

  if (m.captured) s += 1 + VAL[m.captured] * 0.9; // 욕심: 지켜져 있어도 잡고 싶음
  if (m.promotion) s += 6;
  if (m.san.includes('+')) s += 1.1;
  if (m.isKingsideCastle() || m.isQueensideCastle()) s += 2.4;

  const file = m.to[0];
  const rank = Number(m.to[1]);
  const central = 'cdef'.includes(file) && rank >= 3 && rank <= 6;
  if (central) s += 0.4;

  if (m.piece === 'p') {
    if (opening && 'de'.includes(m.from[0])) s += 1.3;
    else if (opening && 'cf'.includes(m.from[0])) s += 0.5;
    else if (opening && 'ah'.includes(m.from[0])) s -= 0.9;
    if (endgame) s += 0.6 + (m.color === 'w' ? rank : 9 - rank) * 0.1; // 엔드게임엔 폰 전진
  } else if (m.piece === 'n' || m.piece === 'b') {
    if (m.from[1] === backRank && opening) s += 1.6; // 전개
    if (m.to[1] === backRank) s -= 1.2; // 뒤로 물리기는 잘 안 함
    if (m.piece === 'n' && 'ah'.includes(file)) s -= 0.4;
  } else if (m.piece === 'r') {
    if (opening && !m.captured) s -= 0.8;
  } else if (m.piece === 'q') {
    if (ply < 8 && !m.captured) s -= 0.6;
  } else if (m.piece === 'k' && !m.isKingsideCastle() && !m.isQueensideCastle()) {
    s += endgame ? 0.6 : inCheck ? 0 : -3; // 중반에 괜히 킹을 걷지 않음
  }

  // 둔 뒤 상대 기물을 새로 공격하면 끌림(위협 수)
  c.move(m.san);
  for (const row of c.board())
    for (const p of row) {
      if (!p || p.color === m.color || p.type === 'k') continue;
      if (c.attackers(p.square, m.color).includes(m.to as never)) s += 0.25 + VAL[p.type] * 0.08;
    }
  return s;
}

/** 자연스러움으로 가중한 무작위 선택 */
export function pickNatural(fen: string, moves: Move[], temp = 0.9, rnd = Math.random): Move {
  const sc = moves.map((m) => naturalness(fen, m));
  const top = Math.max(...sc);
  const ws = sc.map((v) => Math.exp((v - top) / temp));
  let x = rnd() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ws.length; i++) if ((x -= ws[i]) <= 0) return moves[i];
  return moves[0];
}

export interface ThinkInput {
  fen: string;
  /** 직전 상대 수(되잡기 판단) */
  lastMove?: { to: string; captured?: PieceSymbol } | null;
  move: string; // 고른 수(UCI)
  legalCount: number;
  /** 1·2위 후보 차이(cp). 작을수록 고민 */
  gap?: number | null;
  /** 봇 기본 템포(초) */
  base: number;
  clockMs?: number | null;
  incMs?: number;
}

/** 사람다운 생각 시간(ms). 오프닝·외길·되잡기는 빠르게, 비슷한 후보가 여럿이면 오래 */
export function thinkTime(t: ThinkInput, rnd = Math.random): number {
  const c = new Chess(t.fen);
  const ply = (parseInt(t.fen.split(' ')[5], 10) - 1) * 2 + (c.turn() === 'b' ? 1 : 0);
  // 로그정규 비슷한 흔들림(가끔 길게)
  const jitter = Math.exp((rnd() + rnd() + rnd() - 1.5) * 0.7);
  let sec: number;
  const recapture = !!t.lastMove?.captured && t.move.slice(2, 4) === t.lastMove.to;
  if (t.legalCount === 1) sec = (0.4 + rnd() * 0.4) / jitter;
  else if (recapture && (t.gap ?? 999) > 150) sec = (0.5 + rnd() * 0.6) / jitter;
  else if (ply < 8) sec = (0.6 + rnd() * 0.9) / jitter;
  else {
    sec = t.base;
    if (ply < 16) sec *= 0.6;
    if (t.gap != null) sec *= t.gap < 25 ? 1.5 : t.gap > 200 ? 0.6 : 1;
    if (c.inCheck()) sec *= 0.7;
    sec *= Math.min(1.3, 0.8 + t.legalCount / 100);
  }
  sec *= jitter; // 빠른 경우는 위에서 나눠 둬서 흔들림이 상쇄됨
  let ms = sec * 1000;
  if (t.clockMs != null) {
    // 남은 시간의 1/30 + 증가분 정도만 씀. 시간이 급하면 빨리
    const budget = t.clockMs / 30 + (t.incMs ?? 0) * 0.7;
    ms = Math.min(ms, budget);
    if (t.clockMs < 15_000) ms = Math.min(ms, 300 + rnd() * 400);
  } else ms = Math.min(ms, 5000);
  return Math.max(350, Math.round(ms));
}
