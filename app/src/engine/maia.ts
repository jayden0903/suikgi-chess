// Maia(사람 대국으로 학습한 lc0 신경망, CSSLab, GPL-3.0) 정책망을 순수 JS로 실행.
// 구조: 입력 112평면 → 3×3 컨볼루션 64필터 → SE 잔차 블록 6개 → 정책 헤드(3×3 컨볼루션 2개, 80평면).
// 가중치는 scripts/maia/convert.py가 배치 정규화를 접어 넣은 float16 바이너리.
import { Chess, type Color, type Square } from 'chess.js';

const C = 64; // 필터 수
const BLOCKS = 6;
const SE_H = 8;
const POLICY_PLANES = 80;

export interface MaiaNet {
  input: { w: Float32Array; b: Float32Array };
  blocks: { w1: Float32Array; b1: Float32Array; w2: Float32Array; b2: Float32Array; se1: Float32Array; seb1: Float32Array; se2: Float32Array; seb2: Float32Array }[];
  pol1: { w: Float32Array; b: Float32Array };
  pol: { w: Float32Array; b: Float32Array };
}

function half(h: number): number {
  const s = h & 0x8000 ? -1 : 1;
  const e = (h >> 10) & 0x1f;
  const f = h & 0x3ff;
  if (e === 0) return s * f * 2 ** -24;
  if (e === 31) return f ? NaN : s * Infinity;
  return s * (1 + f / 1024) * 2 ** (e - 15);
}

/** float16 바이너리 → 신경망 */
export function parseMaia(buf: ArrayBuffer): MaiaNet {
  const u16 = new Uint16Array(buf);
  const all = new Float32Array(u16.length);
  for (let i = 0; i < u16.length; i++) all[i] = half(u16[i]);
  let p = 0;
  const take = (n: number) => {
    const a = all.subarray(p, p + n);
    p += n;
    return a;
  };
  const input = { w: take(C * 112 * 9), b: take(C) };
  const blocks: MaiaNet['blocks'] = [];
  for (let k = 0; k < BLOCKS; k++) {
    const w1 = take(C * C * 9),
      b1 = take(C),
      w2 = take(C * C * 9),
      b2 = take(C);
    blocks.push({ w1, b1, w2, b2, se1: take(SE_H * C), seb1: take(SE_H), se2: take(2 * C * SE_H), seb2: take(2 * C) });
  }
  const pol1 = { w: take(C * C * 9), b: take(C) };
  const pol = { w: take(POLICY_PLANES * C * 9), b: take(POLICY_PLANES) };
  if (p !== all.length) throw new Error(`Maia 가중치 크기가 맞지 않음: ${p} != ${all.length}`);
  return { input, blocks, pol1, pol };
}

/** 3×3 컨볼루션(8×8, 패딩 1). x: [cin][64] → [cout][64] */
function conv3(x: Float32Array, cin: number, w: Float32Array, b: Float32Array, cout: number, out: Float32Array) {
  for (let o = 0; o < cout; o++) {
    const ob = o * 64;
    const bo = b[o];
    for (let s = 0; s < 64; s++) out[ob + s] = bo;
    for (let i = 0; i < cin; i++) {
      const xb = i * 64;
      const wb = (o * cin + i) * 9;
      for (let ky = 0; ky < 3; ky++) {
        for (let kx = 0; kx < 3; kx++) {
          const wv = w[wb + ky * 3 + kx];
          if (wv === 0) continue;
          const dy = ky - 1,
            dx = kx - 1;
          const y0 = dy < 0 ? 1 : 0,
            y1 = dy > 0 ? 7 : 8;
          const x0 = dx < 0 ? 1 : 0,
            x1 = dx > 0 ? 7 : 8;
          for (let y = y0; y < y1; y++) {
            const orow = ob + y * 8;
            const irow = xb + (y + dy) * 8 + dx;
            for (let xx = x0; xx < x1; xx++) out[orow + xx] += wv * x[irow + xx];
          }
        }
      }
    }
  }
}

function relu(a: Float32Array) {
  for (let i = 0; i < a.length; i++) if (a[i] < 0) a[i] = 0;
}

/** 정책 로짓 [80][64] (두는 쪽 시점) */
export function forward(net: MaiaNet, planes: Float32Array): Float32Array {
  let x = new Float32Array(C * 64);
  conv3(planes, 112, net.input.w, net.input.b, C, x);
  relu(x);
  const t = new Float32Array(C * 64);
  let y = new Float32Array(C * 64);
  const pooled = new Float32Array(C);
  const h = new Float32Array(SE_H);
  const s = new Float32Array(2 * C);
  for (const blk of net.blocks) {
    conv3(x, C, blk.w1, blk.b1, C, t);
    relu(t);
    conv3(t, C, blk.w2, blk.b2, C, y);
    // SE: 채널 평균 → FC(64→8) ReLU → FC(8→128) → 앞 64는 sigmoid 배율, 뒤 64는 더할 값
    for (let c = 0; c < C; c++) {
      let sum = 0;
      for (let q = 0; q < 64; q++) sum += y[c * 64 + q];
      pooled[c] = sum / 64;
    }
    for (let j = 0; j < SE_H; j++) {
      let v = blk.seb1[j];
      for (let c = 0; c < C; c++) v += blk.se1[j * C + c] * pooled[c];
      h[j] = v > 0 ? v : 0;
    }
    for (let j = 0; j < 2 * C; j++) {
      let v = blk.seb2[j];
      for (let k = 0; k < SE_H; k++) v += blk.se2[j * SE_H + k] * h[k];
      s[j] = v;
    }
    for (let c = 0; c < C; c++) {
      const g = 1 / (1 + Math.exp(-s[c]));
      const bb = s[C + c];
      for (let q = 0; q < 64; q++) {
        const v = g * y[c * 64 + q] + bb + x[c * 64 + q];
        y[c * 64 + q] = v > 0 ? v : 0;
      }
    }
    const tmp = x;
    x = y;
    y = tmp;
  }
  conv3(x, C, net.pol1.w, net.pol1.b, C, t);
  relu(t);
  const out = new Float32Array(POLICY_PLANES * 64);
  conv3(t, C, net.pol.w, net.pol.b, POLICY_PLANES, out);
  return out;
}

// ---------------------------------------------------------------------------
// 입력 인코딩(lc0 INPUT_CLASSICAL_112_PLANE)

const ORDER = ['p', 'n', 'b', 'r', 'q', 'k'] as const;
const START_PLACEMENT = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';

/** 칸 번호(a1=0)를 두는 쪽 시점으로(흑이면 위아래 뒤집기) */
export function persp(sq: number, us: Color): number {
  return us === 'w' ? sq : (7 - (sq >> 3)) * 8 + (sq & 7);
}
export function sqIndex(s: string): number {
  return (s.charCodeAt(1) - 49) * 8 + (s.charCodeAt(0) - 97);
}

const posKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

/**
 * fens: 시작부터 현재까지 국면들(마지막이 현재). 8개까지 과거를 씀.
 * 기록이 없으면: 표준 시작 국면이면 빈 평면, FEN에서 시작했으면 현재 국면을 반복(lc0 FEN_ONLY 방식).
 */
export function encode(fens: string[], rule50Scale = 1): Float32Array {
  const planes = new Float32Array(112 * 64);
  const cur = new Chess(fens[fens.length - 1]);
  const us = cur.turn();
  const fromStart = fens[0].split(' ')[0] === START_PLACEMENT;
  const keys = fens.map(posKey);
  for (let i = 0; i < 8; i++) {
    let idx = fens.length - 1 - i;
    if (idx < 0) {
      if (fromStart) break;
      idx = 0;
    }
    const board = new Chess(fens[idx]).board();
    const base = i * 13;
    for (const row of board)
      for (const p of row) {
        if (!p) continue;
        const plane = base + (p.color === us ? 0 : 6) + ORDER.indexOf(p.type);
        planes[plane * 64 + persp(sqIndex(p.square), us)] = 1;
      }
    // 반복: 같은 국면이 이전에 나온 적이 있으면
    const k = keys[idx];
    let rep = false;
    for (let j = 0; j < idx; j++) if (keys[j] === k) rep = true;
    if (rep) planes.fill(1, (base + 12) * 64, (base + 13) * 64);
  }
  const them: Color = us === 'w' ? 'b' : 'w';
  const cr = (c: Color) => cur.getCastlingRights(c);
  const aux = 104;
  if (cr(us).q) planes.fill(1, aux * 64, (aux + 1) * 64);
  if (cr(us).k) planes.fill(1, (aux + 1) * 64, (aux + 2) * 64);
  if (cr(them).q) planes.fill(1, (aux + 2) * 64, (aux + 3) * 64);
  if (cr(them).k) planes.fill(1, (aux + 3) * 64, (aux + 4) * 64);
  if (us === 'b') planes.fill(1, (aux + 4) * 64, (aux + 5) * 64);
  const r50 = parseInt(fens[fens.length - 1].split(' ')[4] ?? '0', 10) || 0;
  planes.fill(r50 * rule50Scale, (aux + 5) * 64, (aux + 6) * 64);
  planes.fill(1, (aux + 7) * 64, (aux + 8) * 64);
  return planes;
}

// ---------------------------------------------------------------------------
// 수 → 정책 평면(AlphaZero 방식 73평면 + 여백). 두는 쪽 시점 좌표로 계산.

/** 수의 종류: 0~55 퀸 방향(방향×거리), 56~63 나이트, 64~72 언더프로모션(방향×기물) */
export function moveType(from: number, to: number, promo?: string): number {
  const dr = (to >> 3) - (from >> 3);
  const df = (to & 7) - (from & 7);
  if (promo && promo !== 'q') {
    const pi = 'nbr'.indexOf(promo);
    return 64 + (df + 1) * 3 + pi;
  }
  const adr = Math.abs(dr),
    adf = Math.abs(df);
  if ((adr === 1 && adf === 2) || (adr === 2 && adf === 1)) {
    return 56 + KNIGHT.findIndex(([a, b]) => a === dr && b === df);
  }
  const dir = DIRS.findIndex(([a, b]) => a === Math.sign(dr) && b === Math.sign(df));
  const dist = Math.max(adr, adf);
  return dir * 7 + (dist - 1);
}
// 방향(행, 열 변화): N, NE, E, SE, S, SW, W, NW
export const DIRS: [number, number][] = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];
export const KNIGHT: [number, number][] = [
  [2, 1],
  [1, 2],
  [-1, 2],
  [-2, 1],
  [-2, -1],
  [-1, -2],
  [1, -2],
  [2, -1],
];

/** 수의 종류 → 정책 평면 번호(모델마다 다를 수 있어 표로 둠; 기본은 종류 번호 그대로) */
export let TYPE_TO_PLANE: number[] = Array.from({ length: 73 }, (_, i) => i);
export function setTypeToPlane(t: number[]) {
  TYPE_TO_PLANE = t;
}

/** 합법수별 확률(사람이 이 수를 둘 확률) */
export function movePolicy(net: MaiaNet, fens: string[], temperature = 1): { uci: string; p: number }[] {
  const fen = fens[fens.length - 1];
  const c = new Chess(fen);
  const us = c.turn();
  const logits = forward(net, encode(fens));
  const moves = c.moves({ verbose: true });
  const ls = moves.map((m) => {
    // lc0/Maia는 캐슬링을 "킹이 룩 칸으로 가는 수"(e1h1·e1a1)로 학습함
    const to = m.flags.includes('k') ? 'h' + m.from[1] : m.flags.includes('q') ? 'a' + m.from[1] : m.to;
    const f = persp(sqIndex(m.from), us),
      t = persp(sqIndex(to), us);
    const plane = TYPE_TO_PLANE[moveType(f, t, m.promotion)];
    return logits[plane * 64 + f] / temperature;
  });
  const mx = Math.max(...ls);
  const ex = ls.map((v) => Math.exp(v - mx));
  const sum = ex.reduce((a, b) => a + b, 0);
  return moves.map((m, i) => ({ uci: m.lan, p: ex[i] / sum })).sort((a, b) => b.p - a.p);
}

export type { Square };
