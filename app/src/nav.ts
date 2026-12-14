import { createContext, useContext } from 'react';

export type Tab = 'play' | 'review' | 'puzzles' | 'history' | 'settings';

export interface Nav {
  tab: Tab;
  gameId: string | null;
  go: (tab: Tab, opts?: { gameId?: string | null; ply?: number }) => void;
  initialPly: number | null;
}

export const NavContext = createContext<Nav>({
  tab: 'play',
  gameId: null,
  initialPly: null,
  go: () => {},
});

export const useNav = () => useContext(NavContext);
