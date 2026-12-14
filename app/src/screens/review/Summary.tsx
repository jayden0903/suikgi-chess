import type { Color } from 'chess.js';
import type { GameRecord } from '../../store/db';
import { CLS_INFO, CLS_ORDER, type GameReview } from '../../review/types';
import { sideName } from '../../chess/util';
import { ClsIcon } from '../../ui/widgets';
import Avatar, { COACH_AVATAR } from '../../ui/Avatar';

export function gradeClass(v: number) {
  return v >= 90 ? 'g5' : v >= 80 ? 'g4' : v >= 70 ? 'g3' : v >= 55 ? 'g2' : 'g1';
}

function Grade({ v }: { v: number | null }) {
  return v === null ? <span className="muted">–</span> : <span className={'grade ' + gradeClass(v)}>{v.toFixed(0)}</span>;
}

const moveRef = (review: GameReview, ply: number) => {
  const m = review.moves[ply - 1];
  return m ? `${Math.ceil(ply / 2)}${ply % 2 ? '.' : '...'} ${m.san}` : String(ply);
};

export default function Summary(p: {
  rec: GameRecord;
  review: GameReview;
  onJump: (ply: number) => void;
  onChangeUser: (c: Color) => void;
  onReanalyze: (depth: number) => void;
  onPlay: () => void;
  onPuzzles: () => void;
}) {
  const { rec, review } = p;
  const u = review.userColor;
  const sides: [Color, string][] = [
    ['w', rec.white],
    ['b', rec.black],
  ];
  const phaseRows: [string, 'opening' | 'middlegame' | 'endgame'][] = [
    ['오프닝', 'opening'],
    ['미들게임', 'middlegame'],
    ['엔드게임', 'endgame'],
  ];
  return (
    <div className="stack">
      <div className="card coach">
        <Avatar spec={COACH_AVATAR} size={44} />
        <div>
          <div className="coach-name">코치</div>
          <p>{review.summary}</p>
          {review.opening && <p className="muted small" style={{ marginTop: 4 }}>오프닝: {review.opening}</p>}
        </div>
      </div>

      <div className="acc">
        {sides.map(([c, name]) => {
          const s = c === 'w' ? review.white : review.black;
          return (
            <div key={c} className={'acc-box' + (u === c ? ' me' : '')}>
              <div className="acc-name">
                <span className={'side-dot ' + c} />
                {u === c && <span className="me-tag">나</span>}
                <span>{name}</span>
              </div>
              <div className="acc-val">{s.accuracy.toFixed(1)}</div>
              <div className="muted tiny">
                정확도 · 추정 <span className="num">{s.rating}</span>
              </div>
            </div>
          );
        })}
      </div>

      <h3 className="section-title">이번 게임에서 배울 점</h3>
      {review.lessons.map((l, i) => (
        <div className="lesson" key={i}>
          <div className="lesson-title">
            <span className="lesson-no">{i + 1}</span>
            {l.title}
          </div>
          <p>{l.body}</p>
          <div className="chips">
            {l.plies.slice(0, 6).map((pl) => (
              <button key={pl} className="chip" onClick={() => p.onJump(pl)}>
                {moveRef(review, pl)}
              </button>
            ))}
            {l.action === 'puzzles' && (
              <button className="chip accent" onClick={p.onPuzzles}>
                내 실수 퍼즐 풀기
              </button>
            )}
            {l.action === 'bot' && (
              <button className="chip accent" onClick={p.onPlay}>
                봇과 대국
              </button>
            )}
          </div>
        </div>
      ))}

      {review.keyMoments.length > 0 && (
        <>
          <h3 className="section-title">핵심 순간</h3>
          {review.keyMoments.map((k) => {
            const m = review.moves[k - 1];
            return (
              <button key={k} className="key" onClick={() => p.onJump(k)}>
                <ClsIcon cls={m.cls} size={24} />
                <span>
                  {m.title} <span className="muted small">· {sideName(m.color)}</span>
                </span>
              </button>
            );
          })}
        </>
      )}

      <div className="card">
        <table className="tbl">
          <thead>
            <tr>
              <th>백</th>
              <th />
              <th>흑</th>
            </tr>
          </thead>
          <tbody>
            {CLS_ORDER.map((c) => (
              <tr key={c}>
                <td className={'n' + (review.white.counts[c] ? '' : ' zero')}>{review.white.counts[c]}</td>
                <td>
                  <span className="cls-cell">
                    <ClsIcon cls={c} size={20} />
                    {CLS_INFO[c].ko}
                  </span>
                </td>
                <td className={'n' + (review.black.counts[c] ? '' : ' zero')}>{review.black.counts[c]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <table className="tbl">
          <thead>
            <tr>
              <th>백</th>
              <th>단계별 정확도</th>
              <th>흑</th>
            </tr>
          </thead>
          <tbody>
            {phaseRows.map(([l, k]) => (
              <tr key={k}>
                <td className="mid">
                  <Grade v={review.white.phase[k]} />
                </td>
                <td className="mid">{l}</td>
                <td className="mid">
                  <Grade v={review.black.phase[k]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card flat stack">
        <div className="row between wrap">
          <span className="row small">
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
          <span className="row small muted">
            분석 깊이 <span className="num">{review.depth}</span>
            {review.depth < 18 && (
              <button className="btn ghost sm" onClick={() => p.onReanalyze(review.depth < 14 ? 14 : 18)}>
                더 깊게 재분석
              </button>
            )}
          </span>
        </div>
        <p className="muted tiny">정확도와 추정 레이팅은 공개된 승률 공식으로 계산한 참고값이에요.</p>
      </div>
    </div>
  );
}
