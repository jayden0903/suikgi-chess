// 규칙 기반 한국어 코치: 수별 설명, 게임 요약, 배울 점.
import type { Color, PieceSymbol } from 'chess.js';
import { PIECE_KO, VALUE, formatLine, josa, moveLabel, sideName } from '../chess/util';
import type { Purpose } from './purpose';
import { CLS_INFO, TAG_INFO, BAD_CLS, type Fact, type Lesson, type MoveReview, type SideSummary, type Tag } from './types';
import { winFor } from './winprob';

export interface ExplainExtra {
  mateIn?: number; // 놓친 메이트 수
  allowedMateIn?: number; // 허용한 메이트 수
  lostPiece?: { piece: PieceSymbol; san: string; ply?: number };
  winPiece?: { piece: PieceSymbol; san: string };
  forkPieces?: PieceSymbol[];
  sacPiece?: PieceSymbol;
  opening?: string | null;
  /** 둔 수 + 보여주는 상대 진행을 따라갔을 때 둔 쪽의 물질 변화(폰=1, 양수=손해·음수=이득) */
  lineLoss?: number;
  /** 위 계산에 쓴(=보여줄) 상대 진행 수 */
  lineLen?: number;
  /** 희생하며 잡은 기물 */
  sacCaptured?: PieceSymbol;
  /** 어차피 잡힐 기물로 뭔가를 잡아 온 수 */
  desperado?: { piece: PieceSymbol; captured: PieceSymbol };
  /** 두기 직전부터 공격받던 기물을 그대로 둠 */
  ignoredThreat?: { piece: PieceSymbol; square: string };
  /** 최선 수가 하는 일과 그 진행의 물질 결과 */
  bestWhy?: Purpose;
  bestLen?: number;
  /** 둔 수 뒤 상대 첫 응수의 목적 */
  replyWhy?: Purpose;
  /** 놓침: 상대의 직전 (실수) 수 */
  prevSan?: string;
  /** 좋은 발견·묘수: 둔 수가 하는 일 */
  playedWhy?: Purpose;
}

/** 물질 손해를 말로: 1 → "폰 1개", 3 → "나이트·비숍 1개만큼" … */
export function materialKo(n: number): string {
  if (n >= 9) return `퀸 1개만큼(${n}점)`;
  if (n >= 5) return `룩 1개만큼(${n}점)`;
  if (n >= 3) return `나이트·비숍 1개만큼(${n}점)`;
  return `폰 ${n}개`;
}

const pct = (w: number) => `${Math.round(w * 100)}%`;

const HEADLINE: Record<MoveReview['cls'], (san: string) => string> = {
  book: (s) => `${s}: 정석 수예요`,
  brilliant: (s) => `${josa(s, '은는')} 묘수예요!`,
  great: (s) => `${josa(s, '은는')} 좋은 발견이에요!`,
  best: (s) => `${josa(s, '은는')} 최선수예요`,
  excellent: (s) => `${josa(s, '은는')} 훌륭한 수예요`,
  good: (s) => `${josa(s, '은는')} 괜찮은 수예요`,
  inaccuracy: (s) => `${josa(s, '은는')} 조금 부정확해요`,
  mistake: (s) => `${josa(s, '은는')} 실수예요`,
  miss: (s) => `${josa(s, '은는')} 기회를 놓친 수예요`,
  blunder: (s) => `${josa(s, '은는')} 큰 실수예요`,
};

export function explainMove(m: MoveReview, x: ExplainExtra): { title: string; headline: string; notes: string[]; facts: Fact[] } {
  const title = `${moveLabel(m.fenBefore, m.san)} — ${CLS_INFO[m.cls].ko}`;
  const headline = HEADLINE[m.cls](m.san);
  const notes: string[] = [];
  const best = m.bestSan ?? '';
  switch (m.cls) {
    case 'book':
      notes.push(`알려진 오프닝 수순이에요${x.opening ? ` (${x.opening})` : ''}.`);
      break;
    case 'brilliant': {
      const sp = x.sacPiece ?? 'n';
      if (x.sacCaptured && VALUE[sp] > VALUE[x.sacCaptured])
        notes.push(
          `${josa(PIECE_KO[x.sacCaptured], '을를')} 잡으면서 ${josa(PIECE_KO[sp], '을를')} 내주는 희생수예요(${VALUE[sp]}점을 주고 ${VALUE[x.sacCaptured]}점을 받음). 물질은 손해지만 엔진 평가로는 형세가 좋아져요(${sideName(m.color)} 승률 ${pct(m.winAfter)}).`,
        );
      else notes.push(`${josa(PIECE_KO[sp], '을를')} 내주는 희생수예요. 물질은 손해지만 엔진 평가로는 형세가 좋아져요(${sideName(m.color)} 승률 ${pct(m.winAfter)}).`);
      if (m.replyLine.length) notes.push(`예상 진행: ${formatLine(m.fenAfter, m.replyLine.slice(0, 5))}`);
      break;
    }
    case 'great':
      if (x.playedWhy?.text && !/더 좋은 자리/.test(x.playedWhy.text)) notes.push(`${m.san}: ${x.playedWhy.text}.`);
      notes.push('이 장면에서 형세를 지키는 거의 유일한 수를 찾았어요.');
      if (m.secondSan) notes.push(`다른 수(예: ${m.secondSan})였다면 승률이 크게 떨어졌을 거예요.`);
      break;
    case 'best':
      if (m.san.includes('#')) notes.push('체크메이트로 게임을 끝냈어요.');
      else if (x.mateIn) notes.push(`${x.mateIn}수 메이트로 이어지는 수예요.`);
      else notes.push('엔진이 고른 1순위 수예요.');
      break;
    case 'excellent':
      notes.push(`최선과 거의 같은 수예요. 엔진은 ${josa(best, '을를')} 근소하게 더 선호해요${x.bestWhy?.text && !/더 좋은 자리/.test(x.bestWhy.text) ? ` (${x.bestWhy.text})` : ''}.`);
      break;
    case 'good':
      notes.push(`나쁘지 않지만 ${josa(best, '이가')} 조금 더 정확했어요${x.bestWhy?.text && !/더 좋은 자리/.test(x.bestWhy.text) ? `: ${x.bestWhy.text}` : ''}.`);
      break;
    default:
      notes.push(...badNotes(m, x));
  }
  if (x.desperado && !BAD_CLS.includes(m.cls))
    notes.unshift(`어차피 잡힐 ${josa(PIECE_KO[x.desperado.piece], '으로로')} ${josa(PIECE_KO[x.desperado.captured], '이가')}라도 잡아 왔어요(데스페라도). 희생이 아니라 손해를 줄인 수예요.`.replace('가라도', '라도'));
  return { title, headline, notes, facts: buildFacts(m, x) };
}

const sanKey = (s?: string) => (s ?? '').replace(/[+#!?]/g, '');
/** '무방비' 설명이 보여줄 수순과 맞는가: 바로 잡히는 경우는 엔진 응수가 그 잡기이고, 실제로 2점 이상 잃어야 함 */
function hangingConsistent(m: MoveReview, x: ExplainExtra): boolean {
  const lp = x.lostPiece;
  if (!lp) return false;
  if ((x.lineLoss ?? 2) < 2) return false;
  if ((lp.ply ?? 1) <= 1) return sanKey(lp.san) === sanKey(m.replyLine[0]);
  return true;
}

function badNotes(m: MoveReview, x: ExplainExtra): string[] {
  const out: string[] = [];
  const best = m.bestSan ?? '';
  const t = new Set<Tag>(m.tags);
  const why = x.bestWhy?.text;
  if (t.has('missedPunish')) {
    const prev = x.prevSan ? `상대의 직전 수 ${josa(x.prevSan, '은는')} 실수였어요` : '상대가 직전에 실수했어요';
    out.push(`${prev}. 응징하는 수는 ${best}${why ? ` — ${why}${gainText(x.bestWhy)}` : ''}. 이 기회를 놓쳤어요.`);
  }
  const threatLost = x.ignoredThreat && x.lostPiece && x.lostPiece.piece === x.ignoredThreat.piece && (x.lostPiece.ply ?? 1) <= 1 && hangingConsistent(m, x);
  if (x.ignoredThreat && !t.has('allowedMate'))
    out.push(
      `${x.ignoredThreat.square}의 ${josa(PIECE_KO[x.ignoredThreat.piece], '이가')} 이미 공격받고 있었는데 피하거나 지키지 않았어요${
        threatLost && x.lostPiece ? `. 상대가 바로 ${josa(moveLabel(m.fenAfter, x.lostPiece.san), '으로로')} 잡아요` : ''
      }.`,
    );
  if (t.has('allowedMate') && x.allowedMateIn) {
    const line = m.replyLine.slice(0, Math.min(7, x.allowedMateIn * 2 - 1));
    out.push(`상대에게 ${x.allowedMateIn}수 메이트를 허용했어요${line.length ? `: ${formatLine(m.fenAfter, line)}` : '.'}`);
  }
  if (t.has('missedMate') && x.mateIn) {
    const line = m.bestLine.slice(0, Math.min(7, x.mateIn * 2 - 1));
    out.push(`${x.mateIn}수 메이트가 있었어요: ${formatLine(m.fenBefore, line)}`);
  }
  if (t.has('hanging') && x.lostPiece && !threatLost && hangingConsistent(m, x)) {
    const lp = x.lostPiece;
    if (!lp.ply || lp.ply <= 1)
      out.push(`${josa(PIECE_KO[lp.piece], '이가')} 무방비가 됐어요. 상대가 바로 ${josa(moveLabel(m.fenAfter, lp.san), '으로로')} 잡을 수 있어요.`);
    else out.push(`${josa(PIECE_KO[lp.piece], '을를')} 잃게 돼요: ${formatLine(m.fenAfter, m.replyLine.slice(0, lp.ply))}`);
  }
  if (why) {
    /* 최선 수 설명(아래)이 포크·기물 획득을 함께 말함 */
  } else if (t.has('missedFork') && x.forkPieces?.length)
    out.push(
      `${josa(best, '이가')} ${josa(x.forkPieces.map((p) => PIECE_KO[p]).join('·'), '을를')}${x.forkPieces.length > 1 ? ' 동시에' : ''} 공격하는 포크였어요.`,
    );
  else if (t.has('missedWin') && x.winPiece) out.push(`${josa(best, '으로로')} ${josa(PIECE_KO[x.winPiece.piece], '을를')} 얻을 수 있었어요.`);
  for (const tag of ['earlyQueen', 'kingWalk', 'fPawn'] as Tag[]) if (t.has(tag)) out.push(TAG_INFO[tag].tip);
  // "이대로 두면 어떻게 되나": 상대 최선 진행 + 물질 손해 + 승률 변화(메이트 허용·수순을 이미 보여준 경우 제외)
  const lineShown = t.has('allowedMate') || (t.has('hanging') && (x.lostPiece?.ply ?? 1) > 1 && hangingConsistent(m, x));
  if (!lineShown && m.replyLine.length) {
    const loss = x.lineLoss ?? 0;
    const what = loss >= 1 ? `${materialKo(loss)} 손해예요` : loss <= -1 ? `${materialKo(-loss)} 이득이지만 형세는 나빠져요` : '물질은 같아도 형세가 나빠져요';
    const rw = x.replyWhy?.text ?? '';
    // 단순한 체크 대응(킹 피하기·사이 막기)은 당연한 수라 말하지 않음
    const sharp = /잡아|잡으며|빼내요|노려|포크|체크|메이트|승격|피해요|막아요|희생|되찾는/.test(rw) && !/더 활발한|더 좋은 자리|전개|중앙/.test(rw) && !/^(킹을 안전한 칸으로 피해요|사이를 막아 체크를 피해요)$/.test(rw);
    // 바로 위에서 같은 수(무방비 기물을 잡는 수)를 이미 말했으면 생략
    const said = [x.lostPiece?.san].filter(Boolean).some((sn) => sn!.replace(/[+#]/g, '') === (m.replyLine[0] ?? '').replace(/[+#]/g, ''));
    const intro = sharp && !said && m.replyLine[0] ? `상대는 ${josa(m.replyLine[0], '으로로')} ${rw}. ` : '';
    out.push(`${intro}이대로 두면: ${formatLine(m.fenAfter, m.replyLine.slice(0, x.lineLen ?? 4))} → ${what}. ${sideName(m.color)} 승률 ${pct(m.winBefore)} → ${pct(m.winAfter)}.`);
  }
  // 어떻게 했어야 하나: 최선 수가 하는 일(놓침·포크·획득 설명에서 이미 말했으면 생략)
  const told = t.has('missedPunish') || t.has('missedMate') || (!why && (t.has('missedFork') || (t.has('missedWin') && x.winPiece)));
  if (best && m.bestUci !== m.uci && !told) {
    // 조용한 수라 목적을 한마디로 말하기 어려우면 엔진이 보는 진행을 보여 줌
    if (why && /더 좋은 자리로/.test(why) && m.bestLine.length >= 3)
      out.push(`최선은 ${best}: ${why}. 예상 진행: ${formatLine(m.fenBefore, m.bestLine.slice(0, 4))}${m.winBefore >= 0.3 ? ` (승률 ${pct(m.winBefore)} 그대로)` : ''}.`);
    else if (why) {
      const g = gainText(x.bestWhy);
      // 이득 양을 괄호로 따로 말하면 '이득을 봐요'는 겹치므로 줄임
      const w = g ? why.replace(/잡아 (물질 )?이득을 봐요/, '잡아요') : why;
      out.push(`최선은 ${best}: ${w}${g}.`);
    }
    else out.push(`${josa(best, '이가')} 더 나은 수였어요.`);
  }
  return out;
}

function gainText(p?: Purpose): string {
  if (!p || p.gain < 1 || p.text.includes('진행 끝에')) return '';
  return ` (진행 끝에 ${materialKo(p.gain)} 이득)`;
}

/** 게임 한 줄 요약 */
export function summarize(moves: MoveReview[], white: SideSummary, black: SideSummary, result?: string, termination?: string): string {
  if (moves.length === 0) return '분석할 수가 없습니다.';
  let worst: MoveReview | null = null;
  for (const m of moves) if (!worst || m.loss > worst.loss) worst = m;
  const acc = `정확도 백 ${white.accuracy.toFixed(1)} · 흑 ${black.accuracy.toFixed(1)}.`;
  const how = termination && termination !== 'Normal' && !/won|drawn|abandon/i.test(termination) ? `${josa(termination, '으로로')} ` : '';
  const res = result === '1-0' ? ` ${how}백 승.` : result === '0-1' ? ` ${how}흑 승.` : result === '1/2-1/2' ? ` ${how}무승부.` : '';
  if ((!worst || worst.loss < 0.1) && moves.length < 16) return `${Math.ceil(moves.length / 2)}수 만에 끝난 짧은 게임이라 평가할 장면이 많지 않습니다.${res}`;
  if (!worst || worst.loss < 0.1) {
    // 큰 실수 한 번 없이도 작은 부정확한 수가 쌓여 진 경우
    const loser: Color | null = result === '1-0' ? 'b' : result === '0-1' ? 'w' : null;
    if (loser) {
      const lm = moves.filter((m) => m.color === loser);
      const small = lm.filter((m) => BAD_CLS.includes(m.cls)).length;
      if ((lm[0]?.winBefore ?? 0.5) >= 0.3 && small >= 2)
        return `${josa(sideName(loser), '은는')} 큰 실수 한 번보다 작은 부정확한 수 ${small}번이 쌓이면서 조금씩 밀렸습니다. ${acc}${res}`;
    }
    if (!moves.some((m) => m.cls === 'blunder' || m.cls === 'mistake')) return `양쪽 모두 큰 실수 없이 둔 깔끔한 게임이었습니다. ${acc}${res}`;
    return `승부를 가른 큰 실수는 없었습니다. ${acc}${res}`;
  }
  const who = sideName(worst.color);
  const opp = sideName(worst.color === 'w' ? 'b' : 'w');
  // 그 장면의 최선 수와 하는 일(사실 항목의 '최선'에서)
  const bf = worst.facts.find((f) => f.k === '최선');
  const best = bf ? ` 그 장면의 최선은 ${bf.text.replace(/ · 승률 \d+%$/, '')}.` : worst.bestSan ? ` 그 장면의 최선은 ${worst.bestSan}.` : '';
  return `${moveLabel(worst.fenBefore, worst.san)}(${who}의 ${CLS_INFO[worst.cls].ko})에서 흐름이 ${opp} 쪽으로 크게 넘어갔습니다.${best} ${acc}${res}`;
}

/** 사용자 기준 "이번 게임에서 배울 점" (최대 3개). 이번 게임의 실제 장면을 예로 듦 */
export function buildLessons(moves: MoveReview[], user: Color, side: SideSummary): Lesson[] {
  const mine = moves.filter((m) => m.color === user);
  const bad = mine.filter((m) => BAD_CLS.includes(m.cls));
  const byTag = (tag: Tag) => bad.filter((m) => m.tags.includes(tag));
  const cands: (Lesson & { score: number })[] = [];
  const add = (score: number, l: Lesson) => cands.push({ ...l, score });
  const label = (m: MoveReview) => moveLabel(m.fenBefore, m.san);
  const list = (arr: string[]) => arr.slice(0, 2).join(', ');
  const more = (arr: unknown[]) => (arr.length > 2 ? ` 이런 장면이 모두 ${arr.length}번 있었어요.` : '');
  // 사실 항목에서 잃은 기물 이름 찾기
  const lostName = (m: MoveReview) => {
    for (const f of m.facts) {
      const a = /^(폰|나이트|비숍|룩|퀸) 무방비/.exec(f.text);
      if (a) return a[1];
      const b = /^공격받던 \S+ (폰|나이트|비숍|룩|퀸)/.exec(f.text);
      if (b) return b[1];
    }
    return null;
  };

  const hanging = byTag('hanging');
  if (hanging.length)
    add(100 + hanging.length, {
      title: '기물을 공짜로 내주지 마세요',
      body: `${
        hanging.length === 1
          ? `${josa(`${label(hanging[0])}${lostName(hanging[0]) ? `에서 ${lostName(hanging[0])}` : '에서 기물'}`, '을를')} 그냥 내줬어요.`
          : `${list(hanging.map((m) => `${label(m)}${lostName(m) ? `에서 ${lostName(m)}` : ''}`))}처럼 기물을 그냥 내준 수가 있었어요.${more(hanging)}`
      } ${TAG_INFO.hanging.tip} 두기 직전 3초만 "상대가 지금 무엇을 잡을 수 있지?"를 확인하는 습관이 레이팅을 가장 빨리 올립니다.`,
      plies: hanging.map((m) => m.ply),
      action: 'puzzles',
    });
  const allowedMate = byTag('allowedMate');
  if (allowedMate.length)
    add(98, {
      title: '킹 안전을 먼저 챙기세요',
      body: `${list(allowedMate.map((m) => `${label(m)} 뒤 ${m.replyLine[0] ?? ''}`))}처럼 메이트를 허용한 장면이 있었어요.${more(allowedMate)} ${TAG_INFO.allowedMate.tip}`,
      plies: allowedMate.map((m) => m.ply),
      action: 'puzzles',
    });
  const missedMate = byTag('missedMate');
  if (missedMate.length)
    add(92, {
      title: '체크메이트 기회를 찾는 연습',
      body: `${josa(list(missedMate.map((m) => `${label(m)} 대신 ${m.bestSan}`)), '으로로')} 메이트를 노릴 수 있었어요.${more(missedMate)} ${TAG_INFO.missedMate.tip}`,
      plies: missedMate.map((m) => m.ply),
      action: 'puzzles',
    });
  // 응징을 놓친 수는 '상대 실수를 응징하세요'에서 다루므로 전술 기회에서는 뺌
  const punish = byTag('missedPunish');
  const tactics = [...byTag('missedWin'), ...byTag('missedFork')].filter((m, i, a) => a.indexOf(m) === i && !punish.includes(m));
  if (tactics.length)
    add(85 + tactics.length, {
      title: '전술 기회를 놓치고 있어요',
      body: `${josa(list(tactics.map((m) => `${label(m)} 대신 ${m.bestSan}`)), '으로로')} 물질을 얻을 수 있었어요.${more(tactics)} ${TAG_INFO.missedWin.tip} 특히 ${TAG_INFO.missedFork.tip}`,
      plies: tactics.map((m) => m.ply).sort((a, b) => a - b),
      action: 'puzzles',
    });
  if (punish.length)
    add(80 + punish.length, {
      title: '상대 실수를 응징하세요',
      body: `${josa(
        list(
          punish.map((m) => {
            const prev = moves[m.ply - 2];
            return prev ? `상대 ${label(prev)} 뒤에는 ${m.bestSan}` : `${m.bestSan}`;
          }),
        ),
        '이가',
      )} 정답이었어요.${more(punish)} ${TAG_INFO.missedPunish.tip}`,
      plies: punish.map((m) => m.ply),
      action: 'review',
    });
  const principles = [...byTag('earlyQueen'), ...byTag('kingWalk'), ...byTag('fPawn')];
  if (principles.length)
    add(65, {
      title: '오프닝 원칙 지키기',
      body: `${list(principles.map((m) => label(m)))}처럼 원칙에서 벗어난 수가 있었어요.${more(principles)} 중앙(e4·d4·e5·d5)을 폰으로 차지하고, 나이트와 비숍을 먼저 전개하고, 빨리 캐슬링하세요. 같은 기물을 두 번 움직이거나 퀸을 일찍 꺼내는 건 피하세요.`,
      plies: principles.map((m) => m.ply),
      action: 'review',
    });
  if (side.phase.opening !== null && side.phase.opening < 70 && !principles.length)
    add(55, {
      title: '오프닝 정확도를 높이세요',
      body: `오프닝 정확도가 ${side.phase.opening.toFixed(0)}%였습니다. 자주 두는 오프닝 하나를 정해 처음 6~8수의 목적(중앙, 전개, 캐슬링)을 이해해 보세요. 학습 탭의 오프닝 연습이 도움이 돼요.`,
      plies: mine.filter((m) => m.phase === 'opening' && BAD_CLS.includes(m.cls)).map((m) => m.ply),
      action: 'review',
    });
  if (side.phase.endgame !== null && side.phase.endgame < 70)
    add(60, {
      title: '엔드게임 기술',
      body: `엔드게임 정확도가 ${side.phase.endgame.toFixed(0)}%였습니다. 엔드게임에서는 킹을 중앙으로 끌고 나와 적극적으로 쓰고, 통과한 폰은 밀고, 룩은 통과한 폰 뒤에 두세요. 학습 탭의 엔드게임 강의를 추천해요.`,
      plies: mine.filter((m) => m.phase === 'endgame' && BAD_CLS.includes(m.cls)).map((m) => m.ply),
      action: 'bot',
    });
  const positional = bad.filter((m) => m.tags.length === 1 && m.tags[0] === 'positional');
  if (positional.length >= 2)
    add(45, {
      title: '계획 세우기',
      body: `${list(positional.map((m) => `${label(m)} 대신 ${m.bestSan}`))}처럼 전술 실수는 아니지만 형세를 조금씩 잃은 수가 있었어요.${more(positional)} ${TAG_INFO.positional.tip} 각 장면에서 "최선 수가 하는 일"을 읽어 보세요.`,
      plies: positional.map((m) => m.ply),
      action: 'review',
    });
  if (cands.length === 0 && mine.length < 8) {
    add(10, {
      title: '끝까지 둬 보세요',
      body: `이번 게임은 내 수가 ${mine.length}수뿐이라 배울 점을 찾기 어려워요. 끝까지 두면 실수 분석과 훈련 계획이 더 정확해져요.`,
      plies: [],
      action: 'bot',
    });
  } else if (cands.length === 0) {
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

/** 손해·이득을 짧게 */
function materialShort(loss: number): string {
  const n = Math.abs(loss);
  const what = n >= 9 ? '퀸급' : n >= 5 ? '룩급' : n >= 3 ? '기물 1개' : `폰 ${n}개`;
  return loss > 0 ? `${what} 손해 (−${n})` : `${what} 이득에도 형세 악화 (+${n})`;
}

const PRINCIPLE: Partial<Record<Tag, string>> = { earlyQueen: '퀸 조기 출격', kingWalk: '캐슬링 전 킹 이동', fPawn: 'f폰 조기 전진' };

/** 화면용 사실 목록: 원인 → 결과 → 최선 (나쁜 수), 정석·희생·유일한 수 (좋은 수) */
export function buildFacts(m: MoveReview, x: ExplainExtra): Fact[] {
  const f: Fact[] = [];
  const best = m.bestSan ?? '';
  const bestFact = (): Fact => ({
    k: '최선',
    text: `${best}${x.bestWhy?.text ? ` — ${x.bestWhy.text}` : ''} · 승률 ${pct(m.winBefore)}`,
    tone: 'good',
    line: { src: 'best', len: Math.min(Math.max(x.bestLen ?? 0, 4), m.bestLine.length) },
  });
  switch (m.cls) {
    case 'book':
      f.push({ k: '정석', text: x.opening ?? '알려진 오프닝 수순', tone: 'info' });
      break;
    case 'brilliant':
      f.push({
        k: '희생',
        text: `${x.sacCaptured ? `${josa(PIECE_KO[x.sacCaptured], '을를')} 잡고 ` : ''}${PIECE_KO[x.sacPiece ?? 'n']} 희생 · 승률 ${pct(m.winAfter)}`,
        tone: 'good',
        line: { src: 'reply', len: Math.min(6, m.replyLine.length) },
      });
      break;
    case 'great': {
      const w2 = m.secondScore ? winFor(m.secondScore, m.color) : null;
      f.push({ k: '유일한 수', text: m.secondSan && w2 !== null ? `차선 ${m.secondSan}였다면 승률 ${pct(w2)}` : '형세를 지키는 유일한 수', tone: 'good' });
      break;
    }
    case 'best':
      if (m.san.includes('#')) f.push({ k: '체크메이트', text: '게임 끝', tone: 'good' });
      else if (x.mateIn) f.push({ k: '메이트', text: `${x.mateIn}수 메이트로 이어짐`, tone: 'good', line: { src: 'reply', len: Math.min(x.mateIn * 2 - 1, m.replyLine.length) } });
      break;
    case 'excellent':
    case 'good':
      if (best && m.bestUci !== m.uci) f.push({ ...bestFact(), tone: 'info' });
      break;
    default: {
      const t = new Set<Tag>(m.tags);
      if (t.has('missedPunish')) f.push({ k: '놓침', text: `${x.prevSan ? `상대 ${x.prevSan} 실수를` : '상대 실수를'} 응징하지 못함`, tone: 'bad' });
      if (x.ignoredThreat && !t.has('allowedMate')) f.push({ k: '원인', text: `공격받던 ${x.ignoredThreat.square} ${josa(PIECE_KO[x.ignoredThreat.piece], '을를')} 방치`, tone: 'bad' });
      if (t.has('allowedMate') && x.allowedMateIn)
        f.push({ k: '원인', text: `${x.allowedMateIn}수 메이트 허용`, tone: 'bad', line: { src: 'reply', len: Math.min(x.allowedMateIn * 2 - 1, m.replyLine.length) } });
      if (t.has('missedMate') && x.mateIn)
        f.push({ k: '원인', text: `${x.mateIn}수 메이트를 놓침`, tone: 'bad', line: { src: 'best', len: Math.min(x.mateIn * 2 - 1, m.bestLine.length) } });
      const threatLostF = x.ignoredThreat && x.lostPiece && x.lostPiece.piece === x.ignoredThreat.piece && (x.lostPiece.ply ?? 1) <= 1 && hangingConsistent(m, x);
      if (t.has('hanging') && x.lostPiece && !threatLostF && hangingConsistent(m, x))
        f.push({ k: '원인', text: `${PIECE_KO[x.lostPiece.piece]} 무방비`, tone: 'bad', line: { src: 'reply', len: Math.min(x.lostPiece.ply ?? 1, m.replyLine.length) } });
      if (x.bestWhy?.text) {
        /* 최선 항목에 포함 */
      } else if (t.has('missedFork') && x.forkPieces?.length)
        f.push({ k: '원인', text: `${best} 포크(${x.forkPieces.map((p) => PIECE_KO[p]).join('·')})를 놓침`, tone: 'bad', line: { src: 'best', len: Math.min(3, m.bestLine.length) } });
      else if (t.has('missedWin') && x.winPiece)
        f.push({ k: '원인', text: `${best}로 ${PIECE_KO[x.winPiece.piece]} 획득 가능`, tone: 'bad', line: { src: 'best', len: Math.min(3, m.bestLine.length) } });
      for (const tag of ['earlyQueen', 'kingWalk', 'fPawn'] as Tag[]) if (t.has(tag)) f.push({ k: '원칙', text: PRINCIPLE[tag]!, tone: 'info' });
      const lineShown = t.has('allowedMate');
      if (!lineShown && m.replyLine.length) {
        const loss = x.lineLoss ?? 0;
        const what = Math.abs(loss) >= 1 ? materialShort(loss) : '형세 악화';
        f.push({ k: '결과', text: `${what} · 승률 ${pct(m.winBefore)} → ${pct(m.winAfter)}`, tone: 'bad', line: { src: 'reply', len: Math.min(x.lineLen ?? 4, m.replyLine.length) } });
      }
      if (best && m.bestUci !== m.uci) f.push(bestFact());
    }
  }
  return f;
}
