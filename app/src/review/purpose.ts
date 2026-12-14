// 수의 "목적"을 말로: 최선 수가 무엇을 하는지(피하기·지키기·공짜 기물·포크·체크…)와
// 수를 두기 직전 이미 공격받던 기물(위협)을 찾음.
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { PIECE_KO, VALUE, forkTargets, hangingPiece, josa, lineDelta, tryMove, uciToMove } from '../chess/util';

/** 차례만 바꾼 FEN(앙파상 칸 제거). 체크 중이면 null */
export function flipTurn(fen: string): string | null {
  const c = new Chess(fen);
  if (c.inCheck()) return null;
  const parts = fen.split(' ');
  parts[1] = parts[1] === 'w' ? 'b' : 'w';
  parts[3] = '-';
  try {
    return new Chess(parts.join(' ')).fen();
  } catch {
    return null;
  }
}

/** 수를 두기 직전, 둘 쪽(color)의 기물 중 상대가 이득 보며 잡을 수 있던 것(가장 비싼 것) */
export function threatenedPiece(fenBefore: string, color: Color): { square: Square; piece: PieceSymbol; san: string } | null {
  const f = flipTurn(fenBefore);
  return f ? hangingPiece(f, color) : null;
}

export interface Purpose {
  /** "공격받던 비숍을 피해요" 같은 짧은 설명(문장 끝 없이) */
  text: string;
  /** 이 수 + 엔진 진행 끝의 물질 변화(둔 쪽 기준, 양수=이득) */
  gain: number;
}

/**
 * 수 하나의 목적. pv: 그 수부터 시작하는 엔진 진행(UCI), len: 물질 계산에 쓸 수 수.
 * mateIn: 그 수가 메이트로 이어지면 몇 수인지.
 */
export function describeMove(fen: string, pv: string[], len: number, mateIn?: number): Purpose {
  const c = new Chess(fen);
  const me = c.turn();
  const uci = pv[0];
  const gainRaw = lineDelta(fen, pv.slice(0, Math.max(1, len)));
  const gain = me === 'w' ? gainRaw : -gainRaw;
  const threat = threatenedPiece(fen, me);
  const m = (() => {
    try {
      return c.move(uciToMove(uci));
    } catch {
      return null;
    }
  })();
  if (!m) return { text: '', gain };
  const parts: string[] = [];
  const piece = PIECE_KO[m.piece];
  if (m.san.includes('#')) return { text: '바로 체크메이트', gain };
  // 체크를 받고 있었다면: 피하기·잡기·막기
  if (new Chess(fen).inCheck()) {
    if (m.piece === 'k') parts.push('킹을 안전한 칸으로 피해요');
    else if (m.captured) parts.push(`체크한 ${josa(PIECE_KO[m.captured], '을를')} 잡아요`);
    else parts.push(`${josa(piece, '으로로')} 체크를 막아요`);
  }
  if (mateIn && mateIn > 0) parts.push(`${mateIn}수 메이트로 이어져요`);
  if (m.promotion) parts.push(`폰을 ${josa(PIECE_KO[m.promotion], '으로로')} 승격해요`);
  if (m.captured && !parts.some((p) => p.startsWith('체크한'))) {
    const free = gain >= VALUE[m.captured] - 0.5 && VALUE[m.captured] > 0;
    if (free) parts.push(`공짜 ${josa(PIECE_KO[m.captured], '을를')} 잡아요`);
    else if (gain >= 1) parts.push(`${josa(PIECE_KO[m.captured], '을를')} 잡아 물질 이득을 봐요`);
    else parts.push(`${josa(PIECE_KO[m.captured], '을를')} 잡아 교환해요`);
  }
  const wasCheck = new Chess(fen).inCheck();
  if (wasCheck) {
    /* 체크 상황은 위에서 설명 */
  } else if (threat && threat.square === m.from && !m.captured) parts.push(`공격받던 ${josa(PIECE_KO[threat.piece], '을를')} 안전한 칸으로 피해요`);
  else if (threat && threat.square !== m.from) {
    // 이 수 뒤에도 그 기물이 잡히는지(상대 차례) 확인
    const still = hangingPiece(c.fen(), me);
    if (!still || still.square !== threat.square) parts.push(`공격받던 ${josa(PIECE_KO[threat.piece], '을를')} 지켜요`);
  }
  const fork = forkTargets(c, m.to as Square).filter((t) => t.piece !== 'p');
  if (fork.length >= 2) {
    const names = fork.map((t) => PIECE_KO[t.piece]);
    const joined = names.slice(0, -1).map((n) => josa(n, '과와')).join(' ') + ' ' + names[names.length - 1];
    parts.push(`${josa(joined, '을를')} 동시에 공격해요(포크)`);
  }
  if (m.isKingsideCastle() || m.isQueensideCastle()) parts.push('캐슬링으로 킹을 안전하게 해요');
  if (m.san.includes('+') && !parts.some((p) => p.includes('메이트'))) parts.unshift('체크를 걸며');
  if (parts.length === 0 || (parts.length === 1 && parts[0] === '체크를 걸며')) {
    // 공격 대상: 이 기물이 새로 노리는, 나보다 비싸거나 지켜지지 않은 상대 기물
    const opp: Color = me === 'w' ? 'b' : 'w';
    let target: PieceSymbol | null = null;
    let targetSq = '';
    for (const row of c.board())
      for (const p of row) {
        if (!p || p.color !== opp || p.type === 'k') continue;
        if (!c.attackers(p.square, me).includes(m.to as Square)) continue;
        const defended = c.attackers(p.square, opp).length > 0;
        if (VALUE[p.type] > VALUE[m.piece] || !defended)
          if (!target || VALUE[p.type] > VALUE[target]) {
            target = p.type;
            targetSq = p.square;
          }
      }
    const ply = (parseInt(fen.split(' ')[5], 10) - 1) * 2 + (me === 'b' ? 1 : 0);
    const backRank = me === 'w' ? '1' : '8';
    if (target) parts.push(`${targetSq} ${josa(PIECE_KO[target], '을를')} 노려요`);
    else if (gain >= 1) parts.push('진행 끝에 물질을 얻어요');
    else if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === backRank && ply < 30) parts.push(`${josa(piece, '을를')} 전개해요`);
    else if (m.piece === 'p' && 'cdef'.includes(m.to[0]) && ply < 30) parts.push('폰으로 중앙을 차지해요');
    else if (m.piece === 'p' && passed(c, m.to as Square, me)) parts.push('통과한 폰을 전진시켜요');
    else parts.push(`${josa(piece, '을를')} 더 활발한 자리로 옮겨요`);
  }
  let text = parts.join(', ');
  text = text.replace('체크를 걸며, ', '체크를 걸며 ');
  if (text === '체크를 걸며') text = '체크를 걸어요';
  return { text, gain };
}

/** 둔 수 기준 시점에서 수 하나를 둔 뒤의 FEN(실패하면 null) */
export function after(fen: string, uci: string): string | null {
  const c = new Chess(fen);
  return tryMove(c, uci) ? c.fen() : null;
}

/** 통과한 폰인가(앞과 옆 줄에 상대 폰이 없음) */
function passed(c: Chess, sq: Square, me: Color): boolean {
  const f = sq.charCodeAt(0) - 97;
  const r = parseInt(sq[1], 10);
  for (const row of c.board())
    for (const p of row) {
      if (!p || p.type !== 'p' || p.color === me) continue;
      const pf = p.square.charCodeAt(0) - 97;
      const pr = parseInt(p.square[1], 10);
      if (Math.abs(pf - f) <= 1 && (me === 'w' ? pr > r : pr < r)) return false;
    }
  return true;
}
