import { useCallback, useEffect, useMemo, useState, type ComponentType } from 'react';
import { NavContext, type AnalysisRequest, type Nav, type PlayRequest, type Tab } from './nav';
import PlayScreen from './screens/PlayScreen';
import ReviewScreen from './screens/review/ReviewScreen';
import AnalysisScreen from './screens/AnalysisScreen';
import MoreScreen from './screens/MoreScreen';
import PuzzleScreen from './screens/PuzzleScreen';
import LearnScreen from './screens/LearnScreen';
import { engine } from './engine/stockfish';
import { installAudioUnlock } from './chess/sound';
import { IconBook, IconPlay, IconPuzzle, IconReview, IconUser } from './ui/icons';
import { Toaster } from './ui/toast';
import { useUpdateReady } from './pwa';
import WhatsNew from './ui/WhatsNew';

const TABS: { id: Tab; label: string; Icon: ComponentType<{ size?: number }> }[] = [
  { id: 'play', label: '대국', Icon: IconPlay },
  { id: 'puzzles', label: '퍼즐', Icon: IconPuzzle },
  { id: 'learn', label: '학습', Icon: IconBook },
  { id: 'review', label: '리뷰', Icon: IconReview },
  { id: 'more', label: '나', Icon: IconUser },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('play');
  const [gameId, setGameId] = useState<string | null>(null);
  const [initialPly, setInitialPly] = useState<number | null>(null);
  const [playRequest, setPlayRequest] = useState<PlayRequest | null>(null);
  const [analysisRequest, setAnalysisRequest] = useState<AnalysisRequest | null>(null);

  useEffect(() => {
    installAudioUnlock();
    const t = setTimeout(() => void engine.warmup().catch(() => {}), 400);
    return () => clearTimeout(t);
  }, []);

  const go = useCallback<Nav['go']>((t, opts) => {
    setTab(t);
    // 옵션 없이 리뷰로 돌아오면 보던 게임을 그대로 보여줌(분석 보드 → 뒤로)
    if (t === 'review' && opts) {
      setGameId(opts?.gameId ?? null);
      setInitialPly(opts?.ply ?? null);
    }
    if (t === 'play' && opts?.fen && opts.color) setPlayRequest({ id: Date.now(), fen: opts.fen, color: opts.color });
    if (t === 'analysis' && opts?.fen) setAnalysisRequest({ id: Date.now(), fen: opts.fen, moves: opts.moves ?? [], ply: opts.ply ?? 0, color: opts.color });
    window.scrollTo(0, 0);
  }, []);

  const nav = useMemo<Nav>(
    () => ({ tab, gameId, initialPly, playRequest, analysisRequest, go }),
    [tab, gameId, initialPly, playRequest, analysisRequest, go],
  );

  const upd = useUpdateReady();
  return (
    <NavContext.Provider value={nav}>
      <div className="statusbar-shade" aria-hidden />
      <Toaster />
      <WhatsNew />
      {upd.ready && (
        <div className="update-bar" role="status">
          <span>새 버전이 있어요</span>
          <button className="btn sm primary" onClick={upd.apply}>
            업데이트
          </button>
        </div>
      )}
      <div className="app">
        <nav className="rail" aria-label="주 메뉴">
          <button className="logo" onClick={() => go('play')} aria-label="수읽기 홈">
            <img src={`${import.meta.env.BASE_URL}icons/favicon.svg`} alt="" />
          </button>
          {TABS.map(({ id, label, Icon }) => {
            // 분석 보드는 리뷰 탭 안의 도구
            const on = tab === id || (id === 'review' && tab === 'analysis');
            return (
              <button
                key={id}
                className={'tab' + (on ? ' on' : '')}
                aria-current={on ? 'page' : undefined}
                onClick={() => (id === 'review' ? go('review', { gameId: tab === 'review' ? null : gameId }) : go(id))}
              >
                <span className="tab-ico">
                  <Icon size={23} />
                </span>
                {label}
              </button>
            );
          })}
        </nav>
        <main className="main">
          {/* 대국은 탭을 옮겨도 이어지도록 항상 마운트(숨긴 동안 시계는 멈춤) */}
          <div hidden={tab !== 'play'}>
            <PlayScreen active={tab === 'play'} />
          </div>
          {tab === 'review' && <ReviewScreen />}
          {/* 분석 보드도 탭을 옮겨도 유지 */}
          <div hidden={tab !== 'analysis'}>
            <AnalysisScreen active={tab === 'analysis'} />
          </div>
          {tab === 'puzzles' && <PuzzleScreen />}
          {/* 학습도 진행 중인 강의를 잃지 않도록 유지 */}
          <div hidden={tab !== 'learn'}>
            <LearnScreen />
          </div>
          {tab === 'more' && <MoreScreen />}
        </main>
      </div>
    </NavContext.Provider>
  );
}
