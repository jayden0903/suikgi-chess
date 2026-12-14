import { useEffect, useRef } from 'react';
import { BAD_CLS, CLS_INFO, type GameReview, type MoveReview } from '../../review/types';
import { formatScore } from '../../review/winprob';
import { formatLine, sideName } from '../../chess/util';
import { ClsIcon } from '../../ui/widgets';
import Avatar, { COACH_AVATAR } from '../../ui/Avatar';
import { IconArrow, IconClose, IconLine, IconNext, IconPrev, IconRetry } from '../../ui/icons';
import type { Mode } from './ReviewGame';

export default function MovesPanel(p: {
  review: GameReview;
  ply: number;
  mode: Mode;
  lineSans: string[] | null;
  setMode: (m: Mode) => void;
  setLine: (idx: number) => void;
  go: (ply: number) => void;
  nextBad?: number;
  nextKey?: number;
}) {
  const { review, ply, mode } = p;
  const m = ply > 0 ? review.moves[ply - 1] : null;
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = listRef.current?.querySelector('.mv.cur') as HTMLElement | null;
    if (el && listRef.current) {
      const box = listRef.current;
      const top = el.offsetTop - box.offsetTop;
      if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - 40) box.scrollTop = top - box.clientHeight / 2;
    }
  }, [ply]);

  const pairs: [MoveReview, MoveReview | undefined][] = [];
  for (let i = 0; i < review.moves.length; i += 2) pairs.push([review.moves[i], review.moves[i + 1]]);
  const bad = m && BAD_CLS.includes(m.cls);

  return (
    <>
      <div className="explain m-first" style={{ ['--cls' as string]: m ? CLS_INFO[m.cls].color : undefined }}>
        {!m && (
          <>
            <div className="explain-head">
              <Avatar spec={COACH_AVATAR} size={34} />
              <b>시작 포지션</b>
            </div>
            <p>{review.summary}</p>
            <p className="muted small">다음(▶) 버튼이나 → 키로 한 수씩 넘기며 설명을 보세요.</p>
          </>
        )}
        {m && mode.kind !== 'retry' && (
          <>
            <div className="explain-head">
              <ClsIcon cls={m.cls} size={30} />
              <div>
                <b>{m.title}</b>
                <div className="muted tiny">
                  {sideName(m.color)} · 평가 <span className="num">{formatScore(m.evalBefore)} → {formatScore(m.evalAfter)}</span> · 정확도{' '}
                  <span className="num">{m.accuracy.toFixed(0)}</span>
                </div>
              </div>
            </div>
            {m.notes.map((t, i) => (
              <p key={i}>{t}</p>
            ))}
            {m.bestSan && !['best', 'book'].includes(m.cls) && (
              <div className="best">
                <span className="best-tag">최선</span>
                <b className="num">{m.bestSan}</b> <span className="muted small num">({formatScore(m.bestScore)})</span>
                {m.bestLine.length > 1 && <div className="line">{formatLine(m.fenBefore, m.bestLine.slice(0, 6))}</div>}
              </div>
            )}
            {mode.kind === 'line' && p.lineSans ? (
              <div className="stack" style={{ gap: 8 }}>
                <div className="row between">
                  <b className="small">엔진 최선 라인</b>
                  <button className="btn ghost sm" onClick={() => p.setMode({ kind: 'normal' })}>
                    <IconClose size={16} /> 닫기
                  </button>
                </div>
                <div className="line-moves">
                  {p.lineSans.map((s, i) => (
                    <button key={i} className={'mv' + (mode.idx === i + 1 ? ' cur' : '')} onClick={() => p.setLine(i + 1)}>
                      {s}
                    </button>
                  ))}
                </div>
                <div className="row">
                  <button className="btn sm" aria-label="라인 이전" onClick={() => p.setLine(mode.idx - 1)}>
                    <IconPrev size={18} />
                  </button>
                  <button className="btn sm" aria-label="라인 다음" onClick={() => p.setLine(mode.idx + 1)}>
                    <IconNext size={18} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="row wrap">
                {m.bestLine.length > 0 && (
                  <button className="btn sm" onClick={() => p.setLine(1)}>
                    <IconLine size={16} /> 최선 라인 보기
                  </button>
                )}
                {bad && m.bestUci && (
                  <button className="btn sm primary" onClick={() => p.setMode({ kind: 'retry' })}>
                    <IconRetry size={16} /> 다시 두기
                  </button>
                )}
              </div>
            )}
          </>
        )}
        {m && mode.kind === 'retry' && (
          <>
            <div className="explain-head">
              <Avatar spec={COACH_AVATAR} size={34} />
              <b>다시 두기 · {sideName(m.color)} 차례</b>
            </div>
            {!mode.result && !mode.checking && <p>실수하기 전 장면이에요. 더 좋은 수를 찾아 보드에 직접 두세요.</p>}
            {mode.checking && <p className="muted">엔진이 확인하는 중…</p>}
            {mode.result && <p className={mode.result.ok ? 'ok-text' : 'bad-text'}>{mode.result.text}</p>}
            <div className="row wrap">
              {mode.result && !mode.result.ok && (
                <button className="btn sm" onClick={() => p.setMode({ kind: 'retry' })}>
                  다시 시도
                </button>
              )}
              <button className="btn sm" onClick={() => p.setLine(1)}>
                정답 보기
              </button>
              <button className="btn sm" onClick={() => p.setMode({ kind: 'normal' })}>
                나가기
              </button>
            </div>
          </>
        )}
      </div>

      {(p.nextBad || p.nextKey) && (
        <div className="row wrap">
          {p.nextBad && (
            <button className="btn sm" onClick={() => p.go(p.nextBad!)}>
              다음 내 실수 <IconArrow size={16} />
            </button>
          )}
          {p.nextKey && (
            <button className="btn sm" onClick={() => p.go(p.nextKey!)}>
              다음 핵심 순간 <IconArrow size={16} />
            </button>
          )}
        </div>
      )}

      <div className="moves">
        <div className="move-list" ref={listRef}>
          {pairs.map(([w, b], i) => (
            <div className="move-row" key={i}>
              <span className="move-no">{i + 1}.</span>
              <MoveCell m={w} cur={ply === w.ply} onClick={() => p.go(w.ply)} />
              {b ? <MoveCell m={b} cur={ply === b.ply} onClick={() => p.go(b.ply)} /> : <span />}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function MoveCell({ m, cur, onClick }: { m: MoveReview; cur: boolean; onClick: () => void }) {
  const quiet = m.cls === 'good' || m.cls === 'excellent' || m.cls === 'best';
  return (
    <button className={'mv' + (cur ? ' cur' : '')} onClick={onClick}>
      {quiet && !cur ? <span className="icon-gap" /> : <ClsIcon cls={m.cls} size={16} />}
      {m.san}
    </button>
  );
}
