// 레이팅 퍼즐 진행 상태(IndexedDB, 원자적 update)
import { get, update } from 'idb-keyval';
import { updateRating } from '../tactics/tactics';

export interface TacticsState {
  rating: number;
  games: number;
  solved: number;
  streak: number;
  best: number;
  history: { id: string; ok: boolean; r: number; d: number; t: number }[];
  seen: Record<string, number>;
}

const KEY = 'tactics:state';
export const INITIAL: TacticsState = { rating: 1200, games: 0, solved: 0, streak: 0, best: 1200, history: [], seen: {} };

export async function getTactics(): Promise<TacticsState> {
  return { ...INITIAL, ...(((await get(KEY)) as TacticsState | undefined) ?? {}) };
}

/** 결과 기록 → 새 상태와 레이팅 변화 */
export async function recordTactic(id: string, puzzleRating: number, ok: boolean): Promise<{ state: TacticsState; delta: number }> {
  let out: TacticsState = INITIAL;
  let delta = 0;
  await update<TacticsState>(KEY, (cur) => {
    const s = { ...INITIAL, ...(cur ?? {}) };
    const r = updateRating(s.rating, puzzleRating, ok, s.games);
    delta = r.delta;
    out = {
      rating: r.rating,
      games: s.games + 1,
      solved: s.solved + (ok ? 1 : 0),
      streak: ok ? s.streak + 1 : 0,
      best: Math.max(s.best, r.rating),
      history: [...s.history, { id, ok, r: r.rating, d: r.delta, t: Date.now() }].slice(-500),
      seen: { ...s.seen, [id]: Date.now() },
    };
    return out;
  });
  return { state: out, delta };
}

/** 본 문제 표시만(기록 없이 넘긴 경우) */
export async function markSeen(id: string): Promise<TacticsState> {
  let out: TacticsState = INITIAL;
  await update<TacticsState>(KEY, (cur) => {
    const s = { ...INITIAL, ...(cur ?? {}) };
    out = { ...s, seen: { ...s.seen, [id]: Date.now() } };
    return out;
  });
  return out;
}
