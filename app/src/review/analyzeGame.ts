// 게임 리뷰 파이프라인
//  1) analyzePositions — 엔진으로 모든 포지션 평가(유일하게 엔진에 의존)
//  2) buildReview      — 순수 함수: 수 분류 → 원인 태그 → 코치 설명 → 요약/배울 점
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { AnalysisResult, EngineLine, Score } from '../engine/stockfish';
import {
  VALUE,
  decisiveCapture,
  lineDelta,
  settledLength,
  forkTargets,
  hangingPiece,
  minorMajorCount,
  josa,
  moveLabel,
  moveToUci,
  tryMove,
  pvMaterial,
  pvToSan,
  uciToMove,
} from '../chess/util';
import { estimateRating, gameAccuracy, moveAccuracy, winFor } from './winprob';
import { couldEscape, describeMove, threatenedPiece, threatenedSquares } from './purpose';
import { detectOpening, isBookPosition, openingNameAt } from './openings';
import { buildLessons, explainMove, summarize, type ExplainExtra } from './coach';
import { bucket, clsFromLoss, mateFor, terminalScore } from './classify';
import { BAD_CLS, CLS_ORDER, type Cls, type GameReview, type MoveReview, type Phase, type SideSummary, type Tag } from './types';

export const REVIEW_VERSION = 23;

export type AnalyzeFn = (fen: string, depth: number) => Promise<AnalysisResult>;

export interface PosInfo {
  fen: string;
  lines: EngineLine[];
  score: Score; // 백 기준
  legalCount: number;
}

export interface ParsedGame {
  moves: Move[];
  startFen: string;
  headers: Record<string, string>;
}

export function parseGame(pgn: string): ParsedGame {
  const c = new Chess();
  c.loadPgn(pgn);
  const moves = c.history({ verbose: true });
  const headers = c.getHeaders();
  const startFen = moves.length ? moves[0].before : c.fen();
  return { moves, startFen, headers };
}

export class AnalysisCancelled extends Error {
  constructor() {
    super('analysis cancelled');
    this.name = 'AnalysisCancelled';
  }
}

export async function analyzePositions(
  fens: string[],
  depth: number,
  analyze: AnalyzeFn,
  onProgress?: (done: number, total: number) => void,
  isCancelled?: () => boolean,
): Promise<PosInfo[]> {
  const out: PosInfo[] = [];
  for (let i = 0; i < fens.length; i++) {
    if (isCancelled?.()) throw new AnalysisCancelled();
    const fen = fens[i];
    const c = new Chess(fen);
    const legalCount = c.moves().length;
    const term = terminalScore(c);
    if (term) out.push({ fen, lines: [], score: term, legalCount });
    else {
      const r = await analyze(fen, depth);
      out.push({ fen, lines: r.lines, score: r.lines[0]?.score ?? { cp: 0 }, legalCount });
    }
    onProgress?.(i + 1, fens.length);
  }
  return out;
}

/** 재확인 깊이: 얕은 분석의 오판(최선 수를 블런더로 보는 등)을 막기 위해 큰 실수 후보만 더 깊게 */
export const verifyDepth = (depth: number) => Math.min(Math.max(depth + 6, 16), 22);
const VERIFY_MAX = 10;

/**
 * 승률이 크게 떨어진 수는 앞뒤 국면을 더 깊게 다시 분석해 덮어씀.
 * 얕은 깊이에서는 희생 수순(예: 모피의 15. Bxd7+)을 블런더로 잘못 보는 일이 있음
 */
async function verifyBigDrops(g: ParsedGame, pos: PosInfo[], o: AnalyzeOptions) {
  const vd = verifyDepth(o.depth);
  const done = new Set<number>();
  const budget = VERIFY_MAX * 2;
  // 한 국면을 다시 보면 이웃한 수의 평가도 바뀔 수 있어 두 번까지 반복
  for (let round = 0; round < 2 && done.size < budget; round++) {
    const cand: { i: number; drop: number }[] = [];
    for (let i = 0; i < g.moves.length; i++) {
      const before = pos[i],
        after = pos[i + 1];
      if (!before.lines.length || before.legalCount <= 1) continue;
      if (done.has(i) && done.has(i + 1)) continue;
      const m = g.moves[i];
      // 엔진 1순위 수인데도 승률이 크게 출렁이면 앞뒤 평가 중 하나가 얕은 것이므로 함께 재확인
      const drop = winFor(before.score, m.color) - winFor(after.score, m.color);
      if (drop >= 0.1) cand.push({ i, drop });
    }
    if (!cand.length) break;
    const pick = cand.sort((a, b) => b.drop - a.drop).slice(0, VERIFY_MAX);
    const idx = [...new Set(pick.flatMap((c) => [c.i, c.i + 1]))]
      .filter((k) => pos[k].lines.length && !done.has(k))
      .sort((a, b) => a - b)
      .slice(0, budget - done.size);
    for (let n = 0; n < idx.length; n++) {
      const k = idx[n];
      if (o.isCancelled?.()) throw new AnalysisCancelled();
      const r = await o.analyze(pos[k].fen, vd);
      if (r.lines.length) pos[k] = { ...pos[k], lines: r.lines, score: r.lines[0].score };
      done.add(k);
      o.onProgress?.(n + 1, idx.length, vd);
    }
  }
}

export interface AnalyzeOptions {
  depth: number;
  userColor: Color;
  analyze: AnalyzeFn;
  /** verifyDepth가 있으면 큰 실수 후보를 깊게 재확인하는 단계 */
  onProgress?: (done: number, total: number, verifyDepth?: number) => void;
  isCancelled?: () => boolean;
  /** 같은 게임·깊이로 이미 분석한 국면들(있으면 엔진을 다시 돌리지 않음) */
  cached?: PosInfo[];
  /** 새로 분석한 국면들을 저장할 곳 */
  onPositions?: (pos: PosInfo[]) => void;
}

export async function analyzeGame(pgn: string, o: AnalyzeOptions): Promise<GameReview> {
  const g = parseGame(pgn);
  const fens = [g.startFen, ...g.moves.map((m) => m.after)];
  const reuse = o.cached && o.cached.length === fens.length && o.cached.every((p, i) => p.fen === fens[i]);
  const pos = reuse ? o.cached! : await analyzePositions(fens, o.depth, o.analyze, o.onProgress, o.isCancelled);
  if (!reuse) await verifyBigDrops(g, pos, o);
  if (!reuse) o.onPositions?.(pos.map((p) => ({ ...p, lines: p.lines.map((l) => ({ ...l, pv: l.pv.slice(0, 12) })) })));
  return buildReview(g, pos, { depth: o.depth, userColor: o.userColor });
}

// ---------------------------------------------------------------------------

const KEY_CLS: Cls[] = ['blunder', 'mistake', 'miss', 'brilliant', 'great'];

export function buildReview(g: ParsedGame, pos: PosInfo[], o: { depth: number; userColor: Color }): GameReview {
  const fens = [g.startFen, ...g.moves.map((m) => m.after)];
  const opening = detectOpening(fens);
  const out: MoveReview[] = [];
  let runningOpening: string | null = null;
  for (let i = 0; i < g.moves.length; i++) {
    runningOpening = openingNameAt(g.moves[i].after) ?? runningOpening;
    out.push(reviewMove(i, g.moves, pos, out[i - 1], runningOpening));
  }

  const white = sideSummary(out, 'w');
  const black = sideSummary(out, 'b');
  const keyMoments = out
    .filter((m) => KEY_CLS.includes(m.cls))
    .map((m) => ({ ply: m.ply, w: m.cls === 'brilliant' || m.cls === 'great' ? 0.25 : m.loss }))
    .sort((a, b) => b.w - a.w)
    .slice(0, 5)
    .map((k) => k.ply)
    .sort((a, b) => a - b);

  return {
    version: REVIEW_VERSION,
    depth: o.depth,
    moves: out,
    evals: pos.map((p) => p.score),
    white,
    black,
    opening: opening?.name ?? null,
    keyMoments,
    lessons: buildLessons(out, o.userColor, o.userColor === 'w' ? white : black),
    summary: summarize(out, white, black, g.headers.Result, g.headers.Termination),
    userColor: o.userColor,
  };
}

function sideSummary(out: MoveReview[], c: Color): SideSummary {
  const mine = out.filter((m) => m.color === c);
  const counts = Object.fromEntries(CLS_ORDER.map((k) => [k, 0])) as Record<Cls, number>;
  for (const m of mine) counts[m.cls]++;
  const acc = gameAccuracy(mine.map((m) => m.accuracy));
  const ph = (p: Phase) => {
    const arr = mine.filter((m) => m.phase === p);
    return arr.length >= 2 ? gameAccuracy(arr.map((m) => m.accuracy)) : null;
  };
  return {
    accuracy: acc,
    rating: estimateRating(acc, mine.length),
    counts,
    phase: { opening: ph('opening'), middlegame: ph('middlegame'), endgame: ph('endgame') },
  };
}

/** 수 하나의 분류·원인·설명 */
function reviewMove(i: number, moves: Move[], pos: PosInfo[], prev: MoveReview | undefined, opening: string | null): MoveReview {
  const m = moves[i];
  const before = pos[i];
  const after = pos[i + 1];
  const mover = m.color;
  const uci = moveToUci(m);
  const bestLine = before.lines[0];
  const second = before.lines[1];
  const bestUci = bestLine?.uci ?? null;
  const forced = before.legalCount === 1;
  const isBest = bestUci === uci || forced;
  const evalBefore = before.score;
  const evalAfter = after.score;
  const winBefore = winFor(evalBefore, mover);
  const winAfter = winFor(evalAfter, mover);
  const loss = isBest ? 0 : Math.max(0, winBefore - winAfter);
  let accuracy = isBest ? 100 : moveAccuracy(winBefore, winAfter);
  const extra: ExplainExtra = { opening };

  let cls = clsFromLoss(loss, isBest);
  const book = i < 30 && loss < 0.05 && isBookPosition(m.after);
  if (book) cls = 'book';

  // Miss: 직전 상대 실수로 생긴 기회를 날림
  if (!book && prev && prev.loss >= 0.1 && winBefore >= 0.65 && loss >= 0.1 && BAD_CLS.includes(cls)) cls = 'miss';

  // Great: 유일한 좋은 수 / 판세를 바꾼 수 (단순 되잡기·이미 완승 제외)
  const prevMove = moves[i - 1];
  const isRecapture = !!(m.captured && prevMove?.captured && prevMove.to === m.to);
  const wSecond = second ? winFor(second.score, mover) : null;
  if (cls === 'best' && wSecond !== null && !forced && !isRecapture && winBefore < 0.97) {
    const gap = winBefore - wSecond;
    if (gap >= 0.2 || (gap >= 0.1 && bucket(winBefore) > bucket(wSecond))) cls = 'great';
  }

  // Brilliant: 스스로 기물을 내주는 최선 수(희생). 이미 공격받던 기물을 못 살린 것·데스페라도·완승 상황은 제외.
  // 판단: 이 수 뒤 상대가 바로 이득 보며 잡을 수 있는 내 기물이 "새로" 생겼고(둔 기물이든, 지키던 기물을 떠나서든),
  // 그 기물 값이 이 수로 잡은 것보다 2점 이상 큼.
  if ((cls === 'best' || cls === 'great') && !book && !m.isPromotion()) {
    const th = threatenedPiece(m.before, mover);
    const hp = hangingPiece(m.after, mover);
    // 데스페라도: 잡힐 기물로 그보다 싼 기물이라도 잡아 오는 것(더 비싼 걸 잡으면 그냥 이득 보는 잡기)
    const desperado = !!th && th.square === m.from && hp?.square === m.to && !!m.captured && VALUE[m.piece] > VALUE[m.captured] && !couldEscape(m.before, m.from as Square);
    if (desperado && m.captured) extra.desperado = { piece: m.piece, captured: m.captured };
    // 공격받던 기물을 어쩔 수 없이 옮기다 다른 기물을 내준 것은 희생이 아님
    else if (hp && !(th && th.square === m.from && !m.captured) && !threatenedSquares(m.before, mover).has(hp.square)) {
      const net = VALUE[hp.piece] - (m.captured ? VALUE[m.captured] : 0);
      if (net >= 2 && winAfter >= 0.55 && (wSecond ?? winBefore) < 0.9 && winBefore < 0.95) {
        cls = 'brilliant';
        extra.sacPiece = hp.piece as PieceSymbol;
        if (m.captured && hp.square === m.to) extra.sacCaptured = m.captured;
      }
    }
  }

  // 괜찮은 수·훌륭한 수도 엔진이 더 선호한 수가 무엇을 하는지 짧게
  if ((cls === 'good' || cls === 'excellent') && bestLine && bestUci !== uci) {
    const bs = pvToSan(m.before, bestLine.pv, 8);
    extra.bestWhy = describeMove(m.before, bestLine.pv, settledLength(bs), undefined, moves[i - 1]?.captured ? { sq: moves[i - 1].to, value: VALUE[moves[i - 1].captured!] } : undefined);
  }

  // 좋은 발견·최선 수(전술적인 것)는 둔 수가 하는 일을 설명
  if ((cls === 'great' || cls === 'brilliant') && after.lines[0]) {
    extra.playedWhy = describeMove(m.before, [uci, ...after.lines[0].pv], 4, undefined, moves[i - 1]?.captured ? { sq: moves[i - 1].to, value: VALUE[moves[i - 1].captured!] } : undefined);
  }

  const phase: Phase = minorMajorCount(new Chess(m.before)) <= 6 ? 'endgame' : book || i < 20 ? 'opening' : 'middlegame';

  // 원인 태그
  const tags: Tag[] = [];
  const mb = mateFor(evalBefore, mover);
  const ma = mateFor(evalAfter, mover);
  if (mb !== undefined && mb > 0) extra.mateIn = Math.ceil(mb);
  const allowedMate = !isBest && ma !== undefined && ma < 0 && !(mb !== undefined && mb < 0);
  if (allowedMate) {
    tags.push('allowedMate');
    extra.allowedMateIn = Math.max(1, Math.ceil(Math.abs(ma!)));
    // 메이트 허용은 학습상 치명적 실수로 표시(이미 진 판이 아니었다면)
    const upgraded: Cls = Math.abs(ma!) <= 3 || winBefore >= 0.1 ? 'blunder' : 'mistake';
    if (CLS_ORDER.indexOf(upgraded) > CLS_ORDER.indexOf(cls) || !BAD_CLS.includes(cls)) {
      cls = upgraded;
      accuracy = Math.min(accuracy, upgraded === 'blunder' ? 25 : 45);
    }
  }
  if (BAD_CLS.includes(cls)) {
    if (cls === 'miss') tags.push('missedPunish');
    if (mb !== undefined && mb > 0 && !(ma !== undefined && ma > 0)) tags.push('missedMate');
    const played = pvMaterial(m.before, [uci, ...(after.lines[0]?.pv ?? [])], 6);
    const bestPm = bestLine ? pvMaterial(m.before, bestLine.pv, 6) : { delta: 0, captures: [] };
    const dp = mover === 'w' ? played.delta : -played.delta;
    // "이대로 두면" 수순: 보여주는 길이와 물질 계산 범위를 일치시킴
    const replySans = after.lines[0] ? pvToSan(m.after, after.lines[0].pv, 8) : [];
    const L = settledLength(replySans);
    const shown = lineDelta(m.before, [uci, ...(after.lines[0]?.pv ?? []).slice(0, L)]);
    extra.lineLen = L;
    // 상대의 첫 응수가 노리는 것(위협·잡기·포크·체크일 때만 말함)
    if (after.lines[0]?.pv.length) extra.replyWhy = describeMove(m.after, after.lines[0].pv, L, mateFor(evalAfter, mover === 'w' ? 'b' : 'w') ?? undefined, m.captured ? { sq: m.to, value: VALUE[m.captured] } : undefined);
    extra.lineLoss = -(mover === 'w' ? shown : -shown); // 양수=손해, 음수=이득
    const db = mover === 'w' ? bestPm.delta : -bestPm.delta;
    // 최선 수순도 물질을 잃는 경우(이미 기물이 공격받던 장면)라도, 둔 수 때문에 룩·퀸처럼 더 큰 기물을 잃으면 흘린 것으로 봄
    const bigLoss = (() => {
      if (dp - db > -1 || dp > -2) return false;
      const c = decisiveCapture(played, mover, 'lose', 4);
      // 맞교환(바로 되잡음)은 제외: 결과적으로 그 기물 값에 가까운 손해가 남아야 함
      return !!c && VALUE[c.piece] >= 5 && dp <= -(VALUE[c.piece] - 2) && !bestPm.captures.some((x) => x.by !== mover && x.piece === c.piece && x.ply <= 4);
    })();
    if (((dp - db <= -2 && dp <= -2) || bigLoss) && !allowedMate) {
      const hp = hangingPiece(m.after, mover);
      // 내가 나중에 스스로 그 칸으로 옮긴 기물(자기 희생)이 잡히는 건 "흘린 기물"이 아님
      const line = [uci, ...(after.lines[0]?.pv ?? [])];
      const own = (c: { square: string; ply: number }) => line.some((u, j) => j >= 2 && j % 2 === 0 && j < c.ply && u.slice(2, 4) === c.square);
      const fair = { ...played, captures: played.captures.filter((c) => !own(c)) };
      // 엔진 응수가 같은 칸을 잡으면 그 수로 표기(설명과 수순이 같은 수를 가리키게)
      const r0 = replySans[0];
      const r0u = after.lines[0]?.pv[0];
      const hpSan = hp && r0 && r0u && r0u.slice(2, 4) === hp.square ? r0 : hp?.san;
      const cap = hp ? { ...hp, san: hpSan!, ply: 1 } : decisiveCapture(fair, mover, 'lose', 4);
      if (cap) {
        tags.push('hanging');
        extra.lostPiece = { piece: cap.piece, san: cap.san, ply: cap.ply };
      }
    }
    if (db >= 1 && dp - db <= -1 && !allowedMate) {
      tags.push('missedWin');
      const cap = decisiveCapture(bestPm, mover, 'gain', 5);
      if (cap) extra.winPiece = { piece: cap.piece, san: cap.san };
      const fork = bestUci ? forkAfter(m.before, bestUci) : [];
      if (fork.length >= 2) {
        tags.push('missedFork');
        extra.forkPieces = fork;
      }
    }
    // 두기 직전 이미 공격받던 내 기물을 그대로 둔 경우
    const th = threatenedPiece(m.before, mover);
    if (th && th.square !== m.from) {
      const still = hangingPiece(m.after, mover);
      if (still && still.square === th.square) extra.ignoredThreat = { piece: th.piece, square: th.square };
    }
    // 최선 수가 하는 일과 그 진행의 물질 결과
    if (bestLine && bestUci !== uci) {
      const bestSans = pvToSan(m.before, bestLine.pv, 8);
      extra.bestWhy = describeMove(m.before, bestLine.pv, settledLength(bestSans), extra.mateIn, moves[i - 1]?.captured ? { sq: moves[i - 1].to, value: VALUE[moves[i - 1].captured!] } : undefined);
      extra.bestLen = settledLength(bestSans);
      // 메이트를 허용한 수라면: 최선 수가 그 메이트를 막는다는 점을 먼저 말함
      const mateMove = after.lines[0]?.pv[0];
      if (allowedMate && mateMove && extra.bestWhy) {
        const c2 = new Chess(m.before);
        if (tryMove(c2, bestLine.pv[0])) {
          const mv = tryMove(c2, mateMove);
          if (!mv || !c2.isCheckmate()) {
            const ms = replySans[0] ?? '';
            const ko = extra.allowedMateIn === 1 ? `${ms} 메이트` : `${extra.allowedMateIn}수 메이트`;
            const t0 = extra.bestWhy.text;
            const keep = t0 && !/더 좋은 자리|전개/.test(t0);
            // 체크 대응 설명과 이어 붙일 때 '막아요'가 겹치지 않게: '사이를 막아 체크를 피하고, 상대의 …도 막아요'
            const text = keep && /피해요$/.test(t0) ? `${t0.replace(/피해요$/, '피하고')}, 상대의 ${ko}도 막아요` : `상대의 ${josa(ko, '을를')} 막아요${keep ? `, ${t0}` : ''}`;
            extra.bestWhy = { ...extra.bestWhy, text };
          }
        }
      } else if (extra.bestWhy && /더 좋은 자리|전개해요|중앙을 차지|더 활발/.test(extra.bestWhy.text) && extra.replyWhy && mateMove) {
        // 최선 수 설명이 막연하면: 둔 수 뒤 상대의 날카로운 수(잡기·위협)를 최선 수가 미리 막는지 확인
        // 위협만(잡기·노림·포크·체크 걸기·메이트·승격). 체크를 피하는 응수는 위협이 아님
        const sharp = /잡아|노려|포크|체크를 걸|메이트로|승격/.test(extra.replyWhy.text) && !/되잡아요|체크를 피해|체크한/.test(extra.replyWhy.text);
        if (sharp) {
          const c2 = new Chess(m.before);
          if (tryMove(c2, bestLine.pv[0])) {
            const opp = mover === 'w' ? 'b' : 'w';
            const blocked = !c2.moves({ verbose: true }).some((mv) => mv.lan.slice(0, 4) === mateMove.slice(0, 4));
            // 잡기 위협: 최선 수 뒤 그 칸의 내 기물이 비켰거나, 지키는 기물이 늘었으면 막은 것
            const to = mateMove.slice(2, 4) as Square;
            const target = new Chess(m.after).get(to);
            let defended = false;
            if (!blocked && target && target.color === mover) {
              const moved = c2.get(to)?.color !== mover;
              const defBefore = new Chess(m.after).attackers(to, mover).length;
              const defAfter = c2.attackers(to, mover).length;
              defended = moved || (defAfter > defBefore && c2.attackers(to, opp).length <= defAfter);
            }
            if (blocked || defended) extra.bestWhy = { ...extra.bestWhy, text: `상대의 ${josa(replySans[0] ?? '', '을를')} 미리 막아요` };
          }
        }
      }
    }
    if (cls === 'miss' && prev) extra.prevSan = moveLabel(prev.fenBefore, prev.san);
    if (loss >= 0.05) tags.push(...principleTags(m, i, phase));
    if (!tags.some((t) => t !== 'missedPunish')) tags.push('positional');
  }

  const mr: MoveReview = {
    ply: i + 1,
    color: mover,
    san: m.san,
    uci,
    fenBefore: m.before,
    fenAfter: m.after,
    evalBefore,
    evalAfter,
    winBefore,
    winAfter,
    loss,
    accuracy,
    bestUci,
    bestSan: bestUci ? (pvToSan(m.before, [bestUci], 1)[0] ?? null) : null,
    bestLine: bestLine ? pvToSan(m.before, bestLine.pv, 8) : [],
    bestScore: bestLine?.score,
    secondSan: second ? (pvToSan(m.before, [second.uci], 1)[0] ?? null) : null,
    secondScore: second?.score,
    replyLine: after.lines[0] ? pvToSan(m.after, after.lines[0].pv, 8) : [],
    cls,
    phase,
    tags,
    title: '',
    headline: '',
    notes: [],
    facts: [],
  };
  Object.assign(mr, explainMove(mr, extra));
  return mr;
}

function forkAfter(fen: string, uci: string): PieceSymbol[] {
  const c = new Chess(fen);
  try {
    const bm = c.move(uciToMove(uci));
    return forkTargets(c, bm.to).map((f) => f.piece);
  } catch {
    return [];
  }
}

function principleTags(m: Move, i: number, phase: Phase): Tag[] {
  const tags: Tag[] = [];
  const moveNo = Math.ceil((i + 1) / 2);
  const castling = m.before.split(' ')[2] ?? '-';
  const hasRights = m.color === 'w' ? /[KQ]/.test(castling) : /[kq]/.test(castling);
  if (m.piece === 'q' && moveNo <= 8 && !m.captured && phase === 'opening') tags.push('earlyQueen');
  if (m.piece === 'k' && !m.isKingsideCastle() && !m.isQueensideCastle() && hasRights && moveNo <= 15) tags.push('kingWalk');
  if (m.piece === 'p' && (m.from === 'f2' || m.from === 'f7') && moveNo <= 10) tags.push('fPawn');
  return tags;
}
