// 오프닝 트레이너: 수순 익히기(보기) → 내 쪽 수를 기억해서 두기(연습)
import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import Board, { type Arrow } from '../../chess/Board';
import { play, playForSan } from '../../chess/sound';
import { useNav } from '../../nav';
import type { StudyOpening } from '../../learn/openings';
import { recordOpeningRun, type OpeningProgress } from '../../store/learn';
import { IconAnalysis, IconFirst, IconLast, IconNext, IconPause, IconPlay, IconPlayFill, IconPrev, IconRetry } from '../../ui/icons';

interface Ply {
  san: string;
  from: string;
  to: string;
  fen: string; // 둔 뒤
  color: 'w' | 'b';
  no: number;
}

export default function OpeningTrainer({ op, progress, onExit, onSaved }: { op: StudyOpening; progress?: OpeningProgress; onExit: () => void; onSaved: () => void }) {
  const nav = useNav();
  const plies = useMemo<Ply[]>(() => {
    const c = new Chess();
    return op.line.split(' ').map((san) => {
      const before = c.fen();
      const m = c.move(san);
      return { san: m.san, from: m.from, to: m.to, fen: c.fen(), color: m.color, no: parseInt(before.split(' ')[5], 10) };
    });
  }, [op]);
  const startFen = useMemo(() => new Chess().fen(), []);
  const [mode, setMode] = useState<'learn' | 'drill'>('learn');
  const [idx, setIdx] = useState(0); // 보드에 반영된 수 개수
  const [auto, setAuto] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [tries, setTries] = useState(0); // 현재 수에서 틀린 횟수
  const [wrong, setWrong] = useState<{ uci: string; fen: string } | null>(null);
  const [done, setDone] = useState<null | { mistakes: number; mastery: number }>(null);
  const token = useRef(0);

  const fen = wrong?.fen ?? (idx === 0 ? startFen : plies[idx - 1].fen);
  const lastPly = idx > 0 ? plies[idx - 1] : null;

  // 보기 모드 자동 재생
  useEffect(() => {
    if (mode !== 'learn' || !auto) return;
    if (idx >= plies.length) return setAuto(false);
    const t = setTimeout(() => {
      playForSan(plies[idx].san);
      setIdx(idx + 1);
    }, 900);
    return () => clearTimeout(t);
  }, [mode, auto, idx, plies]);

  // 연습 모드: 상대 차례면 자동으로 둠
  useEffect(() => {
    if (mode !== 'drill' || done || wrong) return;
    if (idx >= plies.length) return;
    if (plies[idx].color === op.side) return;
    const my = token.current;
    const t = setTimeout(() => {
      if (my !== token.current) return;
      playForSan(plies[idx].san);
      setIdx(idx + 1);
    }, idx === 0 ? 500 : 450);
    return () => clearTimeout(t);
  }, [mode, idx, plies, op.side, done, wrong]);

  function startDrill() {
    token.current++;
    setMode('drill');
    setIdx(0);
    setMistakes(0);
    setTries(0);
    setWrong(null);
    setDone(null);
    setAuto(false);
    window.scrollTo(0, 0);
  }

  async function finish(m: number) {
    const my = token.current;
    const s = await recordOpeningRun(op.id, m);
    if (my !== token.current) return onSaved(); // 저장 중에 다시 시작했으면 새 판에 결과를 띄우지 않음(숙련도 표시는 갱신)
    setDone({ mistakes: m, mastery: s.openings[op.id].mastery });
    play(m === 0 ? 'end' : 'good');
    onSaved();
  }

  function onMove(uci: string) {
    if (mode !== 'drill' || done || wrong || idx >= plies.length) return;
    const p = plies[idx];
    if (uci.slice(0, 4) === p.from + p.to) {
      playForSan(p.san);
      setTries(0);
      const ni = idx + 1;
      setIdx(ni);
      // 내 마지막 수까지 두면 끝
      if (!plies.slice(ni).some((x) => x.color === op.side)) void finish(mistakes);
      return;
    }
    play('bad');
    setMistakes((x) => x + (tries === 0 ? 1 : 0));
    setTries((x) => x + 1);
    const c = new Chess(fen);
    try {
      c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] as 'q' | undefined });
    } catch {
      return;
    }
    setWrong({ uci, fen: c.fen() });
    const my = token.current;
    setTimeout(() => my === token.current && setWrong(null), 700);
  }

  const arrows: Arrow[] = [];
  if (wrong) arrows.push({ from: wrong.uci.slice(0, 2), to: wrong.uci.slice(2, 4), color: '#d7413b' });
  if (mode === 'drill' && !wrong && tries >= 2 && idx < plies.length) arrows.push({ from: plies[idx].from, to: plies[idx].to, color: '#5fa040' });

  const myTurn = mode === 'drill' && !done && idx < plies.length && plies[idx].color === op.side;
  const sideKo = op.side === 'w' ? '백' : '흑';

  // 수순 표(보기 모드에서 클릭 이동)
  const rows: { no: number; w?: number; b?: number }[] = [];
  plies.forEach((p, i) => {
    let r = rows[rows.length - 1];
    if (!r || r.no !== p.no) rows.push((r = { no: p.no }));
    r[p.color] = i + 1;
  });

  return (
    <div className="review-page">
      <header className="rv-head">
        <button className="icon-btn" onClick={onExit} aria-label="오프닝 목록">
          <IconPrev size={22} />
        </button>
        <div className="rv-title">
          <b>{op.name}</b>
          <span className="muted tiny">
            {op.eco} · {sideKo}으로 두기 · 숙련도 {progress?.mastery ?? 0}%
          </span>
        </div>
        <div className="seg">
          <button className={mode === 'learn' ? 'on' : ''} onClick={() => (token.current++, setMode('learn'), setIdx(0), setDone(null), setWrong(null))}>
            보기
          </button>
          <button className={mode === 'drill' ? 'on' : ''} onClick={startDrill}>
            연습
          </button>
        </div>
      </header>
      <div className="game">
        <div className="board-col">
          <div className="player slim">
            <span className={'side-dot ' + op.side} />
            <span className="player-name">
              {mode === 'learn' ? (lastPly ? `${lastPly.no}${lastPly.color === 'w' ? '.' : '…'} ${lastPly.san}` : '시작 포지션') : done ? '완료!' : myTurn ? `${sideKo} 차례 · 수순대로 두세요` : '상대 차례'}
            </span>
            {mode === 'drill' && <span className="acc-chip">실수 {mistakes}</span>}
          </div>
          <Board fen={fen} orientation={op.side} interactive={myTurn && !wrong} moveColor={op.side} lastMove={lastPly && !wrong ? [lastPly.from, lastPly.to] : null} arrows={arrows} onMove={onMove} />
          {mode === 'learn' && (
            <div className="rv-controls">
              <button className="btn" onClick={() => (setAuto(false), setIdx(0))} aria-label="처음">
                <IconFirst />
              </button>
              <button className="btn" onClick={() => (setAuto(false), setIdx(Math.max(0, idx - 1)))} aria-label="이전">
                <IconPrev />
              </button>
              <button className={'btn play' + (auto ? ' on' : '')} onClick={() => (idx >= plies.length && setIdx(0), setAuto((a) => !a))} aria-label="자동 재생">
                {auto ? <IconPause /> : <IconPlayFill />}
              </button>
              <button
                className="btn"
                onClick={() => {
                  setAuto(false);
                  if (idx < plies.length) {
                    playForSan(plies[idx].san);
                    setIdx(idx + 1);
                  }
                }}
                aria-label="다음"
              >
                <IconNext />
              </button>
              <button className="btn" onClick={() => (setAuto(false), setIdx(plies.length))} aria-label="끝">
                <IconLast />
              </button>
            </div>
          )}
        </div>
        <aside className="side">
          <div className="rv-panel m-first">
            {mode === 'drill' ? (
              <div className="rv-sec stack" style={{ gap: 8 }}>
                {done ? (
                  <>
                    <b className={done.mistakes === 0 ? 'ok-text' : ''} style={{ fontSize: 18 }}>
                      {done.mistakes === 0 ? '완벽해요!' : `완주 · 실수 ${done.mistakes}`}
                    </b>
                    <p className="small">
                      숙련도 <b className="num">{done.mastery}%</b> — 실수 없이 3번 완주하면 100%가 돼요.
                    </p>
                  </>
                ) : (
                  <p className="small">
                    {sideKo} 쪽 수를 기억해서 두세요. 상대 수는 자동으로 둡니다. 두 번 틀리면 정답 화살표가 보여요.
                  </p>
                )}
                <div className="progress">
                  <div style={{ width: `${(idx / plies.length) * 100}%` }} />
                </div>
              </div>
            ) : (
              <div className="rv-sec">
                <b className="small">핵심 아이디어</b>
                <ul className="plan" style={{ marginTop: 8 }}>
                  {op.ideas.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="rv-sec rv-actions">
              {mode === 'drill' && (
                <button className="btn sm" onClick={startDrill}>
                  <IconRetry size={15} /> 처음부터
                </button>
              )}
              <button className="btn sm" onClick={() => nav.go('analysis', { fen: startFen, moves: plies.map((p) => p.from + p.to), ply: idx, color: op.side })}>
                <IconAnalysis size={15} /> 분석 보드
              </button>
              <button className="btn sm" onClick={() => nav.go('play', { fen: plies[plies.length - 1].fen, color: op.side })}>
                <IconPlay size={15} /> 이어서 봇과 두기
              </button>
            </div>
            {mode === 'learn' && (
              <button className="btn primary next-btn" onClick={startDrill}>
                연습 시작 <IconPlayFill size={16} />
              </button>
            )}
            {mode === 'drill' && done && (
              <button className="btn primary next-btn" onClick={startDrill}>
                한 번 더 <IconRetry size={16} />
              </button>
            )}
          </div>
          <div className="rv-panel">
            <div className="rv-sec tight">
              <div className="move-list">
                {rows.map((r) => (
                  <div className="move-row" key={r.no}>
                    <span className="move-no">{r.no}.</span>
                    {(['w', 'b'] as const).map((c) => {
                      const k = r[c];
                      if (!k) return <span key={c} />;
                      const hidden = mode === 'drill' && !done && k > idx;
                      return (
                        <button key={c} className={'mv' + (idx === k ? ' cur' : '') + (k > idx ? ' ahead' : '')} onClick={() => mode === 'learn' && setIdx(k)}>
                          {hidden ? '?' : plies[k - 1].san}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
