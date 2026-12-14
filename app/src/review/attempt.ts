// "이 수가 얼마나 좋은가" 판정 — 대국 실시간 코칭, 리뷰 다시 두기, 퍼즐이 공유
import { Chess } from 'chess.js';
import type { AnalysisResult, Score } from '../engine/stockfish';
import { pvToSan, tryMove } from '../chess/util';
import { clsFromLoss, terminalScore } from './classify';
import { winFor } from './winprob';
import type { Cls } from './types';

export type AnalyzeAt = (fen: string, depth: number) => Promise<AnalysisResult>;

export interface Judgement {
  ok: boolean; // 허용 오차 이내(정답 인정)
  best: boolean; // 엔진 1순위와 같은 수
  cls: Cls;
  san: string;
  uci: string;
  fenAfter: string;
  bestUci: string | null;
  bestSan: string | null;
  scoreBefore: Score;
  scoreAfter: Score;
  loss: number;
  reply: string[]; // 둔 뒤 상대 최선 진행(SAN)
}

export interface JudgeOptions {
  analyze: AnalyzeAt;
  depth?: number;
  /** 미리 아는 최선수/평가(리뷰·퍼즐). 없으면 분석해서 구함 */
  bestUci?: string | null;
  scoreBefore?: Score;
  /** 정답으로 인정할 최대 손실(기대 점수) */
  tolerance?: number;
}

export async function judgeMove(fenBefore: string, uci: string, o: JudgeOptions): Promise<Judgement | null> {
  const depth = o.depth ?? 12;
  const c = new Chess(fenBefore);
  const m = tryMove(c, uci);
  if (!m) return null;
  const color = m.color;

  let bestUci = o.bestUci ?? null;
  let scoreBefore = o.scoreBefore;
  if (!scoreBefore || bestUci === null) {
    const a = await o.analyze(fenBefore, depth);
    scoreBefore = scoreBefore ?? a.lines[0]?.score ?? { cp: 0 };
    bestUci = bestUci ?? a.lines[0]?.uci ?? a.bestmove;
  }

  const term = terminalScore(c);
  let scoreAfter: Score;
  let reply: string[] = [];
  if (term) scoreAfter = term;
  else {
    const b = await o.analyze(c.fen(), depth);
    scoreAfter = b.lines[0]?.score ?? { cp: 0 };
    reply = b.lines[0] ? pvToSan(c.fen(), b.lines[0].pv, 4) : [];
  }

  const best = uci === bestUci;
  const loss = best ? 0 : Math.max(0, winFor(scoreBefore, color) - winFor(scoreAfter, color));
  return {
    ok: loss <= (o.tolerance ?? 0.03),
    best,
    cls: clsFromLoss(loss, best),
    san: m.san,
    uci,
    fenAfter: c.fen(),
    bestUci,
    bestSan: bestUci ? (pvToSan(fenBefore, [bestUci], 1)[0] ?? null) : null,
    scoreBefore,
    scoreAfter,
    loss,
    reply,
  };
}
