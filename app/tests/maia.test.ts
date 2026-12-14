// Maia 신경망: 입력 인코딩, 정책 출력, 수 종류 계산
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { encode, moveType, movePolicy, parseMaia, persp, sqIndex } from '../src/engine/maia';

const buf = readFileSync(new URL('../public/maia/maia-1100.bin', import.meta.url));
const net = parseMaia(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const START = new Chess().fen();

describe('Maia', () => {
  it('수 종류: 퀸 방향·나이트·언더프로모션', () => {
    expect(moveType(sqIndex('e2'), sqIndex('e4'))).toBe(1); // 북쪽 2칸
    expect(moveType(sqIndex('g1'), sqIndex('f3'))).toBe(56 + 7); // (2,-1)
    expect(moveType(sqIndex('a7'), sqIndex('a8'), 'q')).toBe(0); // 퀸 승격은 그냥 전진
    expect(moveType(sqIndex('a7'), sqIndex('b8'), 'n')).toBe(64 + 2 * 3 + 0);
    expect(persp(sqIndex('e7'), 'b')).toBe(sqIndex('e2'));
  });

  it('입력: 시작 국면은 내 폰 8개, 상대 킹 1개, 캐슬링·항상 1 평면', () => {
    const p = encode([START]);
    const count = (plane: number) => p.subarray(plane * 64, plane * 64 + 64).reduce((a, b) => a + b, 0);
    expect(count(0)).toBe(8);
    expect(count(11)).toBe(1);
    expect(count(104)).toBe(64);
    expect(count(108)).toBe(0); // 백 차례
    expect(count(111)).toBe(64);
    expect(count(13)).toBe(0); // 과거 기록 없음(표준 시작)
  });

  it('흑 차례는 위아래를 뒤집어 "내 기물"로 인코딩', () => {
    const c = new Chess();
    c.move('e4');
    const p = encode([START, c.fen()]);
    // 흑 시점: 내 폰(흑 폰)이 2랭크(뒤집힌 7랭크)에 8개
    let n = 0;
    for (let f = 0; f < 8; f++) n += p[0 * 64 + 8 + f];
    expect(n).toBe(8);
    expect(p[108 * 64]).toBe(1);
  });

  it('정책: 합법수 확률 합 1, 시작 국면 1순위는 사람이 흔히 두는 e4/d4', () => {
    const pol = movePolicy(net, [START]);
    expect(pol.length).toBe(20);
    expect(pol.reduce((a, b) => a + b.p, 0)).toBeCloseTo(1, 5);
    expect(['e2e4', 'd2d4']).toContain(pol[0].uci);
  });

  it('잡을 수 있는 공짜 퀸은 높은 확률로 잡음', () => {
    const fen = 'rnb1kbnr/pppp1ppp/8/4p1q1/4P3/3P4/PPP2PPP/RNBQKBNR w KQkq - 1 3';
    const pol = movePolicy(net, [fen]);
    expect(pol[0].uci).toBe('c1g5');
  });

  it('회귀: 캐슬링은 lc0 방식(킹→룩 칸)으로 읽어 높은 확률이 나옴', () => {
    const c = new Chess();
    for (const m of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']) c.move(m);
    const fens = [new Chess().fen()];
    const h = new Chess();
    for (const m of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']) (h.move(m), fens.push(h.fen()));
    const pol = movePolicy(net, fens);
    const castle = pol.find((p) => p.uci === 'e1g1')!;
    expect(castle.p).toBeGreaterThan(0.15);
    expect(pol.slice(0, 3).map((p) => p.uci)).toContain('e1g1');
  });
});
