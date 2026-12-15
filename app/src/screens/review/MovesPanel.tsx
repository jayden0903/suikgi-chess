import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import { BAD_CLS, CLS_INFO, type Fact, type GameReview, type MoveReview } from '../../review/types';
import { formatScore } from '../../review/winprob';
import { moveLabel, sideName } from '../../chess/util';
import { ClsIcon } from '../../ui/widgets';
import { IconAnalysis, IconArrow, IconPause, IconPlay, IconPlayFill, IconRetry } from '../../ui/icons';
import type { LineSrc, Mode } from './ReviewGame';

/** 가로 수 띠(모바일) — 현재 수가 가운데로 */
export function MoveStrip({ review, ply, go }: { review: GameReview; ply: number; go: (p: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    const el = box?.querySelector('.ms-mv.cur') as HTMLElement | null;
    if (box && el) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
    else if (box && ply === 0) box.scrollTo({ left: 0 });
  }, [ply, review.moves.length]);
  return (
    <div className="move-strip mob-only" ref={ref}>
      {review.moves.map((m) => (
        <button key={m.ply} className={'ms-mv' + (m.ply === ply ? ' cur' : '')} onClick={() => go(m.ply)}>
          {m.color === 'w' && <span className="ms-no">{Math.ceil(m.ply / 2)}.</span>}
          {!['good', 'excellent', 'best'].includes(m.cls) && <ClsIcon cls={m.cls} size={15} />}
          {m.san}
        </button>
      ))}
    </div>
  );
}

type SetLine = (idx: number, src: LineSrc, auto?: boolean) => void;

/** 수 번호가 붙은 수순 칩: 누르면 그 수까지 보드에 표시, ▶는 보드에서 자동 재생 */
function LineChips(p: { fen: string; sans: string[]; src: LineSrc; mode: Mode; setLine: SetLine }) {
  const parts = p.fen.split(' ');
  let no = parseInt(parts[5] ?? '1', 10);
  let white = parts[1] === 'w';
  const here = p.mode.kind === 'line' && p.mode.src === p.src ? p.mode : null;
  return (
    <div className="line-chips">
      {p.sans.map((s, i) => {
        const label = white ? `${no}.` : i === 0 ? `${no}…` : null;
        const el = (
          <Fragment key={i}>
            {label && <span className="lc no num">{label}</span>}
            <button className={'lc' + (here?.idx === i + 1 ? ' cur' : '')} onClick={() => p.setLine(i + 1, p.src)}>
              {s}
            </button>
          </Fragment>
        );
        if (!white) no++;
        white = !white;
        return el;
      })}
      <button className="lc play" aria-label="보드에서 재생" onClick={() => p.setLine(here?.auto ? here.idx : 0, p.src, !here?.auto)}>
        {here?.auto ? <IconPause size={13} /> : <IconPlayFill size={13} />}
        {here?.auto ? '멈춤' : '보드에서 보기'}
      </button>
    </div>
  );
}

function FactRow({ f, m, mode, setLine }: { f: Fact; m: MoveReview; mode: Mode; setLine: SetLine }) {
  const sans = f.line ? (f.line.src === 'best' ? m.bestLine : m.replyLine).slice(0, f.line.len) : [];
  return (
    <div className={'fact ' + f.tone}>
      <span className="fact-k">{f.k}</span>
      <div className="fact-v">
        <span>{f.text}</span>
        {f.line && sans.length > 0 && <LineChips fen={f.line.src === 'best' ? m.fenBefore : m.fenAfter} sans={sans} src={f.line.src} mode={mode} setLine={setLine} />}
      </div>
    </div>
  );
}

export default function MovesPanel(p: {
  review: GameReview;
  ply: number;
  mode: Mode;
  setMode: (m: Mode) => void;
  setLine: SetLine;
  go: (ply: number) => void;
  nextBad?: number;
  onPlayFrom: (m: MoveReview) => void;
  onAnalyze: () => void;
  onNext: () => void;
  playing: boolean;
  atEnd: boolean;
  graph: ReactNode;
}) {
  const { review, ply, mode } = p;
  const m = ply > 0 ? review.moves[ply - 1] : null;
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = listRef.current;
    const el = box?.querySelector('.mv.cur') as HTMLElement | null;
    if (box && el) {
      const top = el.offsetTop - box.offsetTop;
      if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - 40) box.scrollTop = top - box.clientHeight / 2;
    }
  }, [ply]);

  const pairs: [MoveReview, MoveReview | undefined][] = [];
  for (let i = 0; i < review.moves.length; i += 2) pairs.push([review.moves[i], review.moves[i + 1]]);

  return (
    <>
      <div className="rv-panel m-first">
        <div className="rv-sec">
          {!m ? (
            <div className="stack" style={{ gap: 6 }}>
              <b>시작 포지션</b>
              <p className="muted small">다음을 누르면 평범한 수는 빠르게 넘기고 짚어볼 수에서 멈춥니다.</p>
            </div>
          ) : mode.kind === 'retry' ? (
            <div className="stack" style={{ gap: 8 }}>
              <div className="mv-head">
                <IconRetry size={24} />
                <div className="t">
                  <b>다시 두기</b>
                  <span className="muted tiny">{sideName(m.color)} 차례 · 실수 전 장면</span>
                </div>
              </div>
              {!mode.result && !mode.checking && <p className="small">더 좋은 수를 보드에 직접 두세요.</p>}
              {mode.checking && <p className="muted small">확인 중…</p>}
              {mode.result && <p className={'small ' + (mode.result.ok ? 'ok-text' : 'bad-text')}>{mode.result.text}</p>}
              <div className="rv-actions">
                {mode.result && !mode.result.ok && (
                  <button className="btn sm" onClick={() => p.setMode({ kind: 'retry' })}>
                    다시 시도
                  </button>
                )}
                <button className="btn sm" onClick={() => p.setLine(0, 'best', true)}>
                  정답 보기
                </button>
                <button className="btn sm" onClick={() => p.setMode({ kind: 'normal' })}>
                  나가기
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="mv-head">
                <ClsIcon cls={m.cls} size={32} />
                <div className="t">
                  <b>{moveLabel(m.fenBefore, m.san)}</b>
                  <span className="cls-name" style={{ color: CLS_INFO[m.cls].color }}>
                    {CLS_INFO[m.cls].ko}
                  </span>
                </div>
                <span className="ev">{formatScore(m.evalAfter)}</span>
              </div>
              {m.facts.length > 0 ? (
                <div className="facts" style={{ marginTop: 8 }}>
                  {m.facts.map((f, i) => (
                    <FactRow key={i} f={f} m={m} mode={mode} setLine={p.setLine} />
                  ))}
                </div>
              ) : (
                <p className="muted small" style={{ marginTop: 6 }}>
                  엔진 1순위 수
                </p>
              )}
            </>
          )}
        </div>
        {m && mode.kind !== 'retry' && (
          <div className="rv-sec rv-actions">
            {BAD_CLS.includes(m.cls) && m.bestUci && (
              <button className="btn sm" onClick={() => p.setMode({ kind: 'retry' })}>
                <IconRetry size={15} /> 다시 두기
              </button>
            )}
            <button className="btn sm" onClick={() => p.onPlayFrom(m)}>
              <IconPlay size={15} /> 여기서 봇과 두기
            </button>
            <button className="btn sm" onClick={p.onAnalyze}>
              <IconAnalysis size={15} /> 분석 보드
            </button>
            {p.nextBad && (
              <button className="btn sm" onClick={() => p.go(p.nextBad!)}>
                다음 내 실수 <IconArrow size={15} />
              </button>
            )}
          </div>
        )}
        {mode.kind !== 'retry' && (
          <button className="btn primary next-btn mv-next" onClick={p.onNext}>
            {p.playing ? (
              <>
                <IconPause size={18} /> 멈춤
              </>
            ) : p.atEnd ? (
              <>처음부터 다시</>
            ) : (
              <>
                다음 <IconPlayFill size={16} />
              </>
            )}
          </button>
        )}
      </div>

      <div className="rv-panel">
        {p.graph}
        <div className="rv-sec tight desk-only">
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
      </div>
    </>
  );
}

function MoveCell({ m, cur, onClick }: { m: MoveReview; cur: boolean; onClick: () => void }) {
  const quiet = m.cls === 'good' || m.cls === 'excellent' || m.cls === 'best';
  return (
    <button className={'mv' + (cur ? ' cur' : '')} onClick={onClick}>
      {quiet ? <span className="icon-gap" /> : <ClsIcon cls={m.cls} size={16} />}
      {m.san}
    </button>
  );
}
