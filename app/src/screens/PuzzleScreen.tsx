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
          <h1>퍼즐</h1>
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
