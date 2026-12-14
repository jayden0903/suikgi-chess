import type { GameRecord } from '../../store/db';
import { IconTrash } from '../../ui/icons';

export function outcome(g: Pick<GameRecord, 'result' | 'userColor'>): 'win' | 'loss' | 'draw' | 'none' {
  if (g.result === '1/2-1/2') return 'draw';
  if (g.result === '*') return 'none';
  return (g.result === '1-0') === (g.userColor === 'w') ? 'win' : 'loss';
}

const RES_LABEL = { win: '승', loss: '패', draw: '½', none: '·' } as const;

export default function GameRow({ g, onOpen, onDelete }: { g: GameRecord; onOpen: () => void; onDelete?: () => void }) {
  const o = outcome(g);
  const moves = Math.ceil(g.plies / 2);
  return (
    <div className="grow" role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
      <span className={'res ' + o}>{RES_LABEL[o]}</span>
      <span className="grow-main">
        <span className="grow-title">
          {g.white} vs {g.black}
        </span>
        <span className="grow-meta">
          {new Date(g.createdAt).toLocaleDateString('ko-KR')} · {moves}수{g.summary?.opening ? ` · ${g.summary.opening}` : ''}
        </span>
      </span>
      {g.summary ? (
        <span className="grow-acc" title="내 정확도">
          {g.summary.accuracy.toFixed(1)}
        </span>
      ) : (
        <span className="grow-acc todo">리뷰 전</span>
      )}
      {onDelete && (
        <button
          className="icon-btn"
          aria-label="삭제"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
        >
          <IconTrash size={18} />
        </button>
      )}
    </div>
  );
}
