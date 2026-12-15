import type { Color } from 'chess.js';
import type { GameRecord } from '../../store/db';
import { CLS_INFO, CLS_ORDER, type GameReview } from '../../review/types';
import { sideName } from '../../chess/util';
import { ClsIcon } from '../../ui/widgets';
import { IconPlayFill } from '../../ui/icons';
import Avatar, { COACH_AVATAR } from '../../ui/Avatar';
import { estimateRating } from '../../review/winprob';

export function gradeClass(v: number) {
  return v >= 90 ? 'g5' : v >= 80 ? 'g4' : v >= 70 ? 'g3' : v >= 55 ? 'g2' : 'g1';
}

function Grade({ v }: { v: number | null }) {
  return v === null ? <span className="dim">–</span> : <span className={'grade ' + gradeClass(v)}>{v.toFixed(0)}</span>;
}

const moveRef = (review: GameReview, ply: number) => {
  const m = review.moves[ply - 1];
  return m ? `${Math.ceil(ply / 2)}${ply % 2 ? '.' : '…'} ${m.san}` : String(ply);
};

const PHASES: [string, 'opening' | 'middlegame' | 'endgame'][] = [
  ['오프닝', 'opening'],
  ['미들게임', 'middlegame'],
  ['엔드게임', 'endgame'],
];

export default function Summary(p: {
  rec: GameRecord;
  review: GameReview;
  onStart: () => void;
  onJump: (ply: number) => void;
  onChangeUser: (c: Color) => void;
  onReanalyze: (depth: number) => void;
  onPlay: () => void;
  onPuzzles: () => void;
  graph: React.ReactNode;
}) {
  const { rec, review } = p;
  const u = review.userColor;
  const player = (c: Color) => {
    const s = c === 'w' ? review.white : review.black;
    // 저장된 값 대신 현재 보정표로 다시 계산(예전 리뷰도 재분석 없이 새 기준을 따름)
    const n = review.moves.filter((m) => m.color === c).length;
    // 너무 짧은 게임은 정확도만으로 레이팅을 말하기 어려움
    const rating = n >= 8 ? estimateRating(s.accuracy, n) : null;
    return (
      <div className="sum-p">
        <span className="nm">
          {u === c && <span className="me-tag">나</span>} {c === 'w' ? rec.white : rec.black}
        </span>
        <span className={'sum-acc num ' + c}>{s.accuracy.toFixed(1)}</span>
        <span className="tiny muted">
          {rating !== null ? (
            <>
              게임 레이팅 <b className="num">{rating}</b>
            </>
          ) : (
            '수가 적어 레이팅 추정 없음'
          )}
        </span>
      </div>
    );
  };
  return (
    <>
      <div className="rv-panel m-first">
        <div className="rv-sec coach-say">
          <Avatar spec={COACH_AVATAR} size={40} />
          <div className="bubble">
            <p>{review.summary}</p>
            {review.opening && <p className="tiny muted">{review.opening}</p>}
          </div>
        </div>
        <div className="rv-sec">
          <div className="sum-players">
            {player('w')}
            <span className="sum-mid">정확도</span>
            {player('b')}
          </div>
        </div>
        <button className="btn primary next-btn desk-only" onClick={p.onStart}>
          <IconPlayFill size={16} /> 리뷰 시작
        </button>
      </div>

      <div className="rv-panel">
        {p.graph}
        <div className="rv-sec">
          <table className="tbl">
            <tbody>
              {CLS_ORDER.map((c) => (
                <tr key={c}>
                  <td className={'n' + (review.white.counts[c] ? '' : ' zero')}>{review.white.counts[c]}</td>
                  <td>
                    <span className="cls-cell" style={{ justifyContent: 'center', color: review.white.counts[c] + review.black.counts[c] ? CLS_INFO[c].color : 'var(--dim)' }}>
                      <ClsIcon cls={c} size={20} />
                      <span style={{ minWidth: 56 }}>{CLS_INFO[c].ko}</span>
                    </span>
                  </td>
                  <td className={'n' + (review.black.counts[c] ? '' : ' zero')}>{review.black.counts[c]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="rv-sec">
          <table className="tbl">
            <tbody>
              {PHASES.map(([l, k]) => (
                <tr key={k}>
                  <td className="mid" style={{ width: 70 }}>
                    <Grade v={review.white.phase[k]} />
                  </td>
                  <td className="mid muted">{l}</td>
                  <td className="mid" style={{ width: 70 }}>
                    <Grade v={review.black.phase[k]} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rv-panel">
        <div className="rv-sec">
          <b className="small">배울 점 · {sideName(u)}</b>
          {review.lessons.map((l, i) => (
            <div className="lesson" key={i}>
              <div className="lesson-title">
                <span className="lesson-no">{i + 1}</span>
                {l.title}
              </div>
              <p>{l.body}</p>
              <div className="line-chips">
                {l.plies.slice(0, 6).map((pl) => (
                  <button key={pl} className="lc" onClick={() => p.onJump(pl)}>
                    {moveRef(review, pl)}
                  </button>
                ))}
                {l.action === 'puzzles' && (
                  <button className="lc play" onClick={p.onPuzzles}>
                    내 실수 퍼즐
                  </button>
                )}
                {l.action === 'bot' && (
                  <button className="lc play" onClick={p.onPlay}>
                    봇과 대국
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        {review.keyMoments.length > 0 && (
          <div className="rv-sec" style={{ padding: '8px 6px' }}>
            {review.keyMoments.map((k) => {
              const m = review.moves[k - 1];
              return (
                <button key={k} className="key" onClick={() => p.onJump(k)}>
                  <ClsIcon cls={m.cls} size={22} />
                  <span className="num" style={{ fontWeight: 700 }}>
                    {moveRef(review, k)}
                  </span>
                  <span className="muted small">
                    {CLS_INFO[m.cls].ko} · {sideName(m.color)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <div className="rv-sec row between wrap">
          <span className="row small muted">
            내 색
            <span className="seg">
              <button className={u === 'w' ? 'on' : ''} onClick={() => p.onChangeUser('w')}>
                백
              </button>
              <button className={u === 'b' ? 'on' : ''} onClick={() => p.onChangeUser('b')}>
                흑
              </button>
            </span>
          </span>
          <span className="row tiny muted">
            깊이 <span className="num">{review.depth}</span>
            {review.depth < 18 && (
              <button className="btn ghost sm" onClick={() => p.onReanalyze(review.depth < 14 ? 14 : 18)}>
                더 깊게
              </button>
            )}
          </span>
        </div>
      </div>
    </>
  );
}
