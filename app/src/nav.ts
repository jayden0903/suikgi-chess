import { createContext, useContext } from 'react';
import type { Color } from 'chess.js';

export type Tab = 'play' | 'review' | 'analysis' | 'puzzles' | 'learn' | 'more';

/** 리뷰 등에서 "이 장면부터 봇과 두기" 요청 */
export interface PlayRequest {
  id: number;
  fen: string;
  color: Color;
}

/** 분석 보드로 넘길 내용: 시작 FEN + 수순(UCI) + 보여줄 위치 */
export interface AnalysisRequest {
  id: number;
  fen: string;
  moves: string[];
  ply: number;
  /** 보드를 볼 방향(내 색) */
  color?: Color;
}

export interface Nav {
  tab: Tab;
  analysisRequest: AnalysisRequest | null;
  gameId: string | null;
  initialPly: number | null;
  playRequest: PlayRequest | null;
  go: (tab: Tab, opts?: { gameId?: string | null; ply?: number; fen?: string; color?: Color; moves?: string[] }) => void;
}

export const NavContext = createContext<Nav>({
  tab: 'play',
  gameId: null,
  initialPly: null,
  playRequest: null,
  analysisRequest: null,
  go: () => {},
});

export const useNav = () => useContext(NavContext);
