// 퍼즐 러시: 3분 동안 최대한 많이. 3번 틀리면 끝. 풀수록 어려워짐. 최고 기록 저장(이 기기)
import { useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import Board, { type Arrow } from '../../chess/Board';
import { tryMove, uciToMove } from '../../chess/util';
import { play, playForSan } from '../../chess/sound';
import { judgeTacticMove, loadTactics, startOf, type Tactic } from '../../tactics/tactics';
import { IconPlayFill, IconRetry } from '../../ui/icons';
import { setBusy as setAppBusy } from '../../pwa';

const DURATION = 180_000;
const STRIKES = 3;
const BEST_KEY = 'suikgi:rush-best';

/** n번째 문제의 목표 레이팅: 쉬운 것부터 점점 어렵게 */
export function rushTarget(n: number): number {
  return Math.min(2600, 450 + n * 55);
}

/** 목표 레이팅 근처에서 아직 안 쓴 문제 하나 */
export function pickRush(all: Tactic[], n: number, used: Set<string>, rand = Math.random): Tactic | null {
  const target = rushTarget(n);
  for (let w = 75; w <= 1200; w *= 2) {
    const c = all.filter((t) => !used.has(t.id) && Math.abs(t.rating - target) <= w && t.moves.length <= 6);
    if (c.length >= 5 || w >= 1200) return c.length ? c[Math.floor(rand() * c.length)] : null;
  }
  return null;
}

type Phase = 'ready' | 'play' | 'over';

export default function PuzzleRush() {
  const [all, setAll] = useState<Tactic[] | null>(null);
  const [phase, setPhase] = useState<Phase>('ready');
  const [t, setT] = useState<Tactic | null>(null);
  const [fen, setFen] = useState(new Chess().fen());
  const [last, setLast] = useState<[string, string] | null>(null);
  const [color, setColor] = useState<'w' | 'b'>('w');
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(true);
  const [left, setLeft] = useState(DURATION);
  const [marks, setMarks] = useState<boolean[]>([]);
  const [wrong, setWrong] = useState<string | null>(null);
  const [best, setBest] = useState(() => Number(localStorage.getItem(BEST_KEY) ?? 0) || 0);
  const [loadErr, setLoadErr] = useState('');
  const [record, setRecord] = useState(false); // 이번 판이 최고 기록을 넘었는지
  const scoreRef = useRef(0);
  const used = useRef(new Set<string>());
  const token = useRef(0);
  const endAt = useRef(0);

  const score = marks.filter(Boolean).length;
  const strikes = marks.filter((x) => !x).length;

  useEffect(() => {
    loadTactics().then(setAll, (e: Error) => setLoadErr(e.message || '퍼즐을 불러오지 못했어요'));
    return () => {
      token.current++;
      // 도중에 나가도 최고 기록은 저장
      const prev = Number(localStorage.getItem(BEST_KEY) ?? 0) || 0;
      if (scoreRef.current > prev) localStorage.setItem(BEST_KEY, String(scoreRef.current));
      setAppBusy(false, 'rush');
    };
  }, []);
  useEffect(() => {
    scoreRef.current = score;
  }, [score]);
  // 진행 중에는 앱 업데이트로 새로고침되지 않게
  useEffect(() => {
    setAppBusy(phase === 'play', 'rush');
  }, [phase]);

  // 시계
  useEffect(() => {
    if (phase !== 'play') return;
    const id = setInterval(() => {
      const l = Math.max(0, endAt.current - Date.now());
      setLeft(l);
      if (l === 0) finish();
    }, 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  function finish() {
    token.current++;
    setPhase('over');
    setBusy(true);
    play('end');
  }

  useEffect(() => {
    if (phase === 'over' && score > best) {
      setRecord(true);
      setBest(score);
      localStorage.setItem(BEST_KEY, String(score));
    }
  }, [phase, score, best]);

  function next(n: number) {
    if (!all) return;
    const p = pickRush(all, n, used.current);
    if (!p) return finish();
    used.current.add(p.id);
    const my = ++token.current;
    const s = startOf(p);
    setT(p);
    setFen(p.fen);
    setLast(null);
    setColor(s.color);
    setStep(1);
    setWrong(null);
    setBusy(true);
    setTimeout(() => {
      if (my !== token.current) return;
      const c = new Chess(p.fen);
      const m = tryMove(c, p.moves[0]);
      if (m) playForSan(m.san);
      setFen(c.fen());
      setLast(m ? [m.from, m.to] : null);
      setBusy(false);
    }, 350);
  }

  function start() {
    used.current = new Set();
    setRecord(false);
    setMarks([]);
    endAt.current = Date.now() + DURATION;
    setLeft(DURATION);
    setPhase('play');
    next(0);
  }

  function onMove(uci: string) {
    if (!t || busy || phase !== 'play') return;
    const v = judgeTacticMove(t, step, fen, uci);
    const c = new Chess(fen);
    const m = tryMove(c, uci);
    if (!m) return;
    const my = token.current;
    if (v === 'wrong') {
      play('bad');
      setWrong(uci);
      setFen(c.fen());
      setLast([m.from, m.to]);
      setBusy(true);
      const marks2 = [...marks, false];
      setMarks(marks2);
      setTimeout(() => {
        if (my !== token.current) return;
        if (marks2.filter((x) => !x).length >= STRIKES) finish();
        else next(marks2.length);
      }, 600);
      return;
    }
    playForSan(m.san);
    setFen(c.fen());
    setLast([m.from, m.to]);
    if (v === 'solved') {
      play('good');
      const marks2 = [...marks, true];
      setMarks(marks2);
      setBusy(true);
      setTimeout(() => my === token.current && next(marks2.length), 350);
      return;
    }
    // 정답 중간: 상대 응수
    setBusy(true);
    setTimeout(() => {
      if (my !== token.current) return;
      const r = tryMove(c, t.moves[step + 1]);
      if (r) playForSan(r.san);
      setFen(c.fen());
      if (r) setLast([r.from, r.to]);
      setStep(step + 2);
      setBusy(false);
    }, 300);
  }

  const arrows: Arrow[] = wrong ? [{ ...uciToMove(wrong), color: '#d7413b' }] : [];
  const sec = Math.ceil(left / 1000);
  const clock = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  const side = color === 'w' ? '백' : '흑';

  return (
    <div className="game">
      <div className="board-col">
        <div className="player slim">
          <span className={'side-dot ' + color} />
          <span className="player-name">{phase === 'play' ? `${side} 차례 · 최선수를 찾으세요` : phase === 'over' ? '끝!' : '퍼즐 러시'}</span>
          {phase === 'play' && t && <span className="acc-chip">{t.rating}</span>}
        </div>
        <Board fen={fen} orientation={color} interactive={phase === 'play' && !busy} moveColor={color} lastMove={last} arrows={arrows} onMove={onMove} />
      </div>
      <aside className="side">
        <div className="rv-panel m-first">
          <div className="rv-sec rush-top">
            <div>
              <span className="muted tiny">남은 시간</span>
              <b className={'num rush-clock' + (phase === 'play' && left < 20_000 ? ' low' : '')}>{phase === 'ready' ? '3:00' : clock}</b>
            </div>
            <div>
              <span className="muted tiny">점수</span>
              <b className="num rush-score">{score}</b>
            </div>
            <div>
              <span className="muted tiny">기회</span>
              <span className="rush-strikes">
                {Array.from({ length: STRIKES }, (_, i) => (
                  <i key={i} className={i < strikes ? 'x' : ''} />
                ))}
              </span>
            </div>
          </div>
          <div className="rv-sec">
            {loadErr && <p className="small bad-text">퍼즐을 불러오지 못했어요: {loadErr}</p>}
            {phase === 'ready' && <p className="small">3분 동안 최대한 많은 퍼즐을 풀어요. 쉬운 문제부터 점점 어려워지고, 3번 틀리면 끝나요. 최고 기록 {best}점.</p>}
            {phase === 'play' && (
              <div className="tac-dots">
                {marks.map((ok, i) => (
                  <i key={i} className={ok ? 'ok' : 'no'} />
                ))}
              </div>
            )}
            {phase === 'over' && (
              <p className="small">
                <b className="num" style={{ fontSize: 22 }}>
                  {score}점
                </b>{' '}
                {record ? '— 최고 기록!' : `· 최고 ${best}점`}
              </p>
            )}
          </div>
          {phase !== 'play' && (
            <button className="btn primary next-btn" onClick={start} disabled={!all}>
              {phase === 'ready' ? (
                <>
                  시작 <IconPlayFill size={16} />
                </>
              ) : (
                <>
                  다시 하기 <IconRetry size={16} />
                </>
              )}
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
