// 분석 보드: 자유롭게 두면서 엔진 상위 3수를 실시간으로 봄
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color } from 'chess.js';
import Board, { type Arrow } from '../chess/Board';
import { engine, isCancel, type EngineLine } from '../engine/stockfish';
import { formatScore } from '../review/winprob';
import { pvToSan, settledLength, tryMove, uciToMove } from '../chess/util';
import { describeMove } from '../review/purpose';
import { playForSan } from '../chess/sound';
import { openingNameAt } from '../review/openings';
import { useNav } from '../nav';
import { EvalBar } from '../ui/widgets';
import { copyText, toast } from '../ui/toast';
import { IconCopy, IconFirst, IconFlip, IconImport, IconLast, IconNext, IconPrev, IconRetry } from '../ui/icons';

const TAG = 'analysis';
const START = new Chess().fen();
const MAX_DEPTH = 22;

interface Pos {
  fen: string;
  san: string | null;
  last: [string, string] | null;
  before: string | null;
}

export default function AnalysisScreen({ active }: { active: boolean }) {
  const nav = useNav();
  const [start, setStart] = useState(START);
  const [moves, setMoves] = useState<string[]>([]);
  const [cur, setCur] = useState(0);
  const [orientation, setOrientation] = useState<Color>('w');
  const [engineOn, setEngineOn] = useState(true);
  const [lines, setLines] = useState<EngineLine[]>([]);
  const [depth, setDepth] = useState(0);
  const [loadOpen, setLoadOpen] = useState(false);
  const [loadText, setLoadText] = useState('');
  const handled = useRef(0);

  // 리뷰에서 "분석 보드"로 넘어온 경우
  useEffect(() => {
    const r = nav.analysisRequest;
    if (!r || r.id === handled.current) return;
    handled.current = r.id;
    setStart(r.fen);
    setMoves(r.moves);
    setCur(Math.min(r.ply, r.moves.length));
    if (r.color) setOrientation(r.color);
  }, [nav.analysisRequest]);

  const positions = useMemo<Pos[]>(() => {
    const c = new Chess(start);
    const out: Pos[] = [{ fen: start, san: null, last: null, before: null }];
    for (const u of moves) {
      const m = tryMove(c, u);
      if (!m) break;
      out.push({ fen: c.fen(), san: m.san, last: [m.from, m.to], before: m.before });
    }
    return out;
  }, [start, moves]);
  const idx = Math.min(cur, positions.length - 1);
  const pos = positions[idx];
  const fen = pos.fen;
  const turn = fen.split(' ')[1] as Color;

  // 엔진: 포지션이 바뀔 때마다 새로 분석(깊이가 오를 때마다 표시)
  useEffect(() => {
    setLines([]);
    setDepth(0);
    if (!engineOn || !active) return; // 다른 탭에 있을 땐 엔진을 쓰지 않음
    const c = new Chess(fen);
    if (c.isGameOver()) return;
    let alive = true;
    let lastPaint = 0;
    engine.cancel(TAG);
    engine
      .analyze(fen, {
        depth: MAX_DEPTH,
        multipv: Math.min(3, c.moves().length),
        tag: TAG,
        priority: 2,
        onInfo: (ls, d) => {
          if (!alive) return;
          const now = performance.now();
          if (now - lastPaint < 150 && d < MAX_DEPTH) return;
          lastPaint = now;
          setLines(ls);
          setDepth(d);
        },
      })
      .then((r) => {
        if (!alive) return;
        setLines(r.lines);
        setDepth(r.lines[0]?.depth ?? MAX_DEPTH);
      })
      .catch((e) => {
        if (!isCancel(e)) console.error(e);
      });
    return () => {
      alive = false;
      engine.cancel(TAG);
    };
  }, [fen, engineOn, active]);

  const play = useCallback(
    (uci: string) => {
      const c = new Chess(fen);
      const m = tryMove(c, uci);
      if (!m) return;
      playForSan(m.san);
      if (moves[idx] === uci) setCur(idx + 1);
      else {
        setMoves([...moves.slice(0, idx), uci]);
        setCur(idx + 1);
      }
    },
    [fen, moves, idx],
  );

  /** 엔진 수순을 k번째 수까지 둠 */
  const playLine = (pv: string[], k: number) => {
    const c = new Chess(fen);
    const add: string[] = [];
    for (let i = 0; i <= k && i < pv.length; i++) {
      if (!tryMove(c, pv[i])) break;
      add.push(pv[i]);
    }
    if (!add.length) return;
    setMoves([...moves.slice(0, idx), ...add]);
    setCur(idx + add.length);
  };

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;
      if (e.key === 'ArrowLeft') setCur((c) => Math.max(0, c - 1));
      else if (e.key === 'ArrowRight') setCur((c) => Math.min(positions.length - 1, c + 1));
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [positions.length, active]);

  function load() {
    const t = loadText.trim();
    if (!t) return;
    try {
      const c = new Chess(padFen(t)); // FEN?(뒷부분이 빠진 FEN·EPD도 허용)
      setStart(c.fen());
      setMoves([]);
      setCur(0);
      setOrientation(c.turn());
    } catch {
      try {
        const g = new Chess();
        g.loadPgn(t);
        const h = g.history({ verbose: true });
        setStart(h[0]?.before ?? g.fen());
        setMoves(h.map((m) => m.lan));
        setCur(h.length);
      } catch {
        toast('FEN이나 PGN을 읽을 수 없어요');
        return;
      }
    }
    setLoadOpen(false);
    setLoadText('');
  }

  function pgn() {
    const c = new Chess(start);
    for (const u of moves) if (!tryMove(c, u)) break;
    return c.pgn();
  }

  const best = lines[0];
  // 엔진 1순위 수가 하는 일(첫 수가 바뀔 때만 다시 계산)
  const bestKey = best ? fen + best.pv.slice(0, 6).join(' ') : '';
  const bestWhy = useMemo(() => {
    if (!best?.pv.length) return '';
    try {
      const t = describeMove(fen, best.pv, settledLength(pvToSan(fen, best.pv, 8)), best.score.mate && best.score.mate > 0 === (fen.split(' ')[1] === 'w') ? Math.abs(best.score.mate) : undefined).text;
      return /더 좋은 자리/.test(t) ? '' : t;
    } catch {
      return '';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bestKey]);
  const arrows: Arrow[] = best ? [{ ...uciToMove(best.uci), color: '#5fa040' }] : [];
  const opening = useMemo(() => {
    let name: string | null = null;
    for (const p of positions.slice(1, idx + 1)) name = openingNameAt(p.fen) ?? name;
    return name;
  }, [positions, idx]);

  // 수 목록(실제 수 번호)
  const rows: { no: number; w?: number; b?: number }[] = [];
  positions.slice(1).forEach((p, i) => {
    const no = parseInt(p.before!.split(' ')[5] ?? '1', 10);
    const color = p.before!.split(' ')[1] as Color;
    let r = rows[rows.length - 1];
    if (!r || r.no !== no) rows.push((r = { no }));
    r[color] = i + 1;
  });

  const status = (() => {
    const c = new Chess(fen);
    if (c.isCheckmate()) return '체크메이트';
    if (c.isStalemate()) return '스테일메이트';
    if (c.isDraw()) return '무승부';
    return null;
  })();

  return (
    <div className="review-page">
      <header className="rv-head">
        <button className="icon-btn" onClick={() => nav.go('review')} aria-label="리뷰로 돌아가기">
          <IconPrev size={22} />
        </button>
        <div className="rv-title">
          <b>분석 보드</b>
          <span className="muted tiny">{opening ?? (idx === 0 && start === START ? '시작 포지션' : '자유 분석')}</span>
        </div>
        <button className="icon-btn" onClick={() => setLoadOpen((v) => !v)} aria-label="FEN·PGN 불러오기" title="불러오기">
          <IconImport size={20} />
        </button>
        <button className="icon-btn" onClick={() => void copyText(fen, 'FEN을 복사했어요')} aria-label="FEN 복사" title="FEN 복사">
          <IconCopy size={19} />
        </button>
        <button className="icon-btn" onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))} aria-label="보드 뒤집기">
          <IconFlip size={20} />
        </button>
      </header>

      {loadOpen && (
        <div className="rv-panel" style={{ maxWidth: 760, width: '100%', margin: '0 auto' }}>
          <div className="rv-sec stack">
            <textarea className="input" id="an-load" placeholder="FEN 또는 PGN을 붙여넣으세요" value={loadText} onChange={(e) => setLoadText(e.target.value)} />
            <div className="row">
              <button className="btn primary sm" onClick={load} disabled={!loadText.trim()}>
                불러오기
              </button>
              <button className="btn sm" onClick={() => setLoadOpen(false)}>
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="game has-evalbar">
        <div className="board-col">
          <div className="player slim">
            <span className={'side-dot ' + turn} />
            <span className="player-name">{status ?? `${turn === 'w' ? '백' : '흑'} 차례`}</span>
            {engineOn && best && <span className="acc-chip">{formatScore(best.score)}</span>}
          </div>
          <div className="board-area">
            <EvalBar score={engineOn ? best?.score : undefined} orientation={orientation} />
            <Board fen={fen} orientation={orientation} interactive={!status} lastMove={pos.last} arrows={engineOn ? arrows : []} onMove={play} />
          </div>
          <div className="rv-controls">
            <button className="btn" onClick={() => setCur(0)} aria-label="처음">
              <IconFirst />
            </button>
            <button className="btn" onClick={() => setCur(Math.max(0, idx - 1))} aria-label="이전">
              <IconPrev />
            </button>
            <button
              className="btn"
              onClick={() => {
                setStart(START);
                setMoves([]);
                setCur(0);
              }}
              aria-label="새 보드"
            >
              <IconRetry />
            </button>
            <button className="btn" onClick={() => setCur(Math.min(positions.length - 1, idx + 1))} aria-label="다음">
              <IconNext />
            </button>
            <button className="btn" onClick={() => setCur(positions.length - 1)} aria-label="마지막">
              <IconLast />
            </button>
          </div>
        </div>

        <aside className="side">
          <div className="rv-panel">
            <div className="panel-head">
              <b className="small" style={{ flex: 1 }}>
                엔진 <span className="muted num">Stockfish 19</span>
              </b>
              {engineOn && <span className="tiny muted num">깊이 {depth || '…'}</span>}
              <label className="switch" style={{ minHeight: 0 }}>
                <input type="checkbox" checked={engineOn} onChange={(e) => setEngineOn(e.target.checked)} aria-label="엔진 켜기" />
              </label>
            </div>
            {engineOn && (
              <div className="rv-sec">
                {lines.length === 0 && <p className="muted small">{status ?? '계산 중…'}</p>}
                <div className="an-lines">
                  {lines.map((l, li) => {
                    const sans = pvToSan(fen, l.pv, 10);
                    const parts = fen.split(' ');
                    let no = parseInt(parts[5] ?? '1', 10);
                    let white = parts[1] === 'w';
                    const whiteAhead = (l.score.mate ?? 0) > 0 || (l.score.mate === undefined && (l.score.cp ?? 0) >= 0);
                    return (
                      <div className="an-line" key={li}>
                        <span className={'an-ev ' + (whiteAhead ? 'w' : 'b')}>{formatScore(l.score)}</span>
                        <div className="line-chips">
                          {sans.map((s, i) => {
                            const label = white ? `${no}.` : i === 0 ? `${no}…` : null;
                            const el = (
                              <Fragment key={i}>
                                {label && <span className="lc no num">{label}</span>}
                                <button className="lc" onClick={() => playLine(l.pv, i)}>
                                  {s}
                                </button>
                              </Fragment>
                            );
                            if (!white) no++;
                            white = !white;
                            return el;
                          })}
                        </div>
                        {li === 0 && bestWhy && (
                          <p className="tiny muted an-why">
                            {sans[0]}: {bestWhy}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="rv-panel">
            <div className="rv-sec tight">
              <div className="move-list">
                {rows.length === 0 && <p className="muted small" style={{ padding: '8px 12px' }}>보드에서 수를 두거나 엔진 수순을 누르세요.</p>}
                {rows.map((r) => (
                  <div className="move-row" key={r.no}>
                    <span className="move-no">{r.no}.</span>
                    {r.w ? (
                      <button className={'mv' + (idx === r.w ? ' cur' : '')} onClick={() => setCur(r.w!)}>
                        {positions[r.w].san}
                      </button>
                    ) : (
                      <span className="mv dim">…</span>
                    )}
                    {r.b ? (
                      <button className={'mv' + (idx === r.b ? ' cur' : '')} onClick={() => setCur(r.b!)}>
                        {positions[r.b].san}
                      </button>
                    ) : (
                      <span />
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div className="rv-sec rv-actions">
              <button className="btn sm" onClick={() => void copyText(pgn(), 'PGN을 복사했어요')}>
                <IconCopy size={15} /> PGN 복사
              </button>
              <button className="btn sm" onClick={() => nav.go('play', { fen, color: turn })}>
                여기서 봇과 두기
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

/** 배치만 있거나 4필드(EPD)인 FEN을 6필드로 채움 */
function padFen(t: string): string {
  const f = t.split(/\s+/);
  if (f.length === 1 && f[0].split('/').length === 8) return `${f[0]} w - - 0 1`;
  if (f.length === 2) return `${t} - - 0 1`;
  if (f.length === 3) return `${t} - 0 1`;
  if (f.length === 4) return `${t} 0 1`;
  if (f.length === 5) return `${t} 1`;
  return t;
}
