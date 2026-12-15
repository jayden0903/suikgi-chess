// 레이팅 퍼즐: 내 레이팅 근처 문제를 풀고, 결과에 따라 레이팅이 오르내림
import { useCallback, useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import Board, { type Arrow } from '../../chess/Board';
import { formatLine, pvToSan, tryMove, uciToMove } from '../../chess/util';
import { describeMove } from '../../review/purpose';
import { materialKo } from '../../review/coach';
import { play, playForSan } from '../../chess/sound';
import { useNav } from '../../nav';
import { judgeTacticMove, loadTactics, pickTactic, shownThemes, startOf, THEME_FILTERS, type Tactic } from '../../tactics/tactics';
import { getTactics, markSeen, recordTactic, type TacticsState } from '../../store/tactics';
import { IconAnalysis, IconBulb, IconPlayFill } from '../../ui/icons';

type Phase = 'loading' | 'intro' | 'play' | 'wait' | 'solved' | 'shown';

export default function TacticsPuzzles() {
  const nav = useNav();
  const [all, setAll] = useState<Tactic[] | null>(null);
  const [err, setErr] = useState('');
  const [st, setSt] = useState<TacticsState | null>(null);
  const [theme, setTheme] = useState('all');
  const [t, setT] = useState<Tactic | null>(null);
  const [fen, setFen] = useState(new Chess().fen());
  const [last, setLast] = useState<[string, string] | null>(null);
  const [color, setColor] = useState<'w' | 'b'>('w');
  const [step, setStep] = useState(1);
  const [phase, setPhase] = useState<Phase>('loading');
  const [failed, setFailed] = useState(false);
  const [hint, setHint] = useState(0);
  const [delta, setDelta] = useState<number | null>(null);
  const [wrong, setWrong] = useState<string | null>(null);
  const token = useRef(0);
  const recorded = useRef(false);

  useEffect(() => {
    loadTactics().then(setAll, (e: Error) => setErr(e.message));
    void getTactics().then(setSt);
    return () => {
      token.current++;
    };
  }, []);

  const begin = useCallback((p: Tactic) => {
    const my = ++token.current;
    recorded.current = false;
    const s = startOf(p);
    setT(p);
    setFen(p.fen);
    setLast(null);
    setColor(s.color);
    setStep(1);
    setFailed(false);
    setHint(0);
    setDelta(null);
    setWrong(null);
    setPhase('intro');
    // 상대의 첫 수를 보여주고 내 차례로
    setTimeout(() => {
      if (my !== token.current) return;
      const c = new Chess(p.fen);
      const m = tryMove(c, p.moves[0]);
      if (m) playForSan(m.san);
      setFen(s.fen);
      setLast(s.last);
      setPhase('play');
    }, 550);
  }, []);

  const next = useCallback(
    (state = st, th = theme) => {
      if (!all || !state) return;
      const p = pickTactic(all, { rating: state.rating, seen: state.seen, theme: th });
      if (p) begin(p);
    },
    [all, st, theme, begin],
  );

  useEffect(() => {
    if (all && st && !t) next(st, theme);
  }, [all, st, t, theme, next]);

  async function record(ok: boolean): Promise<TacticsState | null> {
    if (recorded.current || !t) return null;
    recorded.current = true;
    const r = await recordTactic(t.id, t.rating, ok);
    setSt(r.state);
    setDelta(r.delta);
    return r.state;
  }

  /**
   * 풀던 문제를 두고 떠날 때(건너뛰기·테마 변경): 힌트를 봤거나 수를 두거나 틀렸으면 실패로 기록(레이팅 부풀리기 방지),
   * 아니면 '본 문제'로만 표시. 바뀐 상태를 돌려줘 바로 다음 문제 고르기에 씀(방금 넘긴 문제가 다시 나오지 않게)
   */
  async function leaveCurrent(): Promise<TacticsState | null> {
    if (!t || recorded.current || !(phase === 'play' || phase === 'wait' || phase === 'intro')) return null;
    if (hint > 0 || failed || step > 1 || phase === 'wait') return record(false);
    const s = await markSeen(t.id);
    setSt(s);
    return s;
  }

  function onMove(uci: string) {
    if (!t || phase !== 'play') return;
    const my = token.current;
    const before = fen;
    const beforeLast = last;
    const c = new Chess(fen);
    const m = tryMove(c, uci);
    if (!m) return;
    const v = judgeTacticMove(t, step, fen, uci);
    setFen(c.fen());
    setLast([m.from, m.to]);
    if (v === 'wrong') {
      play('bad');
      setWrong(uci);
      setFailed(true);
      void record(false);
      setPhase('wait');
      setTimeout(() => {
        if (my !== token.current) return;
        setFen(before);
        setLast(beforeLast);
        setPhase('play');
      }, 800);
      return;
    }
    playForSan(m.san);
    setWrong(null);
    if (v === 'solved') {
      play('good');
      setPhase('solved');
      void record(!failed && hint === 0);
      return;
    }
    setPhase('wait');
    const reply = t.moves[step + 1];
    setTimeout(() => {
      if (my !== token.current) return;
      const c2 = new Chess(c.fen());
      const r = tryMove(c2, reply);
      if (r) playForSan(r.san);
      setFen(c2.fen());
      if (r) setLast([r.from, r.to]);
      setStep(step + 2);
      setPhase('play');
    }, 450);
  }

  function showSolution() {
    if (!t) return;
    void record(false);
    const my = token.current;
    setPhase('shown');
    setWrong(null);
    const rest = t.moves.slice(step);
    let f = fen;
    rest.forEach((u, i) => {
      setTimeout(() => {
        if (my !== token.current) return;
        const c = new Chess(f);
        const m = tryMove(c, u);
        if (!m) return;
        f = c.fen();
        playForSan(m.san);
        setFen(f);
        setLast([m.from, m.to]);
      }, 350 + i * 700);
    });
  }

  // 기록을 저장하는 동안 다른 버튼을 눌러 문제가 엇갈리지 않게
  const leaving = useRef(false);
  async function skipOrNext() {
    if (leaving.current) return;
    leaving.current = true;
    try {
      const s = await leaveCurrent();
      next(s ?? st, theme);
    } finally {
      leaving.current = false;
    }
  }

  if (err) return <div className="error">{err}</div>;

  const done = phase === 'solved' || phase === 'shown';
  const hintSq = hint >= 1 && t && phase === 'play' ? [t.moves[step].slice(0, 2)] : [];
  const arrows: Arrow[] = [];
  if (hint >= 2 && t && phase === 'play') arrows.push({ ...uciToMove(t.moves[step]), color: '#5fa040' });
  if (wrong) arrows.push({ ...uciToMove(wrong), color: '#d7413b' });
  const side = color === 'w' ? '백' : '흑';
  const hist = st?.history.slice(-40) ?? [];

  let statusText = '';
  if (phase === 'loading') statusText = '퍼즐을 불러오는 중…';
  else if (phase === 'intro') statusText = '상대의 수를 보세요';
  else if (phase === 'solved') statusText = failed || hint > 0 ? '풀었어요 (실패로 기록)' : '정답!';
  else if (phase === 'shown') statusText = '정답 수순';
  else if (wrong) statusText = '틀렸어요';
  else statusText = `${side} 차례 · 최선수를 찾으세요`;

  return (
    <div className="game">
      <div className="board-col">
        <div className="player slim">
          <span className={'side-dot ' + color} />
          <span className={'player-name' + (phase === 'solved' && !failed && !hint ? ' ok-text' : wrong ? ' bad-text' : '')}>{statusText}</span>
          {done && t && <span className="acc-chip">{t.rating}</span>}
        </div>
        <Board fen={fen} orientation={color} interactive={phase === 'play'} moveColor={color} lastMove={last} arrows={arrows} highlight={hintSq} onMove={onMove} />
      </div>

      <aside className="side">
        <div className="rv-panel m-first">
          <div className="rv-sec tac-head">
            <div className="tac-r">
              <span className="tiny muted">퍼즐 레이팅</span>
              <b className="num">{st?.rating ?? '–'}</b>
              {delta !== null && <span className={'tac-delta num ' + (delta >= 0 ? 'up' : 'down')}>{delta >= 0 ? `+${delta}` : delta}</span>}
            </div>
            <div className="tac-stats tiny muted">
              <span>
                연속 <b className="num">{st?.streak ?? 0}</b>
              </span>
              <span>
                최고 <b className="num">{st?.best ?? '–'}</b>
              </span>
              <span>
                정답 <b className="num">{st ? `${st.solved}/${st.games}` : '–'}</b>
              </span>
            </div>
          </div>
          <div className="rv-sec">
            {!done && (
              <p className="small">
                {wrong ? '이번 문제는 실패로 기록됐어요. 계속 찾아보거나 정답을 보세요.' : `${side}이 둘 차례예요. 문제 레이팅은 풀고 나면 보여요.`}
              </p>
            )}
            {done && t && (
              <div className="stack" style={{ gap: 8 }}>
                <p className="small">
                  문제 레이팅 <b className="num">{t.rating}</b>
                  {delta !== null && (
                    <>
                      {' · 내 레이팅 '}
                      <b className={'num ' + (delta >= 0 ? 'ok-text' : 'bad-text')}>{delta >= 0 ? `+${delta}` : delta}</b>
                    </>
                  )}
                </p>
                {(() => {
                  // 정답 수순과 첫 수가 하는 일
                  const s0 = startOf(t);
                  const sol = t.moves.slice(1);
                  const sans = pvToSan(s0.fen, sol, 12);
                  const d = describeMove(s0.fen, sol, sol.length);
                  const end = new Chess(s0.fen);
                  for (const u of sol) tryMove(end, u);
                  const gain = end.isCheckmate() ? (sol.length > 1 ? ' 체크메이트로 끝나요.' : '') : d.gain >= 1 ? ` 수순 끝에 ${materialKo(d.gain)} 이득이에요.` : '';
                  return (
                    <p className="small">
                      정답: {formatLine(s0.fen, sans)}
                      {d.text && !/더 좋은 자리/.test(d.text) ? ` — ${sans[0]}: ${d.text}.` : ''}
                      {gain}
                    </p>
                  );
                })()}
                <div className="line-chips">
                  {shownThemes(t).map((x) => (
                    <span key={x} className="lc">
                      {x}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="rv-sec rv-actions">
            {!done ? (
              <>
                <button className="btn sm" onClick={() => setHint((h) => Math.min(2, h + 1))} disabled={phase !== 'play' || hint >= 2}>
                  <IconBulb size={15} /> 힌트{hint ? ` ${hint}/2` : ''}
                </button>
                <button className="btn sm" onClick={showSolution} disabled={phase !== 'play'}>
                  정답 보기
                </button>
              </>
            ) : (
              t && (
                <>
                  <button className="btn sm" onClick={() => nav.go('analysis', { fen: t.fen, moves: t.moves, ply: 1, color })}>
                    <IconAnalysis size={15} /> 분석 보드
                  </button>
                  <a className="btn sm" href={`https://lichess.org/training/${t.id}`} target="_blank" rel="noreferrer">
                    Lichess에서 보기
                  </a>
                </>
              )
            )}
          </div>
          <button className={'btn next-btn' + (done ? ' primary' : ' quiet')} onClick={skipOrNext} disabled={!all || !st}>
            {done ? (
              <>
                다음 퍼즐 <IconPlayFill size={16} />
              </>
            ) : hint > 0 || failed || step > 1 || phase === 'wait' ? (
              '건너뛰기 (실패로 기록)'
            ) : (
              '건너뛰기'
            )}
          </button>
        </div>

        <div className="rv-panel">
          <div className="rv-sec">
            <b className="small">테마</b>
            <div className="chips" style={{ marginTop: 8 }}>
              {THEME_FILTERS.map((f) => (
                <button
                  key={f.key}
                  className={'chip' + (theme === f.key ? ' on' : '')}
                  onClick={async () => {
                    if (leaving.current) return;
                    leaving.current = true;
                    setTheme(f.key);
                    try {
                      const s = await leaveCurrent();
                      next(s ?? st, f.key);
                    } finally {
                      leaving.current = false;
                    }
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          {hist.length > 1 && (
            <div className="rv-sec">
              <b className="small">최근 레이팅</b>
              <RatingSpark values={hist.map((h) => h.r)} />
              <div className="tac-dots">
                {hist.slice(-20).map((h, i) => (
                  <i key={i} className={h.ok ? 'ok' : 'no'} title={h.ok ? '정답' : '실패'} />
                ))}
              </div>
            </div>
          )}
          <div className="rv-sec tiny dim">퍼즐 출처: Lichess 퍼즐 데이터베이스(CC0)</div>
        </div>
      </aside>
    </div>
  );
}

function RatingSpark({ values }: { values: number[] }) {
  const W = 300;
  const H = 70;
  const min = Math.min(...values) - 10;
  const max = Math.max(...values) + 10;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - ((v - min) / (max - min || 1)) * (H - 8) - 4]);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height: 70, marginTop: 6 }} aria-label="최근 퍼즐 레이팅 변화">
      <path d={d} fill="none" stroke="var(--green)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}
