// 학습 진도: 강의 완료, 오프닝 숙련도(IndexedDB, 원자적 update)
import { get, update } from 'idb-keyval';

export interface OpeningProgress {
  mastery: number; // 0~100
  runs: number;
  perfect: number;
  last?: number;
}

export interface LearnState {
  lessons: Record<string, { done: boolean; at?: number }>;
  openings: Record<string, OpeningProgress>;
}

const KEY = 'learn:state';
const EMPTY: LearnState = { lessons: {}, openings: {} };

export async function getLearn(): Promise<LearnState> {
  return { ...EMPTY, ...(((await get(KEY)) as LearnState | undefined) ?? {}) };
}

export async function completeLesson(id: string): Promise<LearnState> {
  let out = EMPTY;
  await update<LearnState>(KEY, (cur) => {
    const s = { ...EMPTY, ...(cur ?? {}) };
    out = { ...s, lessons: { ...s.lessons, [id]: { done: true, at: Date.now() } } };
    return out;
  });
  return out;
}

/** 숙련도: 실수 없이 완주 +34, 실수 1번 +12, 그 이상 −10 (0~100) */
export function nextMastery(cur: number, mistakes: number): number {
  const d = mistakes === 0 ? 34 : mistakes === 1 ? 12 : -10;
  return Math.max(0, Math.min(100, cur + d));
}

export async function recordOpeningRun(id: string, mistakes: number): Promise<LearnState> {
  let out = EMPTY;
  await update<LearnState>(KEY, (cur) => {
    const s = { ...EMPTY, ...(cur ?? {}) };
    const p = s.openings[id] ?? { mastery: 0, runs: 0, perfect: 0 };
    out = {
      ...s,
      openings: {
        ...s.openings,
        [id]: { mastery: nextMastery(p.mastery, mistakes), runs: p.runs + 1, perfect: p.perfect + (mistakes === 0 ? 1 : 0), last: Date.now() },
      },
    };
    return out;
  });
  return out;
}
