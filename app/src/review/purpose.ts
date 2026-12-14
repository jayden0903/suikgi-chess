// 수의 "목적"을 말로: 최선 수가 무엇을 하는지(피하기·지키기·공짜 기물·포크·체크…)와
// 수를 두기 직전 이미 공격받던 기물(위협)을 찾음.
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import { PIECE_KO, VALUE, forkTargets, hangingPiece, isHanging, josa, lineDelta, tryMove, uciToMove } from '../chess/util';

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

/** 둘 쪽(color)의 기물 중 상대가 이득 보며 잡을 수 있던 모든 칸(두기 직전 기준) */
export function threatenedSquares(fenBefore: string, color: Color): Set<string> {
  const f = flipTurn(fenBefore);
  const out = new Set<string>();
  if (!f) return out;
  const c = new Chess(f);
  const opp: Color = color === 'w' ? 'b' : 'w';
  for (const row of c.board())
    for (const p of row) {
      if (!p || p.color !== color || p.type === 'k' || VALUE[p.type] < 3) continue;
      if (!c.attackers(p.square, opp).length) continue;
      if (isHanging(f, p.square)) out.add(p.square);
    }
  return out;
}

/** fen(그 기물 쪽 차례)에서 from의 기물이 잡지 않고 안전하게 피할 칸이 있었는지 */
export function couldEscape(fen: string, from: Square): boolean {
  return new Chess(fen).moves({ square: from, verbose: true }).some((x) => {
    if (x.captured) return false;
    const t = new Chess(fen);
    t.move(x.san);
    return !isHanging(t.fen(), x.to as Square);
  });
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
export function describeMove(fen: string, pv: string[], len: number, mateIn?: number, retake?: { sq: string; value: number }): Purpose {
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
  const opp: Color = me === 'w' ? 'b' : 'w';
  const wasCheck = new Chess(fen).inCheck();
  // 체크를 받고 있었다면: 피하기·잡기·막기
  if (wasCheck) {
    const b0 = new Chess(fen);
    let ksq: Square | null = null;
    for (const row of b0.board()) for (const p of row) if (p && p.type === 'k' && p.color === me) ksq = p.square;
    const checkers = ksq ? b0.attackers(ksq, opp) : [];
    const epSq = m.isEnPassant() ? ((m.to[0] + m.from[1]) as Square) : null;
    if (m.captured && (checkers.includes(m.to as Square) || (epSq && checkers.includes(epSq)))) parts.push(`체크한 ${josa(PIECE_KO[m.captured], '을를')} 잡아요`);
    else if (m.piece === 'k' && m.captured) parts.push(`킹이 ${josa(PIECE_KO[m.captured], '을를')} 잡으며 체크를 피해요`);
    else if (m.piece === 'k') parts.push('킹을 안전한 칸으로 피해요');
    else parts.push('사이를 막아 체크를 피해요');
  }
  if (mateIn && mateIn > 0) parts.push(`${mateIn}수 메이트로 이어져요`);
  if (m.promotion) parts.push(`폰을 ${josa(PIECE_KO[m.promotion], '으로로')} 승격해요`);
  // 잡기: 되잡을 수 있는지와 기물 값으로 구분
  if (m.captured && !wasCheck) {
    const cap = PIECE_KO[m.captured];
    const before = new Chess(fen);
    const attackerOfThreat = threat && before.attackers(threat.square as Square, opp).includes(m.to as Square);
    // 실제로 되잡을 수 있는 합법수가 있는지(핀·킹이 지켜진 칸으로 못 가는 것 반영)
    const recapture = c.moves({ verbose: true }).some((x) => x.to === m.to);
    const canEscape = () => couldEscape(fen, m.from as Square);
    // 되잡기: 상대가 방금 잡은 칸에서, 상대가 잡은 것보다 비싸지 않은 기물을 잡아 교환을 마무리
    if (retake && m.to === retake.sq && VALUE[m.captured] <= retake.value) parts.push(`${josa(cap, '을를')} 되잡아요`);
    else if (threat && threat.square === m.from && !(recapture && VALUE[m.piece] > VALUE[m.captured] && canEscape())) {
      const tp = PIECE_KO[threat.piece];
      if (!recapture) parts.push(`공격받던 ${josa(tp, '이가')} ${josa(cap, '을를')} 잡고 빠져나와요`);
      else if (VALUE[m.piece] > VALUE[m.captured]) parts.push(`어차피 잡힐 ${josa(tp, '으로로')} ${josa(cap, '이가')}라도 잡아요`.replace('가라도', '라도'));
      else if (VALUE[m.piece] < VALUE[m.captured]) parts.push(gain > 0 ? `공격받던 ${josa(tp, '으로로')} 더 비싼 ${josa(cap, '을를')} 잡아요` : `공격받던 ${josa(tp, '으로로')} ${josa(cap, '을를')} 잡아요`);
      else parts.push(`공격받던 ${josa(tp, '으로로')} ${josa(cap, '을를')} 잡아 맞바꿔요`);
    }
    else if (attackerOfThreat) parts.push(`${josa(PIECE_KO[threat!.piece], '을를')} 노리던 ${josa(cap, '을를')} 잡아요`);
    else if (!recapture && gain >= VALUE[m.captured] - 0.5) parts.push(`공짜 ${josa(cap, '을를')} 잡아요`);
    else if (!recapture) parts.push(`${josa(cap, '을를')} 잡아요`);
    else if (VALUE[m.captured] > VALUE[m.piece]) parts.push(gain > 0 ? `${piece}보다 비싼 ${josa(cap, '을를')} 잡아 이득을 봐요` : `${josa(cap, '을를')} 잡아요`);
    else if (VALUE[m.captured] === VALUE[m.piece]) parts.push(`${josa(cap, '을를')} 잡아 맞바꿔요`);
    else if (gain < 0) parts.push(`${josa(piece, '을를')} 내주고 ${josa(cap, '을를')} 잡아요`);
    else parts.push(gain >= 1 ? `${josa(cap, '을를')} 잡아 물질 이득을 봐요` : `${josa(cap, '을를')} 잡아요`);
  }
  if (!wasCheck && threat && !m.captured) {
    if (threat.square === m.from) {
      const tp = josa(PIECE_KO[threat.piece], '을를');
      if (!isHanging(c.fen(), m.to as Square)) parts.push(`공격받던 ${tp} 안전한 칸으로 피해요`);
      // 옮긴 칸에서도 잡힐 수 있음: 엔진 진행으로 희생인지, 잡으면 되찾는 수인지 구분
      else if (gain < 0 && pv[1]?.slice(2, 4) === m.to) parts.push(`공격받던 ${tp} ${m.to}에 내줘요(희생)`);
      else if (pv[1]?.slice(2, 4) === m.to) parts.push(`공격받던 ${tp} ${josa(m.to, '으로로')} 옮겨요(잡으면 되찾는 수가 있어요)`);
      else parts.push(`공격받던 ${tp} ${josa(m.to, '으로로')} 옮겨요`);
    }
    else if (!m.san.includes('+')) {
      // 이 수 뒤에 그 기물이 더는 이득 보며 잡히지 않아야 지킨 것. 체크는 잠깐 막을 뿐 지킨 게 아니므로 제외
      if (!isHanging(c.fen(), threat.square)) parts.push(`공격받던 ${threat.square} ${josa(PIECE_KO[threat.piece], '을를')} 지켜요`);
    }
  }
  const fork = forkTargets(c, m.to as Square).filter((t) => t.piece !== 'p');
  if (fork.length >= 2) {
    const checking = m.san.includes('+');
    // 체크를 걸며 하는 포크는 '체크를 걸며 X도 함께 노려요'(킹을 목록에 다시 적지 않음)
    const shown = checking ? fork.filter((t) => t.piece !== 'k') : fork;
    const counts = new Map<string, number>();
    for (const t of shown) counts.set(PIECE_KO[t.piece], (counts.get(PIECE_KO[t.piece]) ?? 0) + 1);
    const names = [...counts].map(([n, k]) => (k > 1 ? `${n} ${k}개` : n));
    const joined = names.length <= 1 ? names[0] ?? '' : names.length === 2 ? `${josa(names[0], '과와')} ${names[1]}` : names.join(', ');
    if (joined) parts.push(checking ? `${joined}도 함께 노려요(포크)` : `${josa(joined, '을를')} 동시에 공격해요(포크)`);
  }
  if (m.isKingsideCastle() || m.isQueensideCastle()) parts.push('캐슬링으로 킹을 안전하게 해요');
  if (m.san.includes('+') && !wasCheck && !parts.some((p) => p.includes('메이트'))) parts.unshift('체크를 걸며');
  if (parts.length === 0 || (parts.length === 1 && parts[0] === '체크를 걸며')) parts.push(quietPurpose(fen, c, m, me, opp, gain));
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

/** 조용한 수의 목적: 노리는 기물 → 길 열기 → 지키기 → 열린 줄·7랭크 → 전개·중앙 → 킹 → 일반 */
function quietPurpose(fen: string, c: Chess, m: Move, me: Color, opp: Color, gain: number): string {
  const before = new Chess(fen);
  const piece = PIECE_KO[m.piece];
  const ply = (parseInt(fen.split(' ')[5], 10) - 1) * 2 + (me === 'b' ? 1 : 0);
  const backRank = me === 'w' ? '1' : '8';
  // 내 기물이 노리는 상대 기물(나보다 비싸거나 같거나, 지켜지지 않은 것). 이 수로 새로 생긴 것만
  const targets = (board: Chess, onlyFrom?: Square) => {
    const out: { sq: Square; piece: PieceSymbol; by: Square }[] = [];
    for (const row of board.board())
      for (const p of row) {
        if (!p || p.color !== opp || p.type === 'k') continue;
        const atk = board.attackers(p.square, me).filter((a) => !onlyFrom || a === onlyFrom);
        if (!atk.length) continue;
        const defended = board.attackers(p.square, opp).length > 0;
        const cheapest = Math.min(...atk.map((a) => VALUE[board.get(a)!.type] || 100));
        if (cheapest <= VALUE[p.type] || !defended) out.push({ sq: p.square, piece: p.type, by: atk[0] });
      }
    return out.sort((a, b) => VALUE[b.piece] - VALUE[a.piece]);
  };
  const was = new Set(targets(before).map((t) => t.sq));
  const now = targets(c).filter((t) => !was.has(t.sq));
  const direct = now.find((t) => c.attackers(t.sq, me).includes(m.to as Square));
  if (direct) return `${direct.sq} ${josa(PIECE_KO[direct.piece], '을를')} 노려요`;
  if (now.length) {
    const t = now[0];
    const opened = c.attackers(t.sq, me).some((a) => a !== m.to && !before.attackers(t.sq, me).includes(a));
    return opened
      ? `길을 열어 ${t.sq} ${josa(PIECE_KO[t.piece], '을를')} 노리게 해요`
      : `${t.sq} ${josa(PIECE_KO[t.piece], '을를')} 지키던 수비를 끊어 노리게 해요`;
  }
  // 지키기: 공격받는데 지키는 기물이 부족했던 내 기물을 지킴
  for (const row of c.board())
    for (const p of row) {
      if (!p || p.color !== me || p.type === 'k' || p.type === 'p' || p.square === m.to) continue;
      const atk = c.attackers(p.square, opp).length;
      if (!atk) continue;
      const defB = before.attackers(p.square, me).length;
      const defA = c.attackers(p.square, me).length;
      const cheapest = Math.min(...c.attackers(p.square, opp).map((a) => VALUE[c.get(a)!.type] || 100));
      if (defA > defB && defB < atk && defA >= atk && cheapest >= VALUE[p.type]) return `공격받는 ${p.square} ${josa(PIECE_KO[p.type], '을를')} 지켜요`;
    }
  // 상대 킹 주변 칸을 더 많이 노리게 됨(공격 준비)
  const ksq = (() => {
    for (const row of c.board()) for (const p of row) if (p && p.type === 'k' && p.color === opp) return p.square;
    return null;
  })();
  if (ksq && m.piece !== 'k') {
    const ring = (b: Chess) => {
      const f = ksq.charCodeAt(0) - 97,
        r = parseInt(ksq[1], 10) - 1;
      let n = 0;
      for (let df = -1; df <= 1; df++)
        for (let dr = -1; dr <= 1; dr++) {
          const nf = f + df,
            nr = r + dr;
          if (nf < 0 || nf > 7 || nr < 0 || nr > 7) continue;
          n += b.attackers((String.fromCharCode(97 + nf) + (nr + 1)) as Square, me).length;
        }
      return n;
    };
    if (ring(c) - ring(before) >= 2) return '상대 킹 주변을 노려요';
  }
  const seventh = me === 'w' ? '7' : '2';
  if (m.piece === 'r' && m.to[1] === seventh && m.from[1] !== seventh) return '룩이 7랭크로 들어가요';
  if (m.piece === 'r' && m.from[0] !== m.to[0]) {
    const file = m.to[0];
    let mine = 0,
      theirs = 0;
    for (const row of c.board())
      for (const p of row) if (p && p.type === 'p' && p.square[0] === file) p.color === me ? mine++ : theirs++;
    if (!mine && !theirs) return '룩으로 열린 줄을 차지해요';
    if (!mine) return '룩으로 반쯤 열린 줄을 차지해요';
  }
  if (gain >= 1) return '진행 끝에 물질을 얻어요';
  if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === backRank && ply < 30) return `${josa(piece, '을를')} 전개해요`;
  if (m.piece === 'p' && 'cdef'.includes(m.to[0]) && ply < 30) {
    // d·e폰이 중앙 4칸(d4·e4·d5·e5)에 들어가면 '차지', 나머지(c·f폰 등)는 중앙을 받치는 수
    const center = 'de'.includes(m.to[0]) && '45'.includes(m.to[1]);
    return center ? '폰으로 중앙을 차지해요' : '폰으로 중앙을 받쳐요';
  }
  if (m.piece === 'p' && passed(c, m.to as Square, me)) return '통과한 폰을 전진시켜요';
  if (m.piece === 'k') {
    let heavy = 0;
    for (const row of c.board()) for (const p of row) if (p && p.type !== 'k' && p.type !== 'p') heavy++;
    const dist = (sq: string) => Math.max(Math.abs(sq.charCodeAt(0) - 100.5), Math.abs(parseInt(sq[1], 10) - 4.5));
    if (heavy <= 4 && dist(m.to) < dist(m.from)) return '킹을 중앙 쪽으로 활발하게 써요';
    if (heavy > 4) return '킹을 미리 안전한 칸으로 옮겨요';
  }
  // 전초기지: 상대 진영에서 내 폰이 지키고, 상대 폰이 다시는 쫓아낼 수 없는 칸
  if ((m.piece === 'n' || m.piece === 'b') && outpost(c, m.to as Square, me)) return `${josa(piece, '을를')} 상대 폰이 쫓아낼 수 없는 ${m.to} 칸에 세워요`;
  // 룩·퀸 겹치기
  if ((m.piece === 'r' || m.piece === 'q') && m.from[0] !== m.to[0]) {
    for (let r = 1; r <= 8; r++) {
      const sq = (m.to[0] + r) as Square;
      if (sq === m.to) continue;
      const p = c.get(sq);
      if (p && p.color === me && (p.type === 'r' || p.type === 'q') && !(p.type === 'q' && m.piece === 'q') && clearBetween(c, sq, m.to as Square))
        return `${m.to[0]}줄에 ${m.piece === 'r' && p.type === 'r' ? '룩 두 개를' : '룩과 퀸을'} 겹쳐 힘을 모아요`;
    }
  }
  // 예방: 폰으로 상대 기물이 오려던 칸을 막음 (예: h3으로 비숍의 g4를 막기)
  if (m.piece === 'p') {
    const fl = flipTurn(fen);
    if (fl) {
      const theirs = new Chess(fl).moves({ verbose: true }).filter((x) => x.piece !== 'p' && x.piece !== 'k' && !x.captured);
      const blocked = theirs.find((x) => {
        if (!c.attackers(x.to as Square, me).some((a) => a === m.to)) return false;
        if (before.attackers(x.to as Square, me).some((a) => before.get(a)?.type === 'p')) return false;
        // 상대가 실제로 그 칸에 왔을 때 이 폰으로 정말 잡을 수 있어야 함(핀 등)
        const t = new Chess(c.fen());
        if (!tryMove(t, x.from + x.to)) return false;
        return t.moves({ verbose: true }).some((y) => y.from === m.to && y.to === x.to);
      });
      if (blocked) return `상대 ${josa(PIECE_KO[blocked.piece], '이가')} ${blocked.to} 칸으로 오지 못하게 미리 막아요`;
    }
    if (m.to[1] === (me === 'w' ? '5' : '4') || m.to[1] === (me === 'w' ? '6' : '3')) return '폰을 밀어 공간을 넓혀요';
  }
  // 활동 범위: 기물이 움직일 수 있는 칸이 크게 늘어남
  if (m.piece !== 'p') {
    // 실제로 둘 수 있는 수의 개수(핀·체크 반영). 둔 뒤에는 차례를 바꿔서 셈
    const fl = flipTurn(c.fen());
    const a = before.moves({ square: m.from as Square }).length,
      b = fl ? new Chess(fl).moves({ square: m.to as Square }).length : -1;
    if (b >= 0 && b - a >= 3) return `${josa(piece, '이가')} 갈 수 있는 칸을 ${a}칸에서 ${b}칸으로 늘려요`;
  }
  return `${josa(piece, '을를')} 더 좋은 자리로 옮겨요`;
}

/** sq가 상대 진영 칸이고, 내 폰이 지키며, 상대 폰이 앞으로 와서 공격할 수 없는지 */
function outpost(c: Chess, sq: Square, me: Color): boolean {
  const f = sq.charCodeAt(0) - 97,
    r = parseInt(sq[1], 10);
  if (me === 'w' ? r < 4 || r > 6 : r < 3 || r > 5) return false;
  if (!c.attackers(sq, me).some((a) => c.get(a)?.type === 'p')) return false;
  for (const df of [-1, 1]) {
    const nf = f + df;
    if (nf < 0 || nf > 7) continue;
    for (let rr = 1; rr <= 8; rr++) {
      const p = c.get((String.fromCharCode(97 + nf) + rr) as Square);
      if (p && p.type === 'p' && p.color !== me && (me === 'w' ? rr > r : rr < r)) return false;
    }
  }
  return true;
}

function clearBetween(c: Chess, a: Square, b: Square): boolean {
  const lo = Math.min(+a[1], +b[1]),
    hi = Math.max(+a[1], +b[1]);
  for (let r = lo + 1; r < hi; r++) if (c.get((a[0] + r) as Square)) return false;
  return true;
}
