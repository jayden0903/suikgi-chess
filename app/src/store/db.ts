// IndexedDB 저장소: 게임, 리뷰, 퍼즐
// 목록 쓰기는 모두 idb-keyval update()(한 트랜잭션 안에서 읽고 쓰기)로 처리해 동시 저장이 서로 덮어쓰지 않게 합니다.
import { get, set, del, update } from 'idb-keyval';
import type { Color } from 'chess.js';
import type { Cls, GameReview, Tag } from '../review/types';

export type Result = '1-0' | '0-1' | '1/2-1/2' | '*';

export interface GameSummary {
  accuracy: number; // 사용자 기준
  oppAccuracy: number;
  rating: number;
  depth: number;
  counts: Record<Cls, number>;
  tags: Partial<Record<Tag, number>>;
  phase: { opening: number | null; middlegame: number | null; endgame: number | null };
  opening: string | null;
  userMoves: number;
}

export interface GameRecord {
  id: string;
  createdAt: number;
  pgn: string;
  white: string;
  black: string;
  result: Result;
  userColor: Color;
  source: 'bot' | 'pgn' | 'chesscom';
  /** 중복 불러오기 방지 키(chess.com URL 또는 수순 해시) */
  sourceKey?: string;
  botId?: string;
  termination?: string;
  timeControl?: string;
  plies: number;
  summary?: GameSummary;
}

export interface Puzzle {
  id: string;
  gameId: string;
  ply: number;
  fen: string;
  bestUci: string;
  bestSan: string;
  line: string[];
  cls: Cls;
  tags: Tag[];
  title: string;
  attempts: number;
  solved: number;
  lastResult?: 'ok' | 'fail';
  lastTried?: number;
}

const INDEX = 'games:index';
const PUZZLES = 'puzzles';
const reviewKey = (id: string) => 'review:' + id;
// v2: 큰 실수 후보를 깊게 재확인한 결과(재확인 전 캐시는 다시 분석)
const posKey = (id: string, depth: number) => `pos:${id}:${depth}:v2`;
const legacyPosKey = (id: string, depth: number) => `pos:${id}:${depth}`;
const POS_DEPTHS = [10, 14, 18];
// 학습 기록 키(store/tactics.ts, store/learn.ts, PuzzleRush와 같은 값)
const TACTICS = 'tactics:state';
const LEARN = 'learn:state';
const RUSH_BEST = 'suikgi:rush-best';
function lsGet(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function lsSet(k: string, v: string | null) {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* 저장소를 못 쓰는 환경 */
  }
}

/** 엔진 분석 결과(국면별) 캐시: 설명 로직만 바뀌면 다시 분석하지 않고 바로 다시 만듦 */
export async function getPositions<T>(id: string, depth: number): Promise<T[] | undefined> {
  return (await get(posKey(id, depth))) as T[] | undefined;
}
export async function savePositions<T>(id: string, depth: number, pos: T[]): Promise<void> {
  await set(posKey(id, depth), pos);
  await del(legacyPosKey(id, depth)).catch(() => {});
}
async function delPositions(id: string) {
  for (const d of POS_DEPTHS) {
    await del(posKey(id, d));
    await del(legacyPosKey(id, d));
  }
}

export async function listGames(): Promise<GameRecord[]> {
  return ((await get(INDEX)) as GameRecord[] | undefined) ?? [];
}

export async function getGame(id: string): Promise<GameRecord | undefined> {
  return (await listGames()).find((g) => g.id === id);
}

export async function findBySourceKey(key: string): Promise<GameRecord | undefined> {
  return (await listGames()).find((g) => g.sourceKey === key);
}

export async function saveGame(rec: GameRecord): Promise<void> {
  await update<GameRecord[]>(INDEX, (all = []) => {
    const i = all.findIndex((g) => g.id === rec.id);
    if (i >= 0) {
      const next = all.slice();
      next[i] = rec;
      return next;
    }
    return [rec, ...all];
  });
}

/** 기존 기록의 일부만 바꿈(없으면 무시) */
export async function patchGame(id: string, patch: Partial<GameRecord>): Promise<GameRecord | undefined> {
  let out: GameRecord | undefined;
  await update<GameRecord[]>(INDEX, (all = []) =>
    all.map((g) => {
      if (g.id !== id) return g;
      out = { ...g, ...patch };
      return out;
    }),
  );
  return out;
}

export async function deleteGame(id: string): Promise<void> {
  await update<GameRecord[]>(INDEX, (all = []) => all.filter((g) => g.id !== id));
  await del(reviewKey(id));
  await delPositions(id);
  await update<Puzzle[]>(PUZZLES, (all = []) => all.filter((p) => p.gameId !== id));
}

export async function getReview(id: string): Promise<GameReview | undefined> {
  return (await get(reviewKey(id))) as GameReview | undefined;
}

export function summarizeReview(review: GameReview): GameSummary {
  const u = review.userColor;
  const me = u === 'w' ? review.white : review.black;
  const opp = u === 'w' ? review.black : review.white;
  const tags: Partial<Record<Tag, number>> = {};
  for (const m of review.moves) if (m.color === u) for (const t of m.tags) tags[t] = (tags[t] ?? 0) + 1;
  return {
    accuracy: me.accuracy,
    oppAccuracy: opp.accuracy,
    rating: me.rating,
    depth: review.depth,
    counts: me.counts,
    tags,
    phase: me.phase,
    opening: review.opening,
    userMoves: review.moves.filter((m) => m.color === u).length,
  };
}

export async function saveReview(id: string, review: GameReview): Promise<GameRecord | undefined> {
  if (!(await getGame(id))) return undefined; // 그 사이 삭제됨
  await set(reviewKey(id), review);
  const rec = await patchGame(id, { summary: summarizeReview(review), userColor: review.userColor });
  if (rec) await replacePuzzles(id, puzzlesFromReview(id, review));
  return rec;
}

export function puzzlesFromReview(gameId: string, review: GameReview): Puzzle[] {
  const out: Puzzle[] = [];
  for (const m of review.moves) {
    if (m.color !== review.userColor) continue;
    if (!['mistake', 'blunder', 'miss'].includes(m.cls) || !m.bestUci || !m.bestSan) continue;
    out.push({
      id: `${gameId}-${m.ply}`,
      gameId,
      ply: m.ply,
      fen: m.fenBefore,
      bestUci: m.bestUci,
      bestSan: m.bestSan,
      line: m.bestLine,
      cls: m.cls,
      tags: m.tags,
      title: m.title,
      attempts: 0,
      solved: 0,
    });
  }
  return out;
}

/** 한 게임의 퍼즐을 새 분석으로 교체(같은 id의 진척은 유지) */
async function replacePuzzles(gameId: string, fresh: Puzzle[]) {
  const games = await listGames();
  if (!games.some((g) => g.id === gameId)) return;
  await update<Puzzle[]>(PUZZLES, (all = []) => {
    const old = new Map(all.filter((p) => p.gameId === gameId).map((p) => [p.id, p]));
    const merged = fresh.map((p) => {
      const o = old.get(p.id);
      return o ? { ...p, attempts: o.attempts, solved: o.solved, lastResult: o.lastResult, lastTried: o.lastTried } : p;
    });
    return [...merged, ...all.filter((p) => p.gameId !== gameId)];
  });
}

export async function listPuzzles(): Promise<Puzzle[]> {
  return ((await get(PUZZLES)) as Puzzle[] | undefined) ?? [];
}

/** 퍼즐 하나의 결과 기록(최신 목록 기준으로 갱신) */
export async function recordPuzzle(id: string, ok: boolean): Promise<Puzzle[]> {
  let out: Puzzle[] = [];
  await update<Puzzle[]>(PUZZLES, (all = []) => {
    out = all.map((p) =>
      p.id === id
        ? { ...p, attempts: p.attempts + 1, solved: p.solved + (ok ? 1 : 0), lastResult: ok ? 'ok' : 'fail', lastTried: Date.now() }
        : p,
    );
    return out;
  });
  return out;
}

export async function exportAll(): Promise<string> {
  const games = await listGames();
  const reviews: Record<string, GameReview | undefined> = {};
  for (const g of games) reviews[g.id] = await getReview(g.id);
  // 학습 기록(퍼즐 레이팅·강의·오프닝·러시 최고)도 함께
  const rushBest = Number(lsGet(RUSH_BEST) ?? 0) || 0;
  return JSON.stringify({ app: 'suikgi', version: 2, games, reviews, puzzles: await listPuzzles(), tactics: await get(TACTICS), learn: await get(LEARN), rushBest });
}

export async function importAll(json: string): Promise<number> {
  const data = JSON.parse(json) as {
    app?: string;
    games: GameRecord[];
    reviews: Record<string, GameReview>;
    puzzles: Puzzle[];
    tactics?: { games?: number };
    learn?: { lessons?: Record<string, { done: boolean; at?: number }>; openings?: Record<string, { mastery: number; runs: number; perfect: number; last?: number }> };
    rushBest?: number;
  };
  if (!Array.isArray(data.games)) throw new Error('잘못된 백업 파일');
  let added: GameRecord[] = [];
  await update<GameRecord[]>(INDEX, (cur = []) => {
    const ids = new Set(cur.map((g) => g.id));
    added = data.games.filter((g) => g && typeof g.id === 'string' && !ids.has(g.id));
    return [...added, ...cur].sort((a, b) => b.createdAt - a.createdAt);
  });
  for (const g of added) if (data.reviews?.[g.id]) await set(reviewKey(g.id), data.reviews[g.id]);
  const addedIds = new Set(added.map((g) => g.id));
  await update<Puzzle[]>(PUZZLES, (cur = []) => {
    const pids = new Set(cur.map((p) => p.id));
    return [...cur, ...(data.puzzles ?? []).filter((p) => addedIds.has(p.gameId) && !pids.has(p.id))];
  });
  // 퍼즐 레이팅: 더 많이 푼 쪽을 채택
  if (data.tactics && typeof data.tactics === 'object')
    await update<{ games?: number }>(TACTICS, (cur) => ((data.tactics!.games ?? 0) > (cur?.games ?? 0) ? data.tactics! : cur ?? data.tactics!));
  // 학습: 강의는 합치고, 오프닝은 더 많이 연습한 쪽
  if (data.learn && typeof data.learn === 'object') {
    const inc = data.learn;
    await update<NonNullable<typeof data.learn>>(LEARN, (cur) => {
      const c = cur ?? {};
      const openings = { ...(c.openings ?? {}) };
      for (const [k, v] of Object.entries(inc.openings ?? {})) if (!openings[k] || (v?.runs ?? 0) > (openings[k].runs ?? 0)) openings[k] = v;
      return { lessons: { ...(inc.lessons ?? {}), ...(c.lessons ?? {}) }, openings };
    });
  }
  if (typeof data.rushBest === 'number') {
    const cur = Number(lsGet(RUSH_BEST) ?? 0) || 0;
    if (data.rushBest > cur) lsSet(RUSH_BEST, String(data.rushBest));
  }
  return added.length;
}

export async function clearAll(): Promise<void> {
  const games = await listGames();
  for (const g of games) {
    await del(reviewKey(g.id));
    await delPositions(g.id);
  }
  await del(INDEX);
  await del(PUZZLES);
  // 학습 기록도 함께(퍼즐 레이팅·강의·오프닝·러시 최고)
  await del(TACTICS);
  await del(LEARN);
  lsSet(RUSH_BEST, null);
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** PGN 수순으로 만든 짧은 해시(같은 게임 중복 불러오기 감지용) */
export function movesKey(sans: string[]): string {
  let h = 5381;
  const s = sans.join(' ');
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return 'pgn:' + (h >>> 0).toString(36) + ':' + sans.length;
}
