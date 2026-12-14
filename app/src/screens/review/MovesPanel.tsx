import { useEffect, useRef, type ReactNode } from 'react';
import { BAD_CLS, CLS_INFO, type GameReview, type MoveReview } from '../../review/types';
import { moveLabel, sideName } from '../../chess/util';
import { ClsIcon } from '../../ui/widgets';
import Avatar, { COACH_AVATAR } from '../../ui/Avatar';
import { IconArrow, IconClose, IconLine, IconNext, IconPause, IconPlay, IconPlayFill, IconPrev, IconRetry } from '../../ui/icons';
import type { LineSrc, Mode } from './ReviewGame';

const pct = (w: number) => `${Math.round(w * 100)}%`;

/** 가로로 넘기는 수 띠(모바일) — 현재 수가 가운데로 오도록 스크롤 */
export function MoveStrip({ review, ply, go }: { review: GameReview; ply: number; go: (p: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    const el = box?.querySelector('.ms-mv.cur') as HTMLElement | null;
    if (box && el) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
    else if (box && ply === 0) box.scrollTo({ left: 0 });
  }, [ply]);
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

export default function MovesPanel(p: {
  review: GameReview;
  ply: number;
  mode: Mode;
  line: { src: LineSrc; sans: string[] } | null;
  hasReply: boolean;
  setMode: (m: Mode) => void;
  setLine: (idx: number, src?: LineSrc, auto?: boolean) => void;
  go: (ply: number) => void;
  nextBad?: number;
  nextKey?: number;
  onPlayFrom: (m: MoveReview) => void;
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
      <div className="coach-card m-first" style={{ ['--cls' as string]: m ? CLS_INFO[m.cls].color : 'var(--line)' }}>
        <div className="cc-row">
          <Avatar spec={COACH_AVATAR} size={42} />
          <div className="cc-bubble">
            {!m && (
              <>
                <b className="cc-head">시작 포지션</b>
                <p>{review.summary}</p>
                <p className="muted small">다음을 누르면 평범한 수는 빠르게 지나가고, 짚어볼 수(실수·묘수 등)에서 멈춰요.</p>
              </>
            )}
            {m && mode.kind !== 'retry' && <MoveExplain m={m} />}
            {m && mode.kind === 'retry' && (
              <>
                <b className="cc-head">다시 두기 · {sideName(m.color)} 차례</b>
                {!mode.result && !mode.checking && <p>실수하기 전 장면이에요. 더 좋은 수를 보드에 직접 두세요.</p>}
                {mode.checking && <p className="muted">엔진이 확인하는 중…</p>}
                {mode.result && <p className={mode.result.ok ? 'ok-text' : 'bad-text'}>{mode.result.text}</p>}
              </>
            )}
          </div>
        </div>

        {m && mode.kind !== 'retry' && m.bestSan && m.bestUci !== m.uci && m.cls !== 'book' && (
          <div className="cc-compare">
            <div className="cmp played">
              <span className="cmp-k">둔 수</span>
              <b className="num">{m.san}</b>
              <span className="cmp-v">승률 {pct(m.winAfter)}</span>
            </div>
            <IconArrow size={18} className="cmp-arrow" />
            <div className="cmp best">
              <span className="cmp-k">최선</span>
              <b className="num">{m.bestSan}</b>
              <span className="cmp-v">승률 {pct(m.winBefore)}</span>
            </div>
          </div>
        )}
        {m && mode.kind === 'normal' && BAD_CLS.includes(m.cls) && p.hasReply && (
          <p className="muted tiny legend">
            <i className="legend-arrow red" /> 빨간 화살표는 상대가 다음에 둘 수예요
          </p>
        )}

        {mode.kind === 'line' && p.line ? (
          <div className={'cc-line ' + p.line.src}>
            <div className="row between">
              <b className="small">{p.line.src === 'reply' ? `${m ? m.san + ' 뒤 ' : ''}이대로 두면` : '엔진 최선 진행'}</b>
              <button className="btn ghost sm" onClick={() => p.setMode({ kind: 'normal' })}>
                <IconClose size={16} /> 닫기
              </button>
            </div>
            <div className="line-moves">
              {p.line.sans.map((s, i) => (
                <button key={i} className={'mv' + (mode.idx === i + 1 ? ' cur' : '') + (i + 1 > mode.idx ? ' ahead' : '')} onClick={() => p.setLine(i + 1)}>
                  {s}
                </button>
              ))}
            </div>
            <div className="row">
              <button className="btn sm" aria-label="진행 이전" onClick={() => p.setLine(mode.idx - 1)}>
                <IconPrev size={18} />
              </button>
              <button
                className={'btn sm' + (mode.auto ? ' accent' : '')}
                aria-label={mode.auto ? '멈춤' : '자동 재생'}
                onClick={() => p.setLine(mode.idx >= p.line!.sans.length ? 0 : mode.idx, p.line!.src, !mode.auto)}
              >
                {mode.auto ? <IconPause size={18} /> : <IconPlayFill size={18} />}
              </button>
              <button className="btn sm" aria-label="진행 다음" onClick={() => p.setLine(mode.idx + 1)}>
                <IconNext size={18} />
              </button>
            </div>
          </div>
        ) : (
          m && (
            <div className="cc-actions">
              {mode.kind === 'retry' ? (
                <>
                  {mode.result && !mode.result.ok && (
                    <button className="btn sm" onClick={() => p.setMode({ kind: 'retry' })}>
                      <IconRetry size={16} /> 다시 시도
                    </button>
                  )}
                  <button className="btn sm" onClick={() => p.setLine(0, 'best', true)}>
                    정답 보기
                  </button>
                  <button className="btn sm" onClick={() => p.setMode({ kind: 'normal' })}>
                    나가기
                  </button>
                </>
              ) : (
                <>
                  {BAD_CLS.includes(m.cls) && p.hasReply && (
                    <button className="btn sm danger-soft" onClick={() => p.setLine(0, 'reply', true)}>
                      <IconPlayFill size={16} /> 어떻게 되는지 보기
                    </button>
                  )}
                  {m.bestLine.length > 0 && m.bestUci !== m.uci && (
                    <button className="btn sm" onClick={() => p.setLine(0, 'best', true)}>
                      <IconLine size={16} /> 최선 진행 보기
                    </button>
                  )}
                  {BAD_CLS.includes(m.cls) && m.bestUci && (
                    <button className="btn sm" onClick={() => p.setMode({ kind: 'retry' })}>
                      <IconRetry size={16} /> 다시 두기
                    </button>
                  )}
                  <button className="btn sm" onClick={() => p.onPlayFrom(m)}>
                    <IconPlay size={16} /> 이 장면부터 두기
                  </button>
                </>
              )}
            </div>
          )
        )}
        {mode.kind !== 'retry' && (
          <button className={'btn next-btn' + (p.playing ? ' on' : '')} onClick={p.onNext}>
            {p.playing ? (
              <>
                <IconPause size={18} /> 멈춤
              </>
            ) : p.atEnd ? (
              <>
                <IconPlayFill size={18} /> 처음부터 다시
              </>
            ) : (
              <>
                다음 <IconPlayFill size={16} />
              </>
            )}
          </button>
        )}
      </div>

      {p.nextBad && (
        <div className="row wrap">
          <button className="btn sm" onClick={() => p.go(p.nextBad!)}>
            다음 내 실수로 <IconArrow size={16} />
          </button>
        </div>
      )}

      {p.graph}

      <div className="moves desk-only">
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

function MoveExplain({ m }: { m: MoveReview }) {
  const info = CLS_INFO[m.cls];
  return (
    <>
      <div className="cc-head">
        <ClsIcon cls={m.cls} size={22} />
        <b>{m.headline || m.title}</b>
      </div>
      <div className="cc-meta">
        <span className="cls-pill" style={{ background: info.color }}>
          {info.ko}
        </span>
        <span className="muted tiny num">{moveLabel(m.fenBefore, m.san)}</span>
      </div>
      {m.notes.map((t, i) => (
        <p key={i}>{t}</p>
      ))}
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
