import { useState } from 'react';
import TacticsPuzzles from './puzzles/TacticsPuzzles';
import MistakePuzzles from './puzzles/MistakePuzzles';

export { pickNext } from './puzzles/MistakePuzzles';

export default function PuzzleScreen() {
  const [view, setView] = useState<'rated' | 'mine'>('rated');
  return (
    <div className="review-page">
      <header className="rv-head">
        <div className="rv-title">
          <b>퍼즐</b>
          <span className="muted tiny">{view === 'rated' ? 'Lichess 퍼즐 DB에서 고른 4,300여 문제' : '리뷰에서 나온 내 실수 장면'}</span>
        </div>
        <div className="seg">
          <button className={view === 'rated' ? 'on' : ''} onClick={() => setView('rated')}>
            레이팅 퍼즐
          </button>
          <button className={view === 'mine' ? 'on' : ''} onClick={() => setView('mine')}>
            내 실수
          </button>
        </div>
      </header>
      {view === 'rated' ? <TacticsPuzzles /> : <MistakePuzzles />}
    </div>
  );
}
