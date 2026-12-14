// 봇의 사람다움: 겉보기 자연스러움, 생각 시간, 실제 엔진으로 고른 수
import { afterAll, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { Chess } from 'chess.js';
import { naturalness, pickNatural, thinkTime } from '../src/engine/humanize';
import { BOTS, chooseBotMove, getBot } from '../src/engine/bots';
import { StockfishEngine, engine as appEngine, type WorkerLike } from '../src/engine/stockfish';
import { setMaiaBackend } from '../src/engine/maiaRunner';
import { movePolicy, parseMaia, type MaiaNet } from '../src/engine/maia';
import { readFileSync } from 'node:fs';

// 테스트에서는 Maia를 워커 대신 직접 실행
const nets = new Map<number, MaiaNet>();
setMaiaBackend(async (level, fens) => {
  let n = nets.get(level);
  if (!n) {
    const b = readFileSync(new URL(`../public/maia/maia-${level}.bin`, import.meta.url));
    n = parseMaia(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
    nets.set(level, n);
  }
  return movePolicy(n, fens);
});

const START = new Chess().fen();
const nat = (fen: string, san: string) => {
  const c = new Chess(fen);
  return naturalness(fen, c.moves({ verbose: true }).find((m) => m.san === san)!);
};
// 결정적 난수
function seeded(seed: number) {
  return () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}

describe('겉보기 자연스러움', () => {
  it('오프닝: 중앙 폰·전개 > 가장자리 폰', () => {
    expect(nat(START, 'e4')).toBeGreaterThan(nat(START, 'a4'));
    expect(nat(START, 'Nf3')).toBeGreaterThan(nat(START, 'h4'));
    expect(nat(START, 'd4')).toBeGreaterThan(nat(START, 'Na3'));
  });
  it('캐슬링 > 킹 걸음', () => {
    const f = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
    expect(nat(f, 'O-O')).toBeGreaterThan(nat(f, 'Kf1') + 3);
  });
  it('지켜진 기물이라도 잡는 수에 끌림(욕심)', () => {
    // Qxd5는 exd5로 퀸을 잃지만 겉보기엔 폰을 잡는 수
    const f = 'rnbqkbnr/ppp2ppp/4p3/3p4/8/1Q6/PPPPPPPP/RNB1KBNR w KQkq - 0 3';
    expect(nat(f, 'Qxd5')).toBeGreaterThan(nat(f, 'a3'));
  });
  it('충동적으로 고른 수 300번 중 중반 킹 걸음은 드묾', () => {
    const f = 'r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQ - 1 6';
    const c = new Chess(f);
    const legal = c.moves({ verbose: true });
    const rnd = seeded(7);
    let king = 0;
    for (let i = 0; i < 300; i++) {
      const m = pickNatural(f, legal, 0.9, rnd);
      if (m.piece === 'k' && !m.san.startsWith('O-')) king++;
    }
    expect(king).toBeLessThan(6);
  });
});

describe('생각 시간', () => {
  const base = { fen: START, move: 'e2e4', legalCount: 20, base: 2.5 };
  it('오프닝은 빠르게(≤ 2.6초)', () => {
    for (let i = 0; i < 50; i++) expect(thinkTime(base)).toBeLessThanOrEqual(2600);
  });
  it('외길 수는 금방', () => {
    for (let i = 0; i < 50; i++) expect(thinkTime({ ...base, legalCount: 1 })).toBeLessThanOrEqual(1100);
  });
  it('중반 고민되는 장면은 오래(평균 2초 이상), 무제한이면 5초를 넘지 않음', () => {
    const f = 'r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQ - 1 12';
    const ts = Array.from({ length: 200 }, () => thinkTime({ ...base, fen: f, legalCount: 35, gap: 10 }));
    expect(ts.reduce((a, b) => a + b) / ts.length).toBeGreaterThan(2000);
    expect(Math.max(...ts)).toBeLessThanOrEqual(5000);
  });
  it('되잡기는 빠르게', () => {
    const f = 'r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQ - 1 12';
    for (let i = 0; i < 50; i++)
      expect(thinkTime({ ...base, fen: f, legalCount: 35, gap: 400, move: 'f3e5', lastMove: { to: 'e5', captured: 'n' } })).toBeLessThanOrEqual(1300);
  });
  it('시간이 급하면 빨리 둠', () => {
    const f = 'r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQ - 1 12';
    for (let i = 0; i < 50; i++) expect(thinkTime({ ...base, fen: f, legalCount: 35, gap: 5, clockMs: 9000 })).toBeLessThanOrEqual(700);
  });
});

describe('실제 엔진으로 고른 봇의 수', () => {
  const require = createRequire(import.meta.url);
  // 앱 엔진 싱글턴을 노드 워커로 교체
  const node = new StockfishEngine(() => {
    const w: WorkerLike = { onmessage: null, onerror: null, postMessage: (m: string) => sf.processCommand(m), terminate: () => sf.terminate?.() };
    const sf = require('stockfish')('lite-single', (l: string) => w.onmessage?.({ data: l }));
    return w;
  });
  Object.assign(appEngine, { analyze: node.analyze.bind(node), cancel: node.cancel.bind(node) });
  afterAll(() => node.cancel());

  it('모든 봇에 생각 템포가 있음', () => {
    for (const b of BOTS) expect(b.tempo).toBeGreaterThan(0);
  });

  it('병아리도 오프닝에서 엉뚱한 킹 걸음·룩 이동을 하지 않음', async () => {
    const bot = getBot('chick');
    const c = new Chess();
    const rnd = seeded(3);
    const odd: string[] = [];
    const fens = [c.fen()];
    for (let ply = 0; ply < 16 && !c.isGameOver(); ply++) {
      const { uci } = await chooseBotMove(bot, c.fen(), rnd, fens);
      const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] as 'q' | undefined });
      fens.push(c.fen());
      if ((m.piece === 'k' && !m.san.startsWith('O-')) || (m.piece === 'r' && !m.captured)) odd.push(m.san);
    }
    expect(odd.length, `${c.pgn()} / 이상한 수: ${odd.join(',')}`).toBeLessThanOrEqual(2);
  }, 120_000);

  it('Maia를 못 받으면(오프라인 첫 사용 등) 엔진 모델로 대신 둠', async () => {
    const restore = setMaiaBackend;
    setMaiaBackend(() => Promise.reject(new Error('offline')));
    try {
      const { uci } = await chooseBotMove(getBot('squirrel'), new Chess().fen(), seeded(5));
      expect(new Chess().moves({ verbose: true }).some((m) => m.lan === uci)).toBe(true);
    } finally {
      // 다른 테스트를 위해 노드 백엔드 복구
      restore(async (level, fens) => {
        let n = nets.get(level);
        if (!n) {
          const b = readFileSync(new URL(`../public/maia/maia-${level}.bin`, import.meta.url));
          n = parseMaia(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
          nets.set(level, n);
        }
        return movePolicy(n, fens);
      });
    }
  }, 60_000);
});
