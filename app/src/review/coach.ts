// 규칙 기반 한국어 코치: 수별 설명, 게임 요약, 배울 점.
import type { Color, PieceSymbol } from 'chess.js';
import { PIECE_KO, josa, moveLabel, sideName } from '../chess/util';
import { formatScore } from './winprob';
import { CLS_INFO, TAG_INFO, BAD_CLS, type Lesson, type MoveReview, type SideSummary, type Tag } from './types';

export interface ExplainExtra {
  mateIn?: number; // 놓친 메이트 수
  allowedMateIn?: number; // 허용한 메이트 수
  lostPiece?: { piece: PieceSymbol; san: string };
  winPiece?: { piece: PieceSymbol; san: string };
  forkPieces?: PieceSymbol[];
  sacPiece?: PieceSymbol;
  opening?: string | null;
}

export function explainMove(m: MoveReview, x: ExplainExtra): { title: string; notes: string[] } {
  const info = CLS_INFO[m.cls];
  const title = `${moveLabel(m.fenBefore, m.san)} — ${info.ko}${info.sym ? ' ' + info.sym : ''}`;
  const notes: string[] = [];
  const best = m.bestSan ?? '';
  switch (m.cls) {
    case 'book':
      notes.push(`정석 수입니다${x.opening ? ` (${x.opening})` : ''}. 오프닝 이론대로 두고 있어요.`);
      break;
    case 'brilliant':
      notes.push(
        `${josa(PIECE_KO[x.sacPiece ?? 'n'], '을를')} 희생하는 묘수! 물질은 내주지만 엔진 평가상 오히려 형세가 좋아집니다.`,
      );
      if (m.replyLine.length) notes.push(`예상 진행: ${m.replyLine.slice(0, 5).join(' ')}`);
      break;
    case 'great':
      notes.push('좋은 발견! 이 포지션에서 형세를 지키는 거의 유일한 수를 찾았어요.');
      if (m.secondSan && m.secondScore)
        notes.push(`다른 수(예: ${m.secondSan})를 뒀다면 평가가 ${formatScore(m.secondScore)}까지 떨어졌을 거예요.`);
      break;
    case 'best':
      if (m.san.includes('#')) notes.push('체크메이트! 게임을 끝내는 수입니다.');
      else if (x.mateIn) notes.push(`${x.mateIn}수 메이트로 이어지는 최선수입니다.`);
      else if (m.san.includes('x')) notes.push('엔진 최선수입니다. 정확한 잡기예요.');
      else notes.push('엔진이 고른 최선수입니다.');
      break;
    case 'excellent':
      notes.push(`최선에 아주 가까운 수입니다. 엔진은 ${josa(best, '을를')} 근소하게 더 선호합니다.`);
      break;
    case 'good':
      notes.push(`무난한 수지만 ${josa(best, '이가')} 조금 더 좋았습니다.`);
      break;
    default:
      notes.push(...badNotes(m, x));
  }
  return { title, notes };
}

function badNotes(m: MoveReview, x: ExplainExtra): string[] {
  const out: string[] = [];
  const best = m.bestSan ?? '';
  const t = new Set<Tag>(m.tags);
  if (t.has('missedPunish')) out.push('상대가 직전에 실수했는데, 그 기회를 살리지 못했습니다.');
  if (t.has('allowedMate') && x.allowedMateIn)
    out.push(
      `이 수 이후 상대에게 ${x.allowedMateIn}수 메이트가 생겼습니다${
        m.replyLine.length ? ` (${m.replyLine.slice(0, Math.min(5, x.allowedMateIn * 2 - 1)).join(' ')})` : ''
      }.`,
    );
  if (t.has('missedMate') && x.mateIn)
    out.push(`${josa(best, '으로로')} 시작하는 ${x.mateIn}수 메이트가 있었습니다.`);
  if (t.has('hanging') && x.lostPiece)
    out.push(
      `${josa(PIECE_KO[x.lostPiece.piece], '을를')} 잃게 됩니다. 상대는 ${josa(x.lostPiece.san, '으로로')} 잡을 수 있어요.`,
    );
  if (t.has('missedFork') && x.forkPieces?.length)
    out.push(
      `${josa(best, '이가')} ${josa(x.forkPieces.map((p) => PIECE_KO[p]).join('·'), '을를')}${
        x.forkPieces.length > 1 ? ' 동시에' : ''
      } 공격하는 포크였습니다.`,
    );
  else if (t.has('missedWin') && x.winPiece)
    out.push(`${josa(best, '으로로')} ${josa(PIECE_KO[x.winPiece.piece], '을를')} 얻을 수 있었습니다.`);
  for (const tag of ['earlyQueen', 'kingWalk', 'fPawn'] as Tag[]) if (t.has(tag)) out.push(TAG_INFO[tag].tip);
  if (out.length === 0 || t.has('positional')) {
    out.push(
      `평가가 ${formatScore(m.evalBefore)} → ${josa(formatScore(m.evalAfter), '으로로')} ${sideName(
        m.color,
      )}에게 불리해졌습니다. ${josa(best, '이가')} 더 나은 수였습니다.`,
    );
  }
  return out;
}

/** 게임 한 줄 요약 */
export function summarize(moves: MoveReview[], white: SideSummary, black: SideSummary, result?: string, termination?: string): string {
  if (moves.length === 0) return '분석할 수가 없습니다.';
  let worst: MoveReview | null = null;
  for (const m of moves) if (!worst || m.loss > worst.loss) worst = m;
  const acc = `정확도 백 ${white.accuracy.toFixed(1)} · 흑 ${black.accuracy.toFixed(1)}.`;
  const how = termination && termination !== 'Normal' && !/won|drawn|abandon/i.test(termination) ? `${josa(termination, '으로로')} ` : '';
  const res = result === '1-0' ? ` ${how}백 승.` : result === '0-1' ? ` ${how}흑 승.` : result === '1/2-1/2' ? ` ${how}무승부.` : '';
  if (!worst || worst.loss < 0.1) return `양쪽 모두 큰 실수 없이 둔 깔끔한 게임이었습니다. ${acc}${res}`;
  const who = sideName(worst.color);
  const opp = sideName(worst.color === 'w' ? 'b' : 'w');
  return `${moveLabel(worst.fenBefore, worst.san)}(${who}의 ${CLS_INFO[worst.cls].ko})에서 흐름이 ${opp} 쪽으로 크게 넘어갔습니다. ${acc}${res}`;
}

/** 사용자 기준 "이번 게임에서 배울 점" (최대 3개) */
export function buildLessons(moves: MoveReview[], user: Color, side: SideSummary): Lesson[] {
  const mine = moves.filter((m) => m.color === user);
  const bad = mine.filter((m) => BAD_CLS.includes(m.cls));
  const byTag = (tag: Tag) => bad.filter((m) => m.tags.includes(tag)).map((m) => m.ply);
  const cands: (Lesson & { score: number })[] = [];
  const add = (score: number, l: Lesson) => cands.push({ ...l, score });

  const hanging = byTag('hanging');
  if (hanging.length)
    add(100 + hanging.length, {
      title: '기물을 공짜로 내주지 마세요',
      body: `이번 게임에서 기물을 그냥 내준 수가 ${hanging.length}번 있었습니다. ${TAG_INFO.hanging.tip} 두기 직전 3초만 "상대가 지금 무엇을 잡을 수 있지?"를 확인하는 습관이 레이팅을 가장 빨리 올립니다.`,
      plies: hanging,
      action: 'puzzles',
    });
  const allowedMate = byTag('allowedMate');
  if (allowedMate.length)
    add(98, {
      title: '킹 안전을 먼저 챙기세요',
      body: `상대에게 메이트를 허용한 장면이 ${allowedMate.length}번 있었습니다. ${TAG_INFO.allowedMate.tip}`,
      plies: allowedMate,
      action: 'puzzles',
    });
  const missedMate = byTag('missedMate');
  if (missedMate.length)
    add(92, {
      title: '체크메이트 기회를 찾는 연습',
      body: `메이트를 놓친 장면이 ${missedMate.length}번 있었습니다. ${TAG_INFO.missedMate.tip}`,
      plies: missedMate,
      action: 'puzzles',
    });
  const tactics = [...byTag('missedWin'), ...byTag('missedFork')].filter((v, i, a) => a.indexOf(v) === i);
  if (tactics.length)
    add(85 + tactics.length, {
      title: '전술 기회를 놓치고 있어요',
      body: `물질을 얻을 수 있던 장면을 ${tactics.length}번 놓쳤습니다. ${TAG_INFO.missedWin.tip} 특히 ${TAG_INFO.missedFork.tip}`,
      plies: tactics.sort((a, b) => a - b),
      action: 'puzzles',
    });
  const punish = byTag('missedPunish');
  if (punish.length)
    add(75, {
      title: '상대 실수를 응징하세요',
      body: `상대가 실수한 직후 기회를 살리지 못한 장면이 ${punish.length}번 있었습니다. ${TAG_INFO.missedPunish.tip}`,
      plies: punish,
      action: 'review',
    });
  const principles = [...byTag('earlyQueen'), ...byTag('kingWalk'), ...byTag('fPawn')];
  if (principles.length)
    add(65, {
      title: '오프닝 원칙 지키기',
      body: '중앙(e4·d4·e5·d5)을 폰으로 차지하고, 나이트와 비숍을 먼저 전개하고, 빨리 캐슬링하세요. 같은 기물을 두 번 움직이거나 퀸을 일찍 꺼내는 건 피하세요.',
      plies: principles,
      action: 'review',
    });
  if (side.phase.opening !== null && side.phase.opening < 70 && !principles.length)
    add(55, {
      title: '오프닝 정확도를 높이세요',
      body: `오프닝 정확도가 ${side.phase.opening.toFixed(0)}%였습니다. 자주 두는 오프닝 하나를 정해 처음 6~8수의 목적(중앙, 전개, 캐슬링)을 이해해 보세요.`,
      plies: mine.filter((m) => m.phase === 'opening' && BAD_CLS.includes(m.cls)).map((m) => m.ply),
      action: 'review',
    });
  if (side.phase.endgame !== null && side.phase.endgame < 70)
    add(60, {
      title: '엔드게임 기술',
      body: `엔드게임 정확도가 ${side.phase.endgame.toFixed(0)}%였습니다. 엔드게임에서는 킹을 적극적으로 중앙으로 쓰고, 통과한 폰은 밀고, 룩은 폰 뒤에 두세요.`,
      plies: mine.filter((m) => m.phase === 'endgame' && BAD_CLS.includes(m.cls)).map((m) => m.ply),
      action: 'bot',
    });
  const positional = bad.filter((m) => m.tags.length === 1 && m.tags[0] === 'positional').map((m) => m.ply);
  if (positional.length >= 2)
    add(45, {
      title: '계획 세우기',
      body: `전술 실수는 아니지만 형세를 조금씩 잃은 수가 ${positional.length}번 있었습니다. ${TAG_INFO.positional.tip} 엔진 추천 라인과 비교해 보며 "왜 이 수가 더 좋은지"를 생각해 보세요.`,
      plies: positional,
      action: 'review',
    });
  if (cands.length === 0) {
    add(10, {
      title: '훌륭한 게임!',
      body:
        side.accuracy >= 85
          ? `정확도 ${side.accuracy.toFixed(1)}%. 큰 실수 없이 잘 두었습니다. 한 단계 강한 봇에 도전해 보세요.`
          : '큰 실수 없이 두었습니다. 다음에는 더 강한 상대와 두며 정확도를 유지해 보세요.',
      plies: [],
      action: 'bot',
    });
  }
  return cands
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ score: _s, ...l }) => l);
}
