import { useCallback, useEffect, useMemo, useState, type ComponentType } from 'react';
import { NavContext, type Nav, type PlayRequest, type Tab } from './nav';
import PlayScreen from './screens/PlayScreen';
import ReviewScreen from './screens/review/ReviewScreen';
import HistoryScreen from './screens/HistoryScreen';
import PuzzleScreen from './screens/PuzzleScreen';
import SettingsScreen from './screens/SettingsScreen';
import { engine } from './engine/stockfish';
import { installAudioUnlock } from './chess/sound';
import { IconPlay, IconPuzzle, IconReview, IconSettings, IconStats } from './ui/icons';

const TABS: { id: Tab; label: string; Icon: ComponentType<{ size?: number }> }[] = [
  { id: 'play', label: '대국', Icon: IconPlay },
  { id: 'review', label: '리뷰', Icon: IconReview },
  { id: 'puzzles', label: '퍼즐', Icon: IconPuzzle },
  { id: 'history', label: '기록', Icon: IconStats },
  { id: 'settings', label: '설정', Icon: IconSettings },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('play');
  const [gameId, setGameId] = useState<string | null>(null);
  const [initialPly, setInitialPly] = useState<number | null>(null);
  const [playRequest, setPlayRequest] = useState<PlayRequest | null>(null);

  useEffect(() => {
    installAudioUnlock();
    const t = setTimeout(() => void engine.warmup().catch(() => {}), 400);
    return () => clearTimeout(t);
  }, []);

  const go = useCallback<Nav['go']>((t, opts) => {
    setTab(t);
    if (t === 'review') {
      setGameId(opts?.gameId ?? null);
      setInitialPly(opts?.ply ?? null);
    }
    if (t === 'play' && opts?.fen && opts.color) setPlayRequest({ id: Date.now(), fen: opts.fen, color: opts.color });
    window.scrollTo(0, 0);
  }, []);

  const nav = useMemo<Nav>(() => ({ tab, gameId, initialPly, playRequest, go }), [tab, gameId, initialPly, playRequest, go]);

  return (
    <NavContext.Provider value={nav}>
      <div className="statusbar-shade" aria-hidden />
      <div className="app">
        <nav className="rail" aria-label="주 메뉴">
          <button className="logo" onClick={() => go('play')} aria-label="수읽기 홈">
            <img src={`${import.meta.env.BASE_URL}icons/favicon.svg`} alt="" />
          </button>
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              className={'tab' + (tab === id ? ' on' : '')}
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => (id === 'review' ? go('review', { gameId: tab === 'review' ? null : gameId }) : go(id))}
            >
              <Icon size={24} />
              {label}
            </button>
          ))}
        </nav>
        <main className="main">
          {/* 대국은 탭을 옮겨도 이어지도록 항상 마운트(숨긴 동안 시계는 멈춤) */}
          <div hidden={tab !== 'play'}>
            <PlayScreen active={tab === 'play'} />
          </div>
          {tab === 'review' && <ReviewScreen />}
          {tab === 'puzzles' && <PuzzleScreen />}
          {tab === 'history' && <HistoryScreen />}
          {tab === 'settings' && <SettingsScreen />}
        </main>
      </div>
    </NavContext.Provider>
  );
}
