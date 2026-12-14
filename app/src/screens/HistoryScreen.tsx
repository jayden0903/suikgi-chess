import { useEffect, useMemo, useState } from 'react';
import { deleteGame, listGames, type GameRecord } from '../store/db';
import { useNav } from '../nav';
import GameRow from './review/GameRow';
import { TAG_INFO } from '../review/types';
import ImportPanel from '../ui/ImportPanel';
import { computeStats, PHASE_KO, type PhaseKey } from '../stats/computeStats';
import { IconImport } from '../ui/icons';
import { getTactics, type TacticsState } from '../store/tactics';
import { getLearn, type LearnState } from '../store/learn';
import { LESSONS } from '../learn/lessons';
import { STUDY_OPENINGS } from '../learn/openings';

export default function HistoryScreen() {
  const nav = useNav();
  const [games, setGames] = useState<GameRecord[] | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [tac, setTac] = useState<TacticsState | null>(null);
  const [learn, setLearn] = useState<LearnState | null>(null);
  useEffect(() => {
    void listGames().then(setGames);
    void getTactics().then(setTac);
    void getLearn().then(setLearn);
  }, []);
  const s = useMemo(() => (games ? computeStats(games) : null), [games]);
  if (!games || !s) return <div className="page muted">불러오는 중…</div>;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">기록과 성장</h1>
          <p className="page-sub">리뷰한 게임이 쌓일수록 약점과 훈련 계획이 정확해져요.</p>
        </div>
        <button className="btn" onClick={() => setShowImport((v) => !v)}>
          <IconImport size={18} /> {showImport ? '닫기' : '게임 불러오기'}
        </button>
      </div>
      {showImport && <ImportPanel />}

      <TrainingCard tac={tac} learn={learn} />

      {s.reviewed === 0 ? (
        <div className="card empty">
          <h3>아직 리뷰한 게임이 없어요</h3>
          <p className="muted">게임을 리뷰하면 정확도 추이, 자주 하는 실수, 맞춤 훈련 계획이 여기에 나타나요.</p>
          <button className="btn primary" onClick={() => nav.go('play')}>
            봇과 첫 대국하기
          </button>
        </div>
      ) : (
        <div className="stats">
          <div className="card">
            <div className="stat-label">리뷰한 게임</div>
            <div className="stat-val">{s.reviewed}</div>
            <div className="muted small">
              {s.wins}승 {s.draws}무 {s.losses}패
            </div>
          </div>
          <div className="card">
            <div className="stat-label">최근 10게임 정확도</div>
            <div className="stat-val">{s.recentAcc.toFixed(1)}</div>
            {s.trend === null ? (
              <div className="muted small">11게임부터 추세를 비교해요</div>
            ) : (
              <div className={'small ' + (s.trend >= 0 ? 'ok-text' : 'bad-text')}>
                {s.trend >= 0 ? '▲' : '▼'} 이전 10게임 대비 <span className="num">{Math.abs(s.trend).toFixed(1)}</span>
              </div>
            )}
          </div>
          <div className="card wide">
            <div className="stat-label">추정 퍼포먼스</div>
            <div className="stat-val">{s.recentRating || '–'}</div>
            <div className="muted small">최근 게임 기준 참고값</div>
          </div>

          <div className="card span2">
            <h3>정확도 추이</h3>
            <Sparkline values={s.accSeries} />
          </div>
          <div className="card wide">
            <h3>단계별 정확도</h3>
            {(Object.keys(PHASE_KO) as PhaseKey[]).map((k) => (
              <div className="bar-row" key={k}>
                <span>{PHASE_KO[k]}</span>
                <div className="bar">
                  <div style={{ width: `${s.phase[k] ?? 0}%` }} />
                </div>
                <span className="bar-num">{s.phase[k] !== null ? s.phase[k]!.toFixed(0) : '–'}</span>
              </div>
            ))}
          </div>

          <div className="card span2">
            <h3>자주 하는 실수 · 100수당</h3>
            {s.weak.length === 0 && <p className="muted small">아직 뚜렷한 약점이 없어요!</p>}
            {s.weak.map((w) => (
              <div className="bar-row" key={w.tag}>
                <span>{TAG_INFO[w.tag].ko}</span>
                <div className="bar">
                  <div className="warn" style={{ width: `${Math.min(100, (w.rate / s.weak[0].rate) * 100)}%` }} />
                </div>
                <span className="bar-num">{w.rate.toFixed(1)}</span>
              </div>
            ))}
          </div>
          <div className="card wide">
            <h3>이번 주 훈련 계획</h3>
            <ol className="plan">
              {s.plan.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ol>
            <div className="row wrap">
              <button className="btn sm primary" onClick={() => nav.go('puzzles')}>
                내 실수 퍼즐
              </button>
              <button className="btn sm" onClick={() => nav.go('play')}>
                봇과 대국
              </button>
            </div>
          </div>

          {s.openings.length > 0 && (
            <div className="card span3">
              <h3>오프닝별 성적</h3>
              <table className="tbl">
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left' }}>오프닝</th>
                    <th>게임</th>
                    <th>득점</th>
                    <th>정확도</th>
                  </tr>
                </thead>
                <tbody>
                  {s.openings.map((o) => (
                    <tr key={o.name}>
                      <td>{o.name}</td>
                      <td className="mid num">{o.n}</td>
                      <td className="mid num">{o.score.toFixed(0)}%</td>
                      <td className="mid num">{o.acc.toFixed(0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <h2 className="section-title">모든 게임 · {games.length}</h2>
      <div className="glist">
        {games.map((g) => (
          <GameRow
            key={g.id}
            g={g}
            onOpen={() => nav.go('review', { gameId: g.id })}
            onDelete={async () => {
              if (!confirm('이 게임과 리뷰, 관련 퍼즐을 삭제할까요?')) return;
              await deleteGame(g.id);
              setGames(await listGames());
            }}
          />
        ))}
      </div>
    </div>
  );
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <p className="muted small">게임을 2개 이상 리뷰하면 그래프가 나타나요.</p>;
  const W = 600;
  const H = 140;
  const min = Math.max(0, Math.min(...values) - 5);
  const max = Math.min(100, Math.max(...values) + 5);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - ((v - min) / (max - min || 1)) * (H - 20) - 10]);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="정확도 추이 그래프">
      <path d={d + ` L${W},${H} L0,${H} Z`} fill="var(--accent-soft)" />
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/** 퍼즐·러시·강의·오프닝 진행 현황 */
function TrainingCard({ tac, learn }: { tac: TacticsState | null; learn: LearnState | null }) {
  const nav = useNav();
  const rushBest = Number(localStorage.getItem('suikgi:rush-best') ?? 0) || 0;
  const lessonsDone = learn ? LESSONS.filter((l) => learn.lessons[l.id]?.done).length : 0;
  const mastery = learn ? STUDY_OPENINGS.map((o) => learn.openings[o.id]?.mastery ?? 0) : [];
  const avgMastery = mastery.length ? Math.round(mastery.reduce((a, b) => a + b, 0) / mastery.length) : 0;
  return (
    <div className="card train-card">
      <h3>학습 현황</h3>
      <div className="train-grid">
        <button className="train-item" onClick={() => nav.go('puzzles')}>
          <span className="stat-label">퍼즐 레이팅</span>
          <b className="num">{tac?.games ? tac.rating : '–'}</b>
          <span className="tiny muted">{tac?.games ? `${tac.solved}/${tac.games} 정답` : '아직 안 풀었어요'}</span>
        </button>
        <button className="train-item" onClick={() => nav.go('puzzles')}>
          <span className="stat-label">퍼즐 러시 최고</span>
          <b className="num">{rushBest || '–'}</b>
          <span className="tiny muted">3분 기록</span>
        </button>
        <button className="train-item" onClick={() => nav.go('learn')}>
          <span className="stat-label">강의</span>
          <b className="num">
            {lessonsDone}/{LESSONS.length}
          </b>
          <span className="tiny muted">완료</span>
        </button>
        <button className="train-item" onClick={() => nav.go('learn')}>
          <span className="stat-label">오프닝 숙련도</span>
          <b className="num">{avgMastery}%</b>
          <span className="tiny muted">{STUDY_OPENINGS.length}개 평균</span>
        </button>
      </div>
    </div>
  );
}
