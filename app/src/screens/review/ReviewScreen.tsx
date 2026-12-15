import { useEffect, useState } from 'react';
import { useNav } from '../../nav';
import { deleteGame, listGames, type GameRecord } from '../../store/db';
import ImportPanel from '../../ui/ImportPanel';
import { IconAnalysis } from '../../ui/icons';
import GameRow from './GameRow';
import ReviewGame from './ReviewGame';

export default function ReviewScreen() {
  const nav = useNav();
  if (!nav.gameId) return <ReviewHome />;
  return <ReviewGame key={nav.gameId} gameId={nav.gameId} initialPly={nav.initialPly} />;
}

function ReviewHome() {
  const nav = useNav();
  const [games, setGames] = useState<GameRecord[] | null>(null);
  useEffect(() => {
    void listGames().then(setGames);
  }, []);
  return (
    <div className="page">
      <header className="rv-head">
        <div className="rv-title">
          <h1>리뷰</h1>
        </div>
        <button className="btn sm" onClick={() => nav.go('analysis')}>
          <IconAnalysis size={17} /> 분석 보드
        </button>
      </header>
      <div className="two">
        <ImportPanel />
        <div className="stack">
          <h2 className="section-title">내 게임{games ? ` · ${games.length}` : ''}</h2>
          {games && games.length === 0 && (
            <div className="card empty">
              <p className="muted">아직 게임이 없어요. 봇과 한 판 두거나, 게임을 불러오세요. 리뷰는 이 기기에서 돌아가서 횟수 제한이 없어요.</p>
              <button className="btn primary" onClick={() => nav.go('play')}>
                봇과 대국하기
              </button>
            </div>
          )}
          <div className="glist">
            {(games ?? []).map((g) => (
              <GameRow
                key={g.id}
                g={g}
                onOpen={() => nav.go('review', { gameId: g.id })}
                onDelete={async () => {
                  if (!confirm('이 게임과 리뷰, 관련 퍼즐을 삭제할까요?')) return;
                  await deleteGame(g.id);
                  setGames(await listGames());
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
