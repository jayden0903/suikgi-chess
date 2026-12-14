import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { clear, createStore } from 'idb-keyval';
import {
  clearAll,
  deleteGame,
  exportAll,
  findBySourceKey,
  getGame,
  getPositions,
  getReview,
  importAll,
  listGames,
  listPuzzles,
  movesKey,
  recordPuzzle,
  saveGame,
  savePositions,
  saveReview,
  type GameRecord,
} from '../src/store/db';
import { computeStats } from '../src/stats/computeStats';
import { pickNext } from '../src/screens/PuzzleScreen';
import { CLS_ORDER, type Cls, type GameReview, type MoveReview } from '../src/review/types';

const counts = () => Object.fromEntries(CLS_ORDER.map((c) => [c, 0])) as Record<Cls, number>;

function game(id: string, extra: Partial<GameRecord> = {}): GameRecord {
  return { id, createdAt: Date.now(), pgn: '1. e4 e5 *', white: '나', black: '봇', result: '1-0', userColor: 'w', source: 'bot', plies: 2, ...extra };
}

function move(ply: number, cls: Cls, color: 'w' | 'b' = 'w'): MoveReview {
  return {
    ply, color, san: 'e4', uci: 'e2e4', fenBefore: 'f', fenAfter: 'f', evalBefore: { cp: 0 }, evalAfter: { cp: 0 },
    winBefore: 0.5, winAfter: 0.5, loss: 0, accuracy: 90, bestUci: 'd2d4', bestSan: 'd4', bestLine: ['d4'], replyLine: [],
    cls, phase: 'opening', tags: cls === 'blunder' ? ['hanging'] : [], title: `t${ply}`, notes: ['n'],
  };
}

function review(moves: MoveReview[], acc = 80): GameReview {
  const side = { accuracy: acc, rating: 1200, counts: counts(), phase: { opening: acc, middlegame: null, endgame: null } };
  return { version: 4, depth: 10, moves, evals: [], white: side, black: { ...side, accuracy: 70 }, opening: '이탈리안 게임', keyMoments: [], lessons: [], summary: '', userColor: 'w' };
}

beforeEach(async () => {
  await clear(createStore('keyval-store', 'keyval'));
});

describe('저장소', () => {
  it('동시에 여러 게임을 저장해도 하나도 잃지 않음(원자적 update)', async () => {
    await Promise.all(Array.from({ length: 20 }, (_, i) => saveGame(game('g' + i))));
    expect((await listGames()).length).toBe(20);
  });

  it('리뷰 저장 시 요약·퍼즐 생성, 재분석 시 퍼즐 진척 유지', async () => {
    await saveGame(game('a'));
    await saveReview('a', review([move(1, 'blunder'), move(2, 'best', 'b'), move(3, 'mistake'), move(5, 'good')]));
    const g = await getGame('a');
    expect(g?.summary?.accuracy).toBe(80);
    expect(g?.summary?.tags.hanging).toBe(1);
    let pz = await listPuzzles();
    expect(pz.map((p) => p.id).sort()).toEqual(['a-1', 'a-3']); // 내 실수만
    await recordPuzzle('a-1', true);
    await saveReview('a', review([move(1, 'blunder'), move(3, 'mistake')]));
    pz = await listPuzzles();
    expect(pz.find((p) => p.id === 'a-1')?.solved).toBe(1);
  });

  it('삭제된 게임에는 리뷰를 저장하지 않음', async () => {
    expect(await saveReview('ghost', review([move(1, 'blunder')]))).toBeUndefined();
    expect(await getReview('ghost')).toBeUndefined();
    expect(await listPuzzles()).toEqual([]);
  });

  it('게임 삭제 시 리뷰·퍼즐도 삭제', async () => {
    await saveGame(game('a'));
    await saveGame(game('b'));
    await saveReview('a', review([move(1, 'blunder')]));
    await saveReview('b', review([move(1, 'blunder')]));
    await savePositions('a', 14, [{ fen: 'x' }]);
    await savePositions('b', 14, [{ fen: 'y' }]);
    await deleteGame('a');
    expect((await listGames()).map((g) => g.id)).toEqual(['b']);
    expect(await getReview('a')).toBeUndefined();
    expect(await getPositions('a', 14)).toBeUndefined();
    expect(await getPositions('b', 14)).toEqual([{ fen: 'y' }]);
    expect((await listPuzzles()).map((p) => p.gameId)).toEqual(['b']);
  });

  it('중복 불러오기 감지 키', async () => {
    const key = movesKey(['e4', 'e5', 'Nf3']);
    expect(key).toBe(movesKey(['e4', 'e5', 'Nf3']));
    expect(key).not.toBe(movesKey(['e4', 'e5', 'Nc3']));
    await saveGame(game('a', { sourceKey: key }));
    expect((await findBySourceKey(key))?.id).toBe('a');
  });

  it('백업 내보내기 → 전체 삭제 → 가져오기 왕복', async () => {
    await saveGame(game('a'));
    await saveReview('a', review([move(1, 'blunder')]));
    const json = await exportAll();
    await clearAll();
    expect(await listGames()).toEqual([]);
    expect(await importAll(json)).toBe(1);
    expect(await importAll(json)).toBe(0); // 두 번 가져와도 중복 없음
    expect((await getReview('a'))?.moves.length).toBe(1);
    expect((await listPuzzles()).length).toBe(1);
    await expect(importAll('{"nope":1}')).rejects.toThrow();
  });
});

describe('통계와 퍼즐 선택', () => {
  it('승무패·정확도 추이·약점 비율', () => {
    const t = Date.now();
    const gs: GameRecord[] = [0, 1, 2].map((i) =>
      game('g' + i, {
        createdAt: t + i,
        result: i === 2 ? '1/2-1/2' : i === 1 ? '0-1' : '1-0',
        summary: { accuracy: 70 + i * 10, oppAccuracy: 60, rating: 1200, depth: 10, counts: counts(), tags: { hanging: 2 }, phase: { opening: 80, middlegame: 60, endgame: null }, opening: '이탈리안 게임: 지우오코 피아노', userMoves: 20 },
      }),
    );
    gs.push(game('no-review'));
    const s = computeStats(gs);
    expect([s.reviewed, s.wins, s.losses, s.draws]).toEqual([3, 1, 1, 1]);
    expect(s.accSeries).toEqual([70, 80, 90]);
    expect(s.weak[0]).toEqual({ tag: 'hanging', rate: 10 });
    expect(s.phase.middlegame).toBe(60);
    expect(s.plan.join(' ')).toMatch(/미들게임/);
    expect(s.openings[0]).toMatchObject({ name: '이탈리안 게임', n: 3 });
  });

  it('퍼즐 순서: 안 푼 것 → 틀린 것 → 오래된 것, 방금 푼 것은 제외', () => {
    const p = (id: string, attempts: number, lastResult?: 'ok' | 'fail', lastTried = 0) =>
      ({ id, gameId: 'g', ply: 1, fen: '', bestUci: '', bestSan: '', line: [], cls: 'blunder', tags: [], title: '', attempts, solved: 0, lastResult, lastTried }) as const;
    const all = [p('solved', 1, 'ok', 5), p('failed', 1, 'fail', 9), p('fresh', 0)];
    expect(pickNext(all, undefined, () => 0)?.id).toBe('fresh');
    expect(pickNext(all, 'fresh', () => 0)?.id).toBe('failed');
    expect(pickNext([all[0], all[1]], 'failed', () => 0)?.id).toBe('solved');
    expect(pickNext([], undefined)).toBeNull();
  });
});

describe('백업·전체 삭제: 학습 기록 포함', () => {
  it('내보내기에 퍼즐 레이팅·학습이 들어가고, 가져오면 더 많이 푼 쪽을 채택, 전체 삭제는 모두 지움', async () => {
    const db = await import('../src/store/db');
    const kv = await import('idb-keyval');
    await kv.set('tactics:state', { rating: 1500, games: 40, solved: 30, streak: 0, best: 1500, history: [], seen: {} });
    await kv.set('learn:state', { lessons: { fork: { done: true } }, openings: { italian: { mastery: 60, runs: 3, perfect: 1 } } });
    const json = await db.exportAll();
    await kv.set('tactics:state', { rating: 1200, games: 2, solved: 1, streak: 0, best: 1200, history: [], seen: {} });
    await kv.set('learn:state', { lessons: { pin: { done: true } }, openings: {} });
    await db.importAll(json);
    expect(((await kv.get('tactics:state')) as { rating: number }).rating).toBe(1500);
    const l = (await kv.get('learn:state')) as { lessons: Record<string, unknown>; openings: Record<string, unknown> };
    expect(Object.keys(l.lessons).sort()).toEqual(['fork', 'pin']);
    expect(l.openings.italian).toBeTruthy();
    await db.clearAll();
    expect(await kv.get('tactics:state')).toBeUndefined();
    expect(await kv.get('learn:state')).toBeUndefined();
  });
});
