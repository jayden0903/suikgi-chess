import { useEffect, useState } from 'react';
import { useNav } from '../../nav';
import { listGames, type GameRecord } from '../../store/db';
import ImportPanel from '../../ui/ImportPanel';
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
      <div className="page-head">
        <div>
          <h1 className="page-title">게임 리뷰</h1>
          <p className="page-sub">엔진이 이 기기에서 돌아가서 리뷰 횟수에 제한이 없어요.</p>
        </div>
      </div>
      <div className="two">
        <ImportPanel />
        <div className="card">
          <h3>최근 게임</h3>
          {games && games.length === 0 && (
            <div className="empty">
              <p className="muted">아직 게임이 없어요. 봇과 한 판 두거나, 왼쪽에서 게임을 불러오세요.</p>
              <button className="btn primary" onClick={() => nav.go('play')}>
                봇과 대국하기
              </button>
            </div>
          )}
          <div className="glist">
            {(games ?? []).slice(0, 12).map((g) => (
              <GameRow key={g.id} g={g} onOpen={() => nav.go('review', { gameId: g.id })} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
