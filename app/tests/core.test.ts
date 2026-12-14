import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { decisiveCapture, forkTargets, formatLine, hangingPiece, josa, lineDelta, materialBalance, pvMaterial, pvToSan, settledLength } from '../src/chess/util';
import { materialKo } from '../src/review/coach';
import { estimateRating, evalBarRatio, formatScore, gameAccuracy, moveAccuracy, winFor, winWhite } from '../src/review/winprob';
import { bucket, clsFromLoss, mateFor, stopPlies, terminalScore } from '../src/review/classify';
import { detectOpening, invalidOpenings, isBookPosition, openingNameAt } from '../src/review/openings';
import { cannotMate, localDate } from '../src/play/useBotGame';
import { parseInfo } from '../src/engine/stockfish';

describe('josa(한국어 조사)', () => {
  it('한글 받침', () => {
    expect(josa('나이트', '을를')).toBe('나이트를');
    expect(josa('룩', '을를')).toBe('룩을');
    expect(josa('비숍', '이가')).toBe('비숍이');
    expect(josa('퀸', '으로로')).toBe('퀸으로');
    expect(josa('폰', '은는')).toBe('폰은');
  });
  it('체스 기보(읽는 소리 기준)', () => {
    expect(josa('Nf3', '을를')).toBe('Nf3을'); // 삼
    expect(josa('Nf6', '을를')).toBe('Nf6을'); // 육
    expect(josa('e4', '을를')).toBe('e4를'); // 사
    expect(josa('Qh5', '이가')).toBe('Qh5가'); // 오
    expect(josa('Rd1', '으로로')).toBe('Rd1로'); // 일(ㄹ받침)
    expect(josa('Bb5+', '을를')).toBe('Bb5+를'); // 기호 무시
    expect(josa('d5', '은는')).toBe('d5는');
  });
});

describe('물질·전술 유틸', () => {
  it('시작 포지션 물질 균형은 0', () => {
    expect(materialBalance(new Chess())).toBe(0);
  });
  it('PV를 따라가며 물질 변화와 잡힌 기물을 기록', () => {
    // 1.e4 d5 2.exd5 Qxd5
    const r = pvMaterial(new Chess().fen(), ['e2e4', 'd7d5', 'e4d5', 'd8d5'], 4);
    expect(r.delta).toBe(0);
    expect(r.captures.map((c) => c.piece)).toEqual(['p', 'p']);
  });
  it('교환 중간에 멈추지 않음(잡기면 연장)', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
    // Nxe5 Nxe5 : 2수 제한이어도 되잡기까지 따라감
    const r = pvMaterial(fen, ['f3e5', 'c6e5'], 1);
    expect(r.captures.length).toBe(2);
    expect(r.delta).toBe(-2); // 백 나이트(3) 주고 폰(1) 얻음
  });
  it('결정적으로 잃은 기물은 누적 손실이 가장 큰 잡기', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
    const r = pvMaterial(fen, ['f3e5', 'c6e5'], 1);
    expect(decisiveCapture(r, 'w', 'lose')?.piece).toBe('n');
    expect(decisiveCapture(r, 'b', 'lose')?.piece).toBe('p');
  });
  it('무방비 기물 탐지(SEE 근사)', () => {
    // 백 나이트 e5가 흑 폰 d6에 공격당하고 지키는 기물 없음, 흑 차례
    const fen = 'rnbqkbnr/ppp2ppp/3p4/4N3/8/8/PPPPPPPP/RNBQKB1R b KQkq - 0 3';
    const h = hangingPiece(fen, 'w');
    expect(h?.piece).toBe('n');
    expect(h?.san).toBe('dxe5');
  });
  it('지켜지는 기물은 무방비가 아님', () => {
    expect(hangingPiece('rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2', 'w')).toBeNull();
  });
  it('나이트 포크 탐지', () => {
    // 백 나이트 c7이 흑 킹 e8과 룩 a8을 동시에 공격
    const c = new Chess('r3k3/2N5/8/8/8/8/8/4K3 b - - 0 1');
    expect(forkTargets(c, 'c7').map((t) => t.piece).sort()).toEqual(['k', 'r']);
    // 퀸이 지켜지지 않은 룩 두 개를 동시에 공격하면 포크
    const q2 = new Chess('r7/8/8/8/8/8/6r1/k2QK3 w - - 0 1');
    q2.move('Qd5');
    expect(forkTargets(q2, 'd5').map((t) => t.piece)).toEqual(['r', 'r']);
    // 서로 지키는 두 룩은 퀸의 포크 표적이 아님
    const q3 = new Chess('r5r1/8/8/8/8/8/8/k2QK3 w - - 0 1');
    q3.move('Qd5');
    expect(forkTargets(q3, 'd5').length).toBe(0);
    // 체크를 거는 포크는 나이트가 잡힐 수 있어도 포크
    const n = new Chess('r3k3/8/3p4/8/8/8/8/4K3 w - - 0 1');
    n.put({ type: 'n', color: 'w' }, 'c7');
    expect(forkTargets(n, 'c7').length).toBe(2);
    // 체크가 아니고 포크한 나이트가 폰에 그냥 잡히면 포크가 아님
    const n2 = new Chess('k1r1r3/4p3/8/8/8/8/8/6K1 w - - 0 1');
    n2.put({ type: 'n', color: 'w' }, 'd6');
    expect(forkTargets(n2, 'd6').length).toBe(0); // c8·e8 룩을 노리지만 e7 폰에 그냥 잡힘
    n2.remove('e7');
    expect(forkTargets(n2, 'd6').map((t) => t.square).sort()).toEqual(['c8', 'e8']);
    // 체크를 걸어도 그 퀸을 룩이 그냥 잡을 수 있으면 포크가 아님(희생)
    const qs = new Chess('r5k1/5ppp/8/8/8/8/5PPP/4Q1K1 w - - 0 1');
    qs.move('Qe8+');
    expect(forkTargets(qs, 'e8').length).toBe(0);
  });
  it('PV → SAN, 번호 붙은 라인', () => {
    const fen = new Chess().fen();
    expect(pvToSan(fen, ['e2e4', 'e7e5', 'g1f3'])).toEqual(['e4', 'e5', 'Nf3']);
    expect(formatLine(fen, ['e4', 'e5', 'Nf3'])).toBe('1. e4 e5 2. Nf3');
    const b = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    expect(formatLine(b, ['e5', 'Nf3', 'Nc6'])).toBe('1... e5 2. Nf3 Nc6');
    expect(pvToSan(fen, ['e2e5'])).toEqual([]); // 불법 수에서 멈춤
  });
});

describe('"이대로 두면" 수순 계산', () => {
  it('보여주는 수순 길이: 기본 4수, 잡기·체크로 끝나면 교환이 끝날 때까지(최대 8)', () => {
    expect(settledLength(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'])).toBe(4);
    expect(settledLength(['e4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Qd5'])).toBe(6); // dxe4 → Nxe4 되잡기까지
    expect(settledLength(['a', 'b'])).toBe(2);
    expect(settledLength(['a', 'b', 'c', 'Bxf7+', 'Kxf7', 'Ng5+', 'Kg8', 'Qxd8', 'Rxd8'])).toBe(7); // Kg8에서 교환 끝
    expect(settledLength(['a', 'b', 'c', 'Bxf7+', 'Kxf7', 'Ng5+', 'Kxg5', 'Qxd8+', 'Rxd8', 'Nxe6'])).toBe(8); // 계속 잡기여도 최대 8
  });
  it('정확히 그 수순만큼의 물질 변화', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
    expect(lineDelta(fen, ['f3e5'])).toBe(1); // 폰 잡음
    expect(lineDelta(fen, ['f3e5', 'c6e5'])).toBe(-2); // 나이트 되잡힘
  });
  it('물질 손해를 말로', () => {
    expect(materialKo(1)).toBe('폰 1개');
    expect(materialKo(3)).toMatch(/나이트·비숍/);
    expect(materialKo(5)).toMatch(/룩/);
    expect(materialKo(10)).toMatch(/퀸/);
  });
});

describe('승률·정확도', () => {
  it('승률 곡선: 0cp=50%, 부호 대칭, 메이트는 0/1', () => {
    expect(winWhite({ cp: 0 })).toBeCloseTo(0.5);
    expect(winWhite({ cp: 300 }) + winWhite({ cp: -300 })).toBeCloseTo(1);
    expect(winWhite({ mate: 3 })).toBe(1);
    expect(winWhite({ mate: -2 })).toBe(0);
    expect(winFor({ cp: 200 }, 'b')).toBeCloseTo(1 - winWhite({ cp: 200 }));
  });
  it('수 정확도: 손실 0이면 100, 손실이 클수록 감소, 0~100 범위', () => {
    expect(moveAccuracy(0.6, 0.6)).toBeCloseTo(100, 0);
    expect(moveAccuracy(0.6, 0.7)).toBeCloseTo(100, 0); // 이득은 손실 0
    expect(moveAccuracy(0.6, 0.5)).toBeLessThan(moveAccuracy(0.6, 0.55));
    expect(moveAccuracy(1, 0)).toBeGreaterThanOrEqual(0);
  });
  it('게임 정확도는 큰 실수 하나에 민감(조화평균 포함)', () => {
    const steady = gameAccuracy([90, 90, 90, 90]);
    const oneBlunder = gameAccuracy([100, 100, 100, 60]);
    expect(steady).toBeCloseTo(90);
    expect(oneBlunder).toBeLessThan(90);
  });
  it('추정 레이팅: 정확도가 높을수록 높고, 짧은 게임은 1200 쪽으로 당김', () => {
    expect(estimateRating(95, 40)).toBeGreaterThan(estimateRating(75, 40));
    expect(Math.abs(estimateRating(95, 2) - 1200)).toBeLessThan(Math.abs(estimateRating(95, 40) - 1200));
  });
  it('평가값 표시', () => {
    expect(formatScore({ cp: 125 })).toBe('+1.25');
    expect(formatScore({ cp: -40 })).toBe('-0.40');
    expect(formatScore({ mate: 3 })).toBe('M3');
    expect(formatScore({ mate: -2 })).toBe('-M2');
    expect(formatScore({ mate: 0.5 })).toBe('1-0');
    expect(formatScore({ mate: -0.5 })).toBe('0-1');
    expect(evalBarRatio({ cp: 0 })).toBeCloseTo(0.5);
  });
});

describe('분류 기준', () => {
  it('손실 경계', () => {
    expect(clsFromLoss(0, true)).toBe('best');
    expect(clsFromLoss(0.019, false)).toBe('excellent');
    expect(clsFromLoss(0.02, false)).toBe('good');
    expect(clsFromLoss(0.05, false)).toBe('inaccuracy');
    expect(clsFromLoss(0.1, false)).toBe('mistake');
    expect(clsFromLoss(0.2, false)).toBe('blunder');
  });
  it('종료 포지션 평가', () => {
    const mate = new Chess('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3'); // 바보 메이트
    expect(terminalScore(mate)).toEqual({ mate: -0.5 });
    expect(terminalScore(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))).toEqual({ cp: 0 }); // 스테일메이트
    expect(terminalScore(new Chess())).toBeNull();
  });
  it('메이트 부호와 판세 등급', () => {
    expect(mateFor({ mate: 3 }, 'w')).toBe(3);
    expect(mateFor({ mate: 3 }, 'b')).toBe(-3);
    expect(mateFor({ cp: 10 }, 'w')).toBeUndefined();
    expect([bucket(0.8), bucket(0.5), bucket(0.2)]).toEqual([2, 1, 0]);
  });
});

describe('재생 멈춤 지점', () => {
  it('정석 끝, 짚어볼 수(부정확 이상·묘수·좋은 발견), 마지막 수에서 멈추고 평범한 수는 건너뜀', () => {
    const cls = ['book', 'book', 'book', 'best', 'good', 'inaccuracy', 'excellent', 'brilliant', 'best', 'blunder', 'good'] as const;
    const moves = cls.map((c, i) => ({ ply: i + 1, cls: c }));
    expect(stopPlies(moves)).toEqual([3, 6, 8, 10, 11]);
    expect(stopPlies([])).toEqual([]);
    expect(stopPlies([{ ply: 1, cls: 'book' }])).toEqual([1]); // 정석으로만 끝난 게임은 마지막 수 하나
  });
});

describe('오프닝 사전', () => {
  it('모든 수순이 합법', () => {
    expect(invalidOpenings()).toEqual([]);
  });
  it('이름과 정석 판정, 트랜스포지션 인식', () => {
    const c = new Chess();
    for (const s of ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6']) c.move(s);
    expect(openingNameAt(c.fen())).toBe('시실리안 디펜스: 나이도르프');
    // 1.Nf3 d5 2.d4 → 1.d4 d5 2.Nf3 과 같은 포지션
    const t = new Chess();
    for (const s of ['Nf3', 'd5', 'd4']) t.move(s);
    expect(isBookPosition(t.fen())).toBe(true);
    const fens = [new Chess().fen()];
    const g = new Chess();
    for (const s of ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'h6']) {
      g.move(s);
      fens.push(g.fen());
    }
    expect(detectOpening(fens)?.name).toBe('퀸즈 갬빗 거절: 오소독스');
  });
});

describe('기타 규칙', () => {
  it('메이트 불가 판정(시간패 → 무승부)', () => {
    expect(cannotMate(new Chess('8/8/8/4k3/8/8/8/4K2N w - - 0 1'), 'w')).toBe(true); // K+N
    expect(cannotMate(new Chess('8/8/8/4k3/8/8/8/4K2R w - - 0 1'), 'w')).toBe(false); // K+R
    expect(cannotMate(new Chess('8/8/8/4k3/8/8/8/4K3 w - - 0 1'), 'b')).toBe(true); // 맨 킹
  });
  it('로컬 날짜 형식', () => {
    expect(localDate(new Date(2026, 0, 5, 1, 0))).toBe('2026-01-05');
  });
  it('UCI info 파싱(흑 차례면 부호 반전)', () => {
    const r = parseInfo('info depth 12 seldepth 18 multipv 2 score cp 35 nodes 1 pv e7e5 g1f3', true);
    expect(r?.mpv).toBe(2);
    expect(r?.line.score).toEqual({ cp: -35 });
    expect(r?.line.pv).toEqual(['e7e5', 'g1f3']);
    expect(parseInfo('info depth 5 score mate 2 pv d1h5', false)?.line.score).toEqual({ mate: 2 });
    expect(parseInfo('info string NNUE enabled', false)).toBeNull();
  });
});
