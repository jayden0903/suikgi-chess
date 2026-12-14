import { useSyncExternalStore } from 'react';

export type BoardTheme = 'tournament' | 'walnut' | 'ocean' | 'marble' | 'forest';
export type Depth = 'fast' | 'normal' | 'deep';

export interface Settings {
  v?: number;
  boardTheme: BoardTheme;
  coords: boolean;
  sound: boolean;
  depth: Depth;
  coachMode: boolean;
  showBadgesOnBoard: boolean;
  chesscomUser: string;
  lastBotId: string;
  lastColor: 'w' | 'b' | 'random';
  lastTime: string;
  /** 봇이 생각 시간 없이 바로 두기 */
  quickBot: boolean;
}

export const DEPTH_VALUE: Record<Depth, number> = { fast: 10, normal: 14, deep: 18 };
export const DEPTH_LABEL: Record<Depth, string> = { fast: '빠름 (깊이 10)', normal: '보통 (깊이 14)', deep: '정밀 (깊이 18)' };

export const BOARD_THEMES: Record<BoardTheme, { name: string; light: string; dark: string }> = {
  tournament: { name: '토너먼트', light: '#e9ebd2', dark: '#6f9150' },
  walnut: { name: '호두', light: '#ecd7b4', dark: '#a9744b' },
  ocean: { name: '바다', light: '#dfe6ea', dark: '#7d99ad' },
  forest: { name: '숲', light: '#e6e9d3', dark: '#7f9a69' },
  marble: { name: '대리석', light: '#e9e6e1', dark: '#9b958c' },
};

const isMobile = typeof navigator !== 'undefined' && /iPhone|iPad|Android/i.test(navigator.userAgent);

const DEFAULTS: Settings = {
  v: 3,
  boardTheme: 'tournament',
  coords: true,
  sound: true,
  depth: isMobile ? 'fast' : 'normal',
  coachMode: false,
  showBadgesOnBoard: true,
  chesscomUser: '',
  lastBotId: 'squirrel',
  lastColor: 'w',
  lastTime: 'none',
  quickBot: false,
};

const KEY = 'suikgi:settings';
let state: Settings = load();
const subs = new Set<() => void>();

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<Settings>;
      // v3 디자인: 보드 기본값을 토너먼트로 한 번 옮김
      if ((saved.v ?? 0) < 3) {
        saved.boardTheme = 'tournament';
        saved.v = 3;
      }
      return { ...DEFAULTS, ...saved };
    }
  } catch {
    /* ignore */
  }
  return { ...DEFAULTS };
}

export function getSettings(): Settings {
  return state;
}

export function updateSettings(patch: Partial<Settings>) {
  state = { ...state, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
  subs.forEach((f) => f());
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => state,
  );
}
