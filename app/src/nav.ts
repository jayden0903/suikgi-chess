import { createContext, useContext } from 'react';
import type { Color } from 'chess.js';

export type Tab = 'play' | 'review' | 'puzzles' | 'history' | 'settings';

/** 리뷰 등에서 "이 장면부터 봇과 두기" 요청 */
export interface PlayRequest {
  id: number;
  fen: string;
  color: Color;
}

export interface Nav {
  tab: Tab;
  gameId: string | null;
  initialPly: number | null;
  playRequest: PlayRequest | null;
  go: (tab: Tab, opts?: { gameId?: string | null; ply?: number; fen?: string; color?: Color }) => void;
}

export const NavContext = createContext<Nav>({
  tab: 'play',
  gameId: null,
  initialPly: null,
  playRequest: null,
  go: () => {},
});

export const useNav = () => useContext(NavContext);
