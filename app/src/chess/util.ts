import { Chess, type Color, type PieceSymbol, type Square, type Move } from 'chess.js';

export const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export const PIECE_KO: Record<PieceSymbol, string> = {
  p: '폰',
  n: '나이트',
  b: '비숍',
  r: '룩',
  q: '퀸',
  k: '킹',
};

/** 받침 유무에 따라 을/를, 이/가, 으로/로 선택 */
export function josa(word: string, pair: '을를' | '이가' | '은는' | '으로로' | '과와'): string {
  const last = word.charCodeAt(word.length - 1);
  let hasBatchim = false;
  let rieul = false;
  if (last >= 0xac00 && last <= 0xd7a3) {
    const jong = (last - 0xac00) % 28;
    hasBatchim = jong !== 0;
    rieul = jong === 8;
  } else {
    // 영문/숫자/기호(체스 기보): 읽는 소리 기준 근사
    const ch = word.replace(/[+#!?]+$/, '').slice(-1).toLowerCase();
    hasBatchim = /[136780lmnr]/.test(ch);
    rieul = /[178l]/.test(ch);
  }
  switch (pair) {
    case '을를':
      return word + (hasBatchim ? '을' : '를');
    case '이가':
      return word + (hasBatchim ? '이' : '가');
    case '은는':
      return word + (hasBatchim ? '은' : '는');
    case '과와':
      return word + (hasBatchim ? '과' : '와');
    case '으로로':
      return word + (hasBatchim && !rieul ? '으로' : '로');
  }
}

/** 백 기준 물질 차(폰=1) */
export function materialBalance(chess: Chess): number {
  let s = 0;
  for (const row of chess.board()) {
    for (const p of row) {
      if (!p) continue;
      s += (p.color === 'w' ? 1 : -1) * VALUE[p.type];
    }
  }
  return s;
}

/** 킹·폰을 제외한 기물 수(엔드게임 판정용) */
export function minorMajorCount(chess: Chess): number {
  let n = 0;
  for (const row of chess.board()) for (const p of row) if (p && p.type !== 'k' && p.type !== 'p') n++;
  return n;
}

export function uciToMove(uci: string) {
  return {
    from: uci.slice(0, 2) as Square,
    to: uci.slice(2, 4) as Square,
    promotion: (uci.length > 4 ? uci[4] : undefined) as PieceSymbol | undefined,
  };
}

export function moveToUci(m: Pick<Move, 'from' | 'to' | 'promotion'>): string {
  return m.from + m.to + (m.promotion ?? '');
}

/** 안전하게 수를 두고 Move 반환(불법이면 null) */
export function tryMove(chess: Chess, uci: string): Move | null {
  try {
    return chess.move(uciToMove(uci));
  } catch {
    return null;
  }
}

/** UCI 수열 → SAN 수열 */
export function pvToSan(fen: string, pv: string[], max = 8): string[] {
  const c = new Chess(fen);
  const out: string[] = [];
  for (const u of pv.slice(0, max)) {
    const m = tryMove(c, u);
    if (!m) break;
    out.push(m.san);
  }
  return out;
}

/** 기보 표기: "12. Nf3" / "12... Nf6" */
export function moveLabel(fen: string, san: string): string {
  const parts = fen.split(' ');
  const n = parts[5] ?? '1';
  return parts[1] === 'w' ? `${n}. ${san}` : `${n}... ${san}`;
}

/** SAN 수열을 번호 붙은 문자열로 */
export function formatLine(fen: string, sans: string[]): string {
  const parts = fen.split(' ');
  let n = parseInt(parts[5] ?? '1', 10);
  let white = parts[1] === 'w';
  const out: string[] = [];
  sans.forEach((s, i) => {
    if (white) out.push(`${n}. ${s}`);
    else out.push(i === 0 ? `${n}... ${s}` : s);
    if (!white) n++;
    white = !white;
  });
  return out.join(' ');
}

export interface PvMaterialResult {
  /** 수열을 따라간 뒤 물질 변화(백 기준) */
  delta: number;
  /** 수열 중 처음 잡힌 기물 정보 */
  captures: { by: Color; piece: PieceSymbol; square: Square; san: string; ply: number; cum: number }[];
}

/**
 * fen에서 pv를 plies 만큼 따라가며 물질 변화를 계산.
 * 교환 도중에 멈추지 않도록 마지막 수가 잡기면 최대 4수 더 진행.
 */
export function pvMaterial(fen: string, pv: string[], plies = 6): PvMaterialResult {
  const c = new Chess(fen);
  const start = materialBalance(c);
  const captures: PvMaterialResult['captures'] = [];
  let i = 0;
  for (; i < pv.length; i++) {
    const m = tryMove(c, pv[i]);
    if (!m) break;
    if (m.captured)
      captures.push({ by: m.color, piece: m.captured, square: m.to, san: m.san, ply: i, cum: materialBalance(c) - start });
    if (i + 1 >= plies) {
      const extend = m.captured || m.isPromotion();
      if (!extend || i + 1 >= plies + 4) {
        i++;
        break;
      }
    }
  }
  return { delta: materialBalance(c) - start, captures };
}

/** 특정 칸의 기물이 공격하는 상대 기물들(가치 3 이상 또는 킹) */
export function forkTargets(chess: Chess, square: Square): { square: Square; piece: PieceSymbol }[] {
  const me = chess.get(square);
  if (!me) return [];
  const opp: Color = me.color === 'w' ? 'b' : 'w';
  const out: { square: Square; piece: PieceSymbol }[] = [];
  let check = false;
  for (const row of chess.board()) {
    for (const p of row) {
      if (!p || p.color === me.color) continue;
      if (!chess.attackers(p.square, me.color).includes(square)) continue;
      if (p.type === 'k') {
        check = true;
        out.push({ square: p.square, piece: p.type });
        continue;
      }
      if (VALUE[p.type] < 3) continue;
      // 의미 있는 표적: 공격하는 기물보다 비싸거나(나이트는 같은 값도), 지켜지지 않은 기물. 킹이 포크할 때는 안 지켜진 것만
      const defended = chess.attackers(p.square, opp).length > 0;
      const worth = me.type === 'k' ? !defended : VALUE[p.type] > VALUE[me.type] || (me.type === 'n' && VALUE[p.type] >= 3) || !defended;
      if (worth) out.push({ square: p.square, piece: p.type });
    }
  }
  // 표적을 실제로 잡을 수 있어야 함(포크한 기물이 핀에 묶였으면 아님): 차례를 내게 돌린 국면에서 확인
  if (out.length >= 2) {
    const f = chess.fen().split(' ');
    f[1] = me.color;
    f[3] = '-';
    let mine: Square[] | null = null;
    try {
      mine = new Chess(f.join(' '), { skipValidation: true })
        .moves({ square, verbose: true })
        .filter((m) => m.captured)
        .map((m) => m.to as Square);
    } catch {
      mine = null;
    }
    if (mine) {
      const can = mine;
      const kept = out.filter((t) => t.piece === 'k' || can.includes(t.square));
      out.length = 0;
      out.push(...kept);
    }
  }
  // 포크한 기물을 상대가 그냥 이득 보며 잡을 수 있으면 포크가 아님(체크여도 그 기물을 잡아 체크를 풀 수 있으면 같음)
  if (out.length >= 2) {
    const defended = chess.attackers(square, me.color).length > 0;
    let capturers: number[];
    if (check) {
      // 체크 중이면 실제로 둘 수 있는 잡기만(핀 등 고려)
      capturers = chess
        .moves({ verbose: true })
        .filter((m) => m.to === square && m.captured)
        .map((m) => VALUE[m.piece] || 100);
    } else capturers = chess.attackers(square, opp).map((a) => VALUE[chess.get(a)!.type] || 100);
    if (capturers.length) {
      const cheapest = Math.min(...capturers);
      if (!defended || cheapest < VALUE[me.type]) return [];
    }
  }
  return out;
}

export function sideName(c: Color) {
  return c === 'w' ? '백' : '흑';
}

export function kingSquare(chess: Chess, color: Color): Square | null {
  for (const row of chess.board()) for (const p of row) if (p && p.type === 'k' && p.color === color) return p.square;
  return null;
}

/**
 * 수열에서 "결정적으로" 잃은/얻은 기물: 해당 색 기준 누적 물질이 가장 낮아지는(lose) / 높아지는(gain) 잡기.
 * 교환 중 잠깐 잡혔다가 되찾는 기물을 잘못 지목하지 않기 위함.
 */
export function decisiveCapture(
  res: PvMaterialResult,
  pov: Color,
  kind: 'lose' | 'gain',
  maxPly = 99,
): PvMaterialResult['captures'][number] | undefined {
  const sgn = pov === 'w' ? 1 : -1;
  let best: PvMaterialResult['captures'][number] | undefined;
  for (const c of res.captures) {
    if (c.ply > maxPly) continue;
    const isOpp = c.by !== pov;
    if (kind === 'lose' ? !isOpp : isOpp) continue;
    if (!best) best = c;
    else if (kind === 'lose' ? c.cum * sgn < best.cum * sgn : c.cum * sgn > best.cum * sgn) best = c;
  }
  return best;
}

/**
 * sq의 기물을 (차례인) 상대가 실제 합법수로 이득 보며 잡을 수 있는지.
 * 더 싼 기물로 잡거나, 잡은 뒤 되잡을 합법수가 없으면 이득. 핀·체크 모두 반영
 */
export function isHanging(fen: string, sq: Square): { san: string } | null {
  const c = new Chess(fen);
  const p = c.get(sq);
  if (!p || p.type === 'k' || c.turn() === p.color) return null;
  const caps = c
    .moves({ verbose: true })
    .filter((m) => m.to === sq && m.captured)
    .sort((a, b) => (VALUE[a.piece] || 100) - (VALUE[b.piece] || 100));
  if (!caps.length) return null;
  const first = caps[0];
  const val = (k: PieceSymbol) => VALUE[k] || 100;
  if (val(first.piece) < VALUE[p.type]) return { san: first.san };
  // 교환 계산(SEE): 양쪽이 가장 싼 기물부터 그 칸에서 번갈아 잡는다고 보고 처음 잡는 쪽의 이득을 셈(배터리 반영)
  const gains = [VALUE[p.type]];
  const t = new Chess(fen);
  t.move(first.san);
  let onSq = val(first.piece);
  for (let d = 1; d < 10; d++) {
    const next = t
      .moves({ verbose: true })
      .filter((m) => m.to === sq && m.captured)
      .sort((a, b) => val(a.piece) - val(b.piece))[0];
    if (!next) break;
    gains.push(onSq - gains[d - 1]);
    onSq = val(next.piece);
    t.move(next.san);
  }
  for (let d = gains.length - 1; d > 0; d--) gains[d - 1] = -Math.max(-gains[d - 1], gains[d]);
  return gains[0] > 0 ? { san: first.san } : null;
}

/**
 * 지정한 색의 "무방비/손해 교환" 기물(가치 3 이상) 탐지.
 * 공격받는데 지키는 기물이 없거나, 더 싼 기물에게 공격받는 경우.
 * 반환: 가장 비싼 기물과 그것을 잡는 상대의 가장 싼 수(SAN)
 */
export function hangingPiece(fen: string, color: Color): { square: Square; piece: PieceSymbol; san: string } | null {
  const c = new Chess(fen);
  if (c.turn() === color) return null; // 상대 차례여야 의미 있음
  const opp: Color = color === 'w' ? 'b' : 'w';
  let found: { square: Square; piece: PieceSymbol; san: string; v: number } | null = null;
  for (const row of c.board()) {
    for (const p of row) {
      if (!p || p.color !== color || p.type === 'k' || VALUE[p.type] < 3) continue;
      if (!c.attackers(p.square, opp).length) continue;
      const h = isHanging(fen, p.square);
      if (!h) continue;
      if (!found || VALUE[p.type] > found.v) found = { square: p.square, piece: p.type, san: h.san, v: VALUE[p.type] };
    }
  }
  return found ? { square: found.square, piece: found.piece, san: found.san } : null;
}

/** fen에서 UCI 수열을 정확히 그만큼 두었을 때의 물질 변화(백 기준) */
export function lineDelta(fen: string, ucis: string[]): number {
  const c = new Chess(fen);
  const start = materialBalance(c);
  for (const u of ucis) if (!tryMove(c, u)) break;
  return materialBalance(c) - start;
}

/** 보여줄 수순 길이: 기본 4수, 잡기·체크로 끝나면 교환이 끝날 때까지 최대 8수 */
export function settledLength(sans: string[], base = 4, max = 8): number {
  let L = Math.min(base, sans.length);
  while (L < Math.min(max, sans.length) && /[x+]/.test(sans[L - 1])) L++;
  return L;
}
