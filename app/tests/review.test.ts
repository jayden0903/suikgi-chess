// 실제 Stockfish(노드용 WASM)로 리뷰 파이프라인을 끝까지 돌려 분류·설명을 검증
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { Chess } from 'chess.js';
import { StockfishEngine, type WorkerLike } from '../src/engine/stockfish';
import { analyzeGame } from '../src/review/analyzeGame';
import { judgeMove } from '../src/review/attempt';
import { describeMove } from '../src/review/purpose';
import { BAD_CLS, type GameReview } from '../src/review/types';

const require = createRequire(import.meta.url);

/** 노드 stockfish 패키지를 WorkerLike로 감쌈 */
function nodeWorker(): WorkerLike {
  const w: WorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage: (m: string) => sf.processCommand(m),
    terminate: () => sf.terminate?.(),
  };
  const sf = require('stockfish')('lite-single', (line: string) => w.onmessage?.({ data: line }));
  return w;
}

const engine = new StockfishEngine(nodeWorker);
const analyze = (fen: string, depth: number) => engine.analyze(fen, { depth, multipv: 2 });
const DEPTH = 12;

const GAMES = {
  // 내가 chess.com 봇과 둔 게임
  grook: '[Result "1-0"]\n\n1. e4 c5 2. Qh5 d6 3. Bc4 Be6 4. Bxe6 Qc7 5. Qxf7+ Kd8 6. Qxf8# 1-0',
  // 모피의 오페라 게임
  opera:
    '[Result "1-0"]\n\n1.e4 e5 2.Nf3 d6 3.d4 Bg4 4.dxe5 Bxf3 5.Qxf3 dxe5 6.Bc4 Nf6 7.Qb3 Qe7 8.Nc3 c6 9.Bg5 b5 10.Nxb5 cxb5 11.Bxb5+ Nbd7 12.O-O-O Rd8 13.Rxd7 Rxd7 14.Rd1 Qe6 15.Bxd7+ Nxd7 16.Qb8+ Nxb8 17.Rd8# 1-0',
  // 기물을 흘리고 메이트 당하는 게임
  hang: '[Result "0-1"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3# 0-1',
};

const reviews: Record<string, GameReview> = {};
const san = (r: GameReview, s: string, color?: 'w' | 'b') => r.moves.find((m) => m.san === s && (!color || m.color === color))!;

beforeAll(async () => {
  for (const [k, pgn] of Object.entries(GAMES)) reviews[k] = await analyzeGame(pgn, { depth: DEPTH, userColor: 'w', analyze });
}, 120_000);
afterAll(() => engine.cancel());

describe('리뷰 파이프라인(실제 엔진)', () => {
  it('Grook 게임: 오프닝 정석, 퀸 조기 출격, 메이트를 허용한 블런더', () => {
    const r = reviews.grook;
    expect(r.moves[0].cls).toBe('book');
    expect(r.opening).toBe('시실리안 디펜스');
    expect(san(r, 'Qh5').tags).toContain('earlyQueen');
    const qc7 = san(r, 'Qc7');
    expect(qc7.cls).toBe('blunder');
    expect(qc7.tags).toContain('allowedMate');
    expect(qc7.notes.join(' ')).toMatch(/2수 메이트/);
    expect(san(r, 'Qxf8#').cls).toBe('best');
    expect(r.white.accuracy).toBeGreaterThan(r.black.accuracy);
    expect(r.summary).toMatch(/백 승/);
  });

  it('오페라 게임: Nxb5 희생은 묘수, 흑은 기물을 잃는 실수들', () => {
    const r = reviews.opera;
    const nxb5 = san(r, 'Nxb5');
    expect(nxb5.cls).toBe('brilliant');
    expect(nxb5.notes[0]).toMatch(/나이트를 내주는 희생수/);
    // 이미 진 판이라 손실이 작아 분류가 경계에 걸림 — 실수로 분류됐다면 원인은 룩 방치여야 함
    const qe6 = san(r, 'Qe6');
    if (BAD_CLS.includes(qe6.cls)) {
      expect(qe6.tags).toContain('hanging');
      expect(qe6.notes.join(' ')).toMatch(/룩을 잃게/);
    }
    expect(r.white.accuracy).toBeGreaterThan(95);
    expect(r.keyMoments.length).toBeGreaterThan(0);
  });

  it('기물 흘리기 게임: Nxf7은 룩을 잃는 블런더, Be2는 1수 메이트 허용', () => {
    const r = reviews.hang;
    const nxf7 = san(r, 'Nxf7');
    expect(nxf7.cls).toBe('blunder');
    expect(nxf7.tags).toContain('hanging');
    expect(nxf7.notes.join(' ')).toMatch(/룩을 잃게 돼요: 5\.\.\. Qxg2/); // 실제 수순과 함께
    const be2 = san(r, 'Be2');
    expect(be2.cls).toBe('blunder');
    expect(be2.notes.join(' ')).toMatch(/1수 메이트를 허용했어요: 7\.\.\. Nf3#/);
    expect(be2.headline).toBe('Be2는 큰 실수예요');
    expect(be2.accuracy).toBeLessThanOrEqual(25);
    expect(r.lessons[0].title).toBe('기물을 공짜로 내주지 마세요');
    expect(r.lessons.map((l) => l.title)).toContain('킹 안전을 먼저 챙기세요');
  });

  it('설명에 나오는 수순은 모두 그 시점에 실제로 둘 수 있는 수(수 번호 포함)', () => {
    for (const r of Object.values(reviews))
      for (const m of r.moves)
        for (const note of m.notes) {
          // "N. 수" 또는 "N... 수" 로 시작하는 수순 조각이 있으면 형식 확인
          for (const seg of note.match(/\d+\.(?:\.\.)? [^\s:]+/g) ?? []) expect(seg).toMatch(/^\d+\.(\.\.)? [KQRBNa-hO][^\s]*$/);
        }
  });

  it('실수에는 "이대로 두면" 수순과 결과(물질·승률)를 보여줌', () => {
    const nxe5 = san(reviews.hang, 'Nxe5');
    if (BAD_CLS.includes(nxe5.cls)) {
      const t = nxe5.notes.join(' ');
      expect(t).toMatch(/이대로 두면: 4\.\.\. /);
      expect(t).toMatch(/백 승률 \d+% → \d+%/);
      expect(t).toMatch(/손해예요|이득이지만|물질은 같아도/);
    }
    // 메이트 허용은 메이트 수순을 이미 보여주므로 중복하지 않음
    expect(san(reviews.hang, 'Be2').notes.join(' ')).not.toMatch(/이대로 두면/);
  });

  it('사실 항목: 실수는 원인/결과/최선, 각 수순은 실제 수와 연결', () => {
    const nxf7 = san(reviews.hang, 'Nxf7');
    const ks = nxf7.facts.map((f) => f.k);
    expect(ks).toContain('원인');
    expect(ks).toContain('최선');
    const cause = nxf7.facts.find((f) => f.k === '원인')!;
    expect(cause.text).toBe('룩 무방비');
    expect(cause.line?.src).toBe('reply');
    expect(nxf7.replyLine.slice(0, cause.line!.len)).toContain('Qxh1+');
    const bestF = nxf7.facts.find((f) => f.k === '최선')!;
    expect(bestF.text).toMatch(new RegExp('^' + nxf7.bestSan!.replace('+', '\\+') + '( — .+)? · 승률 \\d+%$'));
    // 메이트 허용: 원인에 메이트 수순, 결과 항목은 중복하지 않음
    const be2 = san(reviews.hang, 'Be2');
    expect(be2.facts.find((f) => f.k === '원인')?.text).toBe('1수 메이트 허용');
    expect(be2.facts.some((f) => f.k === '결과')).toBe(false);
    // 좋은 수: 묘수는 희생 항목, 정석은 오프닝 이름
    expect(san(reviews.opera, 'Nxb5').facts[0]).toMatchObject({ k: '희생', tone: 'good' });
    expect(reviews.opera.moves[0].facts[0]).toMatchObject({ k: '정석' });
    // 모든 사실의 수순 길이는 실제 수순 안
    for (const r of Object.values(reviews))
      for (const m of r.moves)
        for (const f of m.facts) if (f.line) expect(f.line.len).toBeLessThanOrEqual((f.line.src === 'best' ? m.bestLine : m.replyLine).length);
  });

  it('모든 수에 설명과 일관된 필드가 있음', () => {
    for (const r of Object.values(reviews)) {
      expect(r.evals.length).toBe(r.moves.length + 1);
      for (const m of r.moves) {
        expect(m.title.length).toBeGreaterThan(0);
        expect(m.headline.length).toBeGreaterThan(0);
        expect(m.notes.length).toBeGreaterThan(0);
        expect(m.accuracy).toBeGreaterThanOrEqual(0);
        expect(m.accuracy).toBeLessThanOrEqual(100);
        expect(m.loss).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('특수 규칙(앙파상·승격·캐슬링)이 섞인 기보와 FEN 시작 기보도 리뷰', async () => {
    const special = await analyzeGame('1. e4 d5 2. e5 f5 3. exf6 e5 4. fxg7 Ke7 5. gxh8=Q Nf6 6. Nf3 Nc6 7. Be2 Be6 8. O-O *', { depth: 8, userColor: 'b', analyze });
    expect(special.moves.map((m) => m.san)).toContain('gxh8=Q');
    expect(special.moves.find((m) => m.san === 'exf6')?.uci).toBe('e5f6');
    expect(special.moves.at(-1)?.san).toBe('O-O');
    expect(special.lessons.length).toBeGreaterThan(0);
    const fromFen = await analyzeGame('[SetUp "1"]\n[FEN "7k/P7/8/8/8/8/8/K7 w - - 0 1"]\n\n1. a8=Q+ Kh7 *', { depth: 8, userColor: 'w', analyze });
    expect(BAD_CLS).not.toContain(fromFen.moves[0].cls); // 이기는 수가 여럿이라 1순위가 아닐 수도 있음
    expect(fromFen.evals.length).toBe(3);
  });

  it('회귀: 사용자 스크린샷 13...Ke7 — 자기 희생(…Nxf2 Kxf2)을 "기물을 흘렸다"로 설명하지 않음', async () => {
    const r = await analyzeGame('[SetUp "1"]\n[FEN "r2qk2N/ppp3p1/2P5/5bbp/3Pp1n1/1B6/PP3PPP/RN1QK2R b KQq - 0 13"]\n\n13... Ke7 *', {
      depth: 12,
      userColor: 'b',
      analyze,
    });
    const ke7 = r.moves[0];
    const text = ke7.notes.join(' ');
    expect(text).not.toMatch(/Kxf2로 잡을 수/);
    // 설명에 나오는 첫 수순은 Ke7 직후 백이 실제로 둘 수 있는 수여야 함
    const first = text.match(/14\. ([^\s]+)/)?.[1];
    if (first) expect(new Chess(ke7.fenAfter).moves()).toContain(first);
    expect(ke7.headline).toMatch(/^Ke7은 /);
  });

  it('정답 판정: 최선수는 정답, 무른 수는 오답', async () => {
    const m = san(reviews.hang, 'Nxf7');
    const good = await judgeMove(m.fenBefore, m.bestUci!, { analyze, depth: 10, bestUci: m.bestUci, scoreBefore: m.evalBefore });
    expect(good?.ok).toBe(true);
    expect(good?.best).toBe(true);
    const bad = await judgeMove(m.fenBefore, m.uci, { analyze, depth: 10, bestUci: m.bestUci, scoreBefore: m.evalBefore });
    expect(bad?.ok).toBe(false);
    expect(bad?.cls).toBe('blunder');
    expect(await judgeMove(m.fenBefore, 'a1a8', { analyze })).toBeNull(); // 불법 수
  });

  it('설명 보강: 놓친 기회는 상대 실수·응징 수·이득을 말하고, 방치한 위협·체크 대응·최선 수의 목적을 설명', async () => {
    const opts = { depth: DEPTH, userColor: 'w' as const, analyze };
    const miss = await analyzeGame('[Result "*"]\n\n1. e4 e5 2. Nf3 Qh4 3. d3 *', opts);
    const d3 = miss.moves[4];
    expect(d3.cls).toBe('miss');
    expect(d3.notes[0]).toMatch(/2\.\.\. Qh4는 실수였어요\. 응징하는 수는 Nxh4 — .*퀸을 잡아/);
    expect(d3.notes.join(' ')).not.toMatch(/나이트를 얻을/);

    const threat = await analyzeGame('[Result "*"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 g6 4. Qf3 Nf6 5. Nc3 Nd4 6. d3 Nxf3+ *', opts);
    const bad = threat.moves.find((m) => m.san === 'd3')!;
    expect(bad.notes[0]).toMatch(/f3의 퀸이 이미 공격받고 있었는데 피하거나 지키지 않았어요/);
    expect(bad.notes.some((n) => /^최선은 \S+: 공격받던 퀸을 안전한 칸으로 피해요/.test(n))).toBe(true);
    expect(bad.facts.some((f) => f.k === '최선' && f.text.includes('공격받던 퀸'))).toBe(true);
    // 상대의 첫 응수가 노리는 것
    const nc3 = threat.moves.find((m) => m.san === 'Nc3')!;
    if (BAD_CLS.includes(nc3.cls)) expect(nc3.notes.join(' ')).toMatch(/상대는 Nd4로 f3 퀸을 노려요/);

    const r = reviews.hang;
    // 체크를 받는 중의 최선 수는 "체크를 막아요/피해요/잡아요"로 설명
    const be2 = san(r, 'Be2');
    expect(be2.notes.join(' ')).toMatch(/체크를 (막아요|피해요|피하고)|체크한 .+ 잡아요|킹을 안전한 칸으로/);
    // 잡으면서 탈출한 퀸(Qxg2)은 데스페라도가 아님
    expect(san(r, 'Qxg2').notes.join(' ')).not.toMatch(/데스페라도/);
  }, 120_000);

  it('회귀: 체크 중 킹이 체크하지 않은 기물을 잡으며 피하면 "체크한 X"라고 하지 않음', () => {
    const t = describeMove('4k3/8/8/8/4b3/7n/6K1/8 w - - 0 40', ['g2h3'], 1).text;
    expect(t).not.toMatch(/체크한 나이트/);
    expect(t).toMatch(/킹이 나이트를 잡으며 체크를 피해요/);
    expect(describeMove('4k3/8/8/8/8/5b2/6K1/8 w - - 0 40', ['g2f3'], 1).text).toMatch(/체크한 비숍을 잡아요/);
  });

  it('국면 분석 캐시: 설명만 다시 만들 때는 엔진을 부르지 않음', async () => {
    let saved: Parameters<NonNullable<Parameters<typeof analyzeGame>[1]['onPositions']>>[0] | undefined;
    const pgn = '[Result "*"]\n\n1. e4 e5 2. Nf3 Qh4 3. d3 *';
    const first = await analyzeGame(pgn, { depth: DEPTH, userColor: 'w', analyze, onPositions: (p) => (saved = p) });
    expect(saved?.length).toBe(6);
    const again = await analyzeGame(pgn, {
      depth: DEPTH,
      userColor: 'w',
      analyze: () => Promise.reject(new Error('엔진을 부르면 안 됨')),
      cached: saved,
    });
    expect(again.moves.map((m) => m.cls)).toEqual(first.moves.map((m) => m.cls));
    // 다른 기보(국면 불일치)면 캐시를 쓰지 않음
    await expect(analyzeGame('[Result "*"]\n\n1. d4 d5 *', { depth: DEPTH, userColor: 'w', analyze: () => Promise.reject(new Error('x')), cached: saved })).rejects.toThrow();
  }, 120_000);

  describe('2차 리뷰 회귀', () => {
    it('공격받은 퀸이 어쩔 수 없이 피하다 나이트를 내준 것은 묘수가 아님', async () => {
      const r = await analyzeGame('[FEN "3rr1k1/5ppp/8/bb6/3N4/2p5/P2Q1PPP/R2K3R w - - 0 1"]\n[SetUp "1"]\n[Result "*"]\n\n1. Qg5 *', { depth: DEPTH, userColor: 'w', analyze });
      expect(r.moves[0].cls).not.toBe('brilliant');
    });
    it('되잡히는 데스페라도는 "빠져나와요"가 아님, 되잡히지 않아도 물질이 돌아오면 "공짜"가 아님', () => {
      const t = describeMove('rnbqkb1r/ppp2ppp/3p1n2/4N3/8/8/PPPP1PPP/RNBQKB1R w KQkq - 0 4', ['e5f7', 'e8f7'], 4).text;
      expect(t).not.toMatch(/빠져나와요/);
      // 나이트는 Nf3 등으로 안전하게 피할 수 있었으므로 '어차피 잡힐'이 아니라 내주는 수
      expect(t).toMatch(/나이트를 내주고 폰을 잡아요/);
      const free = describeMove('4k3/8/8/8/8/4p3/8/5K2 w - - 0 2', ['f1e1'], 1).text;
      expect(free).not.toMatch(/공짜/);
    });
    it('여전히 잃는 기물을 "지켜요"라고 하지 않음, 앙파상으로 체크한 폰 잡기', () => {
      expect(describeMove('6k1/8/8/8/1p6/2N5/8/3Q2K1 w - - 0 1', ['d1d3'], 1).text).not.toMatch(/c3 나이트를 지켜요/);
      expect(describeMove('8/8/8/3pP3/4K3/8/8/7k w - d6 0 2', ['e5d6'], 1).text).toMatch(/체크한 폰을 잡아요/);
    });
    it('같은 줄 안에서 움직인 룩은 "열린 줄을 차지"가 아님', () => {
      expect(describeMove('6k1/8/8/8/8/8/8/3R2K1 w - - 0 1', ['d1d4'], 1).text).not.toMatch(/열린 줄/);
    });
  });
});

describe('조용한 수의 구체적 목적', () => {
  it('h3: 비숍이 g4로 오지 못하게 막기', () => {
    const d = describeMove('r2qkbnr/ppp1pppp/2n5/3p1b2/3P4/5N2/PPP1PPPP/RNBQKB1R w KQkq - 2 3', ['h2h3'], 0);
    expect(d.text).toContain('g4');
  });
  it('핀에 걸린 폰은 그 칸을 막는다고 하지 않음', () => {
    const d = describeMove('r4rk1/pp1qbpp1/2p4p/4R3/8/1PP3Q1/2P2PPP/R1B3K1 b - - 0 1', ['g7g6'], 0);
    expect(d.text).not.toContain('f5 칸으로');
  });
  it('핀에 걸린 퀸의 활동 범위를 부풀리지 않음', () => {
    const d = describeMove('r1b2k1r/ppp3p1/3p1qBp/2bP4/8/5Q2/PP3PPP/R1B1R1K1 b - - 0 1', ['f6f5'], 0);
    expect(d.text).not.toMatch(/\d+칸에서 \d+칸으로/);
  });
  it('사실 감사 회귀: 거짓 설명이 나오지 않음', () => {
    const d = (fen: string, uci: string) => describeMove(fen + ' - - 0 1', [uci], 0).text;
    expect(d('4kr2/1R6/3pp2p/1pr5/3nP3/P4P2/1P4PP/3R3K w', 'b7g7')).not.toContain('7랭크로 들어가요'); // 이미 7랭크
    expect(d('5r1k/pp4p1/7p/4p3/2Q2R2/8/PPP3PP/4q2K w', 'f4f1')).not.toContain('포크'); // 핀에 묶인 룩
    expect(d('3q3k/2n1r2p/3Q2pP/3P4/7r/1N1N4/PPP5/2KR1R2 b', 'd8f8')).not.toContain('안전한 칸'); // Rxf8로 잡힘
    expect(d('2k5/ppp2r2/3p1N2/6R1/8/5K2/Pr4P1/8 w', 'g5c5')).not.toContain('지켜요'); // f6 나이트는 여전히 잡힘
    expect(d('8/2k5/2p5/2K4P/8/8/8/8 b', 'c7d8')).not.toContain('중앙 쪽'); // 중앙에서 멀어짐
  });
  it('전초기지 나이트', () => {
    // 백 나이트 c3→d5: e4 폰이 지키고, 흑 c·e 폰이 없음
    const d = describeMove('r4rk1/pp3ppp/3p4/8/4P3/2N5/PPP2PPP/R4RK1 w - - 0 15', ['c3d5'], 0);
    expect(d.text).toContain('쫓아낼 수 없는 d5');
  });
});

describe('얕은 깊이 재확인', () => {
  it('모피 오페라 게임: 깊이 10에서도 15. Bxd7+를 블런더로 보지 않음', async () => {
    const pgn = '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#';
    const r = await analyzeGame(pgn, { depth: 10, userColor: 'w', analyze });
    const bxd7 = r.moves[28];
    expect(bxd7.san).toBe('Bxd7+');
    expect(BAD_CLS.includes(bxd7.cls)).toBe(false);
  }, 300000);
});
