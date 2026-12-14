import { useState } from 'react';
import TacticsPuzzles from './puzzles/TacticsPuzzles';
import MistakePuzzles from './puzzles/MistakePuzzles';
import PuzzleRush from './puzzles/PuzzleRush';

export { pickNext } from './puzzles/MistakePuzzles';

export default function PuzzleScreen() {
  const [view, setView] = useState<'rated' | 'rush' | 'mine'>('rated');
  return (
    <div className="review-page">
      <header className="rv-head">
        <div className="rv-title">
          <b>퍼즐</b>
          <span className="muted tiny">{view === 'rated' ? 'Lichess 퍼즐 DB에서 고른 4,300여 문제' : view === 'rush' ? '3분 · 3번 틀리면 끝' : '리뷰에서 나온 내 실수 장면'}</span>
        </div>
        <div className="seg">
          <button className={view === 'rated' ? 'on' : ''} onClick={() => setView('rated')}>
            레이팅
          </button>
          <button className={view === 'rush' ? 'on' : ''} onClick={() => setView('rush')}>
            러시
          </button>
          <button className={view === 'mine' ? 'on' : ''} onClick={() => setView('mine')}>
            내 실수
          </button>
        </div>
      </header>
      {view === 'rated' ? <TacticsPuzzles /> : view === 'rush' ? <PuzzleRush /> : <MistakePuzzles />}
    </div>
  );
}
