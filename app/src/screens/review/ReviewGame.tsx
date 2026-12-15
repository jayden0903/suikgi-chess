import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color } from 'chess.js';
import Board, { type Arrow } from '../../chess/Board';
import { engine, isCancel } from '../../engine/stockfish';
import { AnalysisCancelled, analyzeGame, parseGame, REVIEW_VERSION, type PosInfo } from '../../review/analyzeGame';
import { buildLessons } from '../../review/coach';
import { judgeMove } from '../../review/attempt';
import { BAD_CLS, type Cls, type GameReview, type MoveReview } from '../../review/types';
import { stopPlies } from '../../review/classify';
import { formatScore } from '../../review/winprob';
import { josa, moveLabel, uciToMove } from '../../chess/util';
import { play, playForSan } from '../../chess/sound';
import { getGame, getPositions, getReview, savePositions, saveReview, type GameRecord } from '../../store/db';
import { setBusy } from '../../pwa';
import { DEPTH_VALUE, useSettings } from '../../store/settings';
import { useNav } from '../../nav';
import { EvalBar, EvalGraph, Progress } from '../../ui/widgets';
import { IconAnalysis, IconClose, IconCopy, IconFirst, IconFlip, IconLast, IconNext, IconPause, IconPlayFill, IconPrev } from '../../ui/icons';
import { copyText } from '../../ui/toast';
import Summary from './Summary';
import MovesPanel, { MoveStrip } from './MovesPanel';

const REVIEW_TAG = 'review';
const RETRY_TAG = 'retry';
const MARK_CLS: Cls[] = ['blunder', 'mistake', 'miss', 'brilliant', 'great'];

/** best: 최선 진행(둔 수 대신) · reply: 둔 수 뒤 상대 최선 진행("이대로 두면") */
export type LineSrc = 'best' | 'reply';

export type Mode =
  | { kind: 'normal' }
  | { kind: 'line'; src: LineSrc; idx: number; auto?: boolean }
  | { kind: 'retry'; checking?: boolean; result?: { ok: boolean; text: string; uci: string; fen?: string } };

export default function ReviewGame({ gameId, initialPly }: { gameId: string; initialPly: number | null }) {
  const settings = useSettings();
  const nav = useNav();
  const [rec, setRec] = useState<GameRecord | null>(null);
  const [review, setReview] = useState<GameReview | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number; verify?: number } | null>(null);
  const [error, setError] = useState('');
  const [ply, setPly] = useState(initialPly ?? 0);
  const [forward, setForward] = useState(false); // 한 수 앞으로 갈 때만 이동 애니메이션
  const [view, setView] = useState<'summary' | 'moves'>(initialPly ? 'moves' : 'summary');
  const [mode, setMode] = useState<Mode>({ kind: 'normal' });
  const [orientation, setOrientation] = useState<Color>('w');
  const [playTo, setPlayTo] = useState<number | null>(null); // 재생 중이면 멈출 수(ply)
  const alive = useRef(true);
  const runId = useRef(0); // 분석 실행마다 증가 → 이전 실행의 결과는 버림
  const retryToken = useRef(0);

  const runAnalysis = useCallback(async (r: GameRecord, depth: number) => {
    const my = ++runId.current;
    const live = () => alive.current && runId.current === my;
    setError('');
    setProgress({ done: 0, total: r.plies + 1 });
    setBusy(true, 'review'); // 분석 중에는 앱 업데이트로 새로고침하지 않음
    try {
      const cached = await getPositions<PosInfo>(r.id, depth).catch(() => undefined);
      const res = await analyzeGame(r.pgn, {
        depth,
        userColor: r.userColor,
        cached,
        onPositions: (pos) => void savePositions(r.id, depth, pos).catch(() => {}),
        analyze: (fen, d) => engine.analyze(fen, { depth: d, multipv: 2, tag: REVIEW_TAG }),
        onProgress: (done, total, verify) => live() && setProgress({ done, total, verify }),
        isCancelled: () => !live(),
      });
      if (!live()) return;
      setReview(res);
      setProgress(null);
      const updated = await saveReview(r.id, res);
      if (updated && live()) setRec(updated);
    } catch (e) {
      if (!live() || isCancel(e) || e instanceof AnalysisCancelled) return;
      console.error(e);
      setError('분석 중 오류가 났어요: ' + (e as Error).message);
      setProgress(null);
    } finally {
      if (runId.current === my) setBusy(false, 'review');
    }
  }, []);

  // 폰: 리뷰를 보는 동안 아래 탭을 숨기고 화면 전체를 리뷰에 씀(뒤로 버튼으로 나감)
  useEffect(() => {
    document.body.classList.add('immersive');
    return () => document.body.classList.remove('immersive');
  }, []);

  useEffect(() => {
    alive.current = true;
    let live = true;
    (async () => {
      const r = await getGame(gameId);
      if (!live) return;
      if (!r) return setError('게임을 찾을 수 없어요.');
      setRec(r);
      setOrientation(r.userColor);
      const rv = await getReview(gameId);
      if (!live) return;
      if (rv && rv.version === REVIEW_VERSION) setReview(rv);
      else void runAnalysis(r, DEPTH_VALUE[settings.depth]);
    })();
    return () => {
      live = false;
      alive.current = false;
      runId.current++;
      setBusy(false, 'review');
      engine.cancel(REVIEW_TAG);
      engine.cancel(RETRY_TAG);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId]);

  const parsed = useMemo(() => {
    if (!rec) return null;
    try {
      return parseGame(rec.pgn);
    } catch {
      return null;
    }
  }, [rec]);
  const n = parsed?.moves.length ?? 0;
  const move: MoveReview | null = review && ply > 0 ? (review.moves[ply - 1] ?? null) : null;
  const userColor = review?.userColor ?? rec?.userColor ?? 'w';

  const go = useCallback(
    (p: number) => {
      const np = Math.max(0, Math.min(n, p));
      retryToken.current++;
      engine.cancel(RETRY_TAG);
      setMode({ kind: 'normal' });
      setForward(np === ply + 1);
      if (np === ply + 1 && parsed) playForSan(parsed.moves[np - 1].san);
      setPly(np);
    },
    [n, ply, parsed],
  );

  // 재생: 평범한 수는 빠르게 지나가고, 다음 "짚어볼 수"(실수·묘수·정석 끝 등)에서 멈춤
  const stops = useMemo(() => (review ? stopPlies(review.moves) : []), [review]);
  useEffect(() => {
    if (playTo === null) return;
    if (ply >= playTo) {
      setPlayTo(null);
      return;
    }
    const t = setTimeout(() => go(ply + 1), 320);
    return () => clearTimeout(t);
  }, [playTo, ply, go]);
  const playing = playTo !== null;
  const nextStop = (from: number) => stops.find((p) => p > from) ?? n;
  const playNext = () => {
    setView('moves');
    if (playing) return setPlayTo(null);
    if (ply >= n) {
      go(0);
      setPlayTo(nextStop(0));
    } else setPlayTo(nextStop(ply));
  };
  /** 사용자가 직접 이동하면 재생 중지 */
  const jump = useCallback(
    (p: number) => {
      setPlayTo(null);
      go(p);
    },
    [go],
  );

  const buildLine = (fen0: string, sans0: string[]) => {
    const c = new Chess(fen0);
    const fens = [fen0];
    const last: ([string, string] | null)[] = [null];
    const sans: string[] = [];
    for (const san of sans0) {
      try {
        const m = c.move(san);
        fens.push(c.fen());
        last.push([m.from, m.to]);
        sans.push(m.san);
      } catch {
        break;
      }
    }
    return { fens, last, sans, start: fen0 };
  };
  const bestData = useMemo(() => (move?.bestLine.length ? buildLine(move.fenBefore, move.bestLine) : null), [move]);
  const replyData = useMemo(() => (move?.replyLine.length ? buildLine(move.fenAfter, move.replyLine) : null), [move]);
  const lineSrc: LineSrc = mode.kind === 'line' ? mode.src : 'best';
  const lineData = lineSrc === 'reply' ? replyData : bestData;

  const setLine = useCallback(
    (idx: number, src?: LineSrc, auto = false) => {
      const s = src ?? lineSrc;
      const data = s === 'reply' ? replyData : bestData;
      if (!data) return;
      setPlayTo(null);
      setForward(true);
      setMode({ kind: 'line', src: s, idx: Math.max(0, Math.min(data.sans.length, idx)), auto });
      // 모바일: 재생을 시작하면 보드가 보이도록 위로
      if (auto && window.matchMedia('(max-width: 860px)').matches) window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [bestData, replyData, lineSrc],
  );

  // 진행 자동 재생(0.9초 간격, 끝에서 멈춤)
  useEffect(() => {
    if (mode.kind !== 'line' || !mode.auto || !lineData) return;
    if (mode.idx >= lineData.sans.length) {
      setMode({ ...mode, auto: false });
      return;
    }
    const t = setTimeout(
      () => {
        const nxt = lineData.sans[mode.idx];
        if (nxt) playForSan(nxt);
        setMode({ ...mode, idx: mode.idx + 1 });
      },
      mode.idx === 0 ? 300 : 900,
    );
    return () => clearTimeout(t);
  }, [mode, lineData]);

  // 키보드
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;
      if (mode.kind === 'line') {
        if (e.key === 'ArrowRight') setLine(mode.idx + 1);
        else if (e.key === 'ArrowLeft') setLine(mode.idx - 1);
        else if (e.key === 'Escape') setMode({ kind: 'normal' });
        else return;
        e.preventDefault();
        return;
      }
      if (e.key === 'ArrowRight') jump(ply + 1);
      else if (e.key === 'ArrowLeft') jump(ply - 1);
      else if (e.key === 'Home') jump(0);
      else if (e.key === 'End') jump(n);
      else if (e.key === ' ') playNext();
      else return;
      setView('moves');
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [jump, ply, n, mode, setLine, playNext]);

  async function onRetryMove(uci: string) {
    if (!move) return;
    setPlayTo(null);
    const token = ++retryToken.current;
    setMode({ kind: 'retry', checking: true });
    try {
      const j = await judgeMove(move.fenBefore, uci, {
        analyze: (f, d) => engine.analyze(f, { depth: d, multipv: 1, tag: RETRY_TAG, priority: 3 }),
        depth: 12,
        bestUci: move.bestUci,
        scoreBefore: move.evalBefore,
      });
      if (!j || token !== retryToken.current) return; // 그 사이 다른 수로 이동함
      playForSan(j.san);
      if (j.ok) {
        play('good');
        const text = j.best ? `정답! ${josa(j.san, '은는')} 엔진 최선수입니다.` : `좋아요! ${j.san}도 최선(${move.bestSan})만큼 좋은 수예요 (평가 ${formatScore(j.scoreAfter)}).`;
        setMode({ kind: 'retry', result: { ok: true, uci, fen: j.fenAfter, text } });
      } else {
        play('bad');
        const text = `${josa(j.san, '은는')} 아직 부족해요 (평가 ${formatScore(j.scoreAfter)}).${
          j.reply[0] ? ` 상대가 ${josa(j.reply[0], '으로로')} 받아칠 수 있어요.` : ''
        } 다시 찾아보세요.`;
        setMode({ kind: 'retry', result: { ok: false, uci, text } });
      }
    } catch (e) {
      if (!isCancel(e) && token === retryToken.current) setMode({ kind: 'retry' });
    }
  }

  async function changeUserColor(c: Color) {
    if (!rec || !review) return;
    const nr: GameReview = { ...review, userColor: c, lessons: buildLessons(review.moves, c, c === 'w' ? review.white : review.black) };
    setReview(nr);
    setOrientation(c);
    const updated = await saveReview(rec.id, nr);
    if (updated) setRec(updated);
  }

  if (error && !rec)
    return (
      <div className="page">
        <div className="error">{error}</div>
      </div>
    );
  if (!rec) return <div className="page muted">불러오는 중…</div>;
  if (!parsed)
    return (
      <div className="page">
        <div className="error">이 게임의 기보를 읽을 수 없어요.</div>
      </div>
    );

  // 보드 상태
  let fen = ply === 0 ? parsed.startFen : parsed.moves[ply - 1].after;
  let lastMove: [string, string] | null = ply > 0 ? [parsed.moves[ply - 1].from, parsed.moves[ply - 1].to] : null;
  let arrows: Arrow[] = [];
  let badge: { square: string; cls: Cls } | null = null;
  let interactive = false;
  let animate = forward;
  if (mode.kind === 'normal' && move) {
    badge = { square: parsed.moves[ply - 1].to, cls: move.cls };
    // 실수한 수: 지금 보드에서 상대가 다음에 둘 수(빨간 화살표)
    const r1 = replyData?.last[1];
    if (r1 && BAD_CLS.includes(move.cls)) arrows = [{ from: r1[0], to: r1[1], color: '#d23c3c' }];
  } else if (mode.kind === 'line' && lineData) {
    fen = lineData.fens[mode.idx];
    lastMove = lineData.last[mode.idx];
    // 다음에 둘 수를 미리 화살표로
    const nx = lineData.last[mode.idx + 1];
    if (nx) arrows = [{ from: nx[0], to: nx[1], color: mode.src === 'reply' ? '#d23c3c' : '#5f9e35' }];
  } else if (mode.kind === 'retry' && move) {
    fen = move.fenBefore;
    lastMove = ply > 1 ? [parsed.moves[ply - 2].from, parsed.moves[ply - 2].to] : null;
    animate = false;
    interactive = !mode.checking && !mode.result?.ok;
    if (mode.result?.ok && mode.result.fen) {
      fen = mode.result.fen;
      lastMove = [mode.result.uci.slice(0, 2), mode.result.uci.slice(2, 4)];
      animate = true;
    } else if (mode.result) {
      const u = uciToMove(mode.result.uci);
      arrows = [{ from: u.from, to: u.to, color: '#c2363c' }];
    }
  }
  const curEval = review && mode.kind === 'normal' ? review.evals[ply] : undefined;
  const marks = review ? review.moves.filter((m) => MARK_CLS.includes(m.cls)).map((m) => ({ ply: m.ply, cls: m.cls })) : [];
  const nextBad = review?.moves.find((m) => m.ply > ply && m.color === userColor && BAD_CLS.includes(m.cls))?.ply;
  const top: Color = orientation === 'w' ? 'b' : 'w';
  const nameOf = (c: Color) => (c === 'w' ? rec.white : rec.black);
  const accOf = (c: Color) => (review ? (c === 'w' ? review.white : review.black).accuracy.toFixed(1) : null);
  const showMoves = () => {
    setView('moves');
    if (ply === 0 && review) jump(stops[0] ?? 1);
  };
  const playFromHere = (m: MoveReview) => nav.go('play', { fen: m.fenBefore, color: m.color });

  const controls = (
    <div className="rv-controls">
      <button className="btn" onClick={() => jump(0)} aria-label="처음">
        <IconFirst />
      </button>
      <button className="btn" onClick={() => jump(ply - 1)} aria-label="이전 수">
        <IconPrev />
      </button>
      <button className={'btn play' + (playing ? ' on' : '')} onClick={playNext} aria-label={playing ? '멈춤' : '다음 짚어볼 수까지 재생'}>
        {playing ? (
          <>
            <IconPause size={20} /> 멈춤
          </>
        ) : ply >= n ? (
          '처음부터'
        ) : (
          <>
            다음 <IconPlayFill size={16} />
          </>
        )}
      </button>
      <button className="btn" onClick={() => jump(ply + 1)} aria-label="다음 수">
        <IconNext />
      </button>
      <button className="btn" onClick={() => jump(n)} aria-label="마지막">
        <IconLast />
      </button>
    </div>
  );

  const analyzeHere = () => {
    const ucis = parsed.moves.map((mm) => mm.lan);
    nav.go('analysis', { fen: parsed.startFen, moves: ucis, ply, color: orientation });
  };

  return (
    <div className={'review-page rv-game ' + (view === 'summary' && review ? 'is-report' : 'is-moves')}>
      <header className="rv-head">
        <button className="icon-btn" onClick={() => nav.go('review', { gameId: null })} aria-label="게임 목록">
          <IconPrev size={22} />
        </button>
        <div className="rv-title">
          <b>게임 리뷰</b>
          <span className="muted tiny">
            {rec.white} vs {rec.black}
            {rec.result !== '*' ? ` · ${rec.result}` : ''}
          </span>
        </div>
        {review && (
          <div className="seg">
            <button className={view === 'summary' ? 'on' : ''} onClick={() => setView('summary')}>
              리포트
            </button>
            <button className={view === 'moves' ? 'on' : ''} onClick={showMoves}>
              수별
            </button>
          </div>
        )}
        <button className="icon-btn desk-only" onClick={analyzeHere} aria-label="분석 보드에서 열기" title="분석 보드">
          <IconAnalysis size={20} />
        </button>
        <button className="icon-btn" onClick={() => void copyText(rec.pgn, 'PGN을 복사했어요')} aria-label="PGN 복사" title="PGN 복사">
          <IconCopy size={19} />
        </button>
        <button className="icon-btn" onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))} aria-label="보드 뒤집기" title="뒤집기">
          <IconFlip size={20} />
        </button>
      </header>

      <div className="game has-evalbar">
        <div className="board-col">
          <div className="player slim">
            <span className={'side-dot ' + top} />
            <span className="player-name">{nameOf(top)}</span>
            {accOf(top) && <span className="acc-chip">{accOf(top)}</span>}
          </div>
          {mode.kind === 'line' && lineData && (
            <div className={'line-banner ' + mode.src}>
              <b>{mode.src === 'reply' ? '이대로 두면' : '최선 진행'}</b>
              <span className="num">
                {mode.idx === 0 ? (mode.src === 'reply' ? `${move?.san} 직후` : '실수 전 장면') : moveLabel(lineData.fens[mode.idx - 1], lineData.sans[mode.idx - 1])}
                <span className="dim">
                  {' '}
                  · {mode.idx}/{lineData.sans.length}
                </span>
              </span>
              <button className="icon-btn" aria-label={mode.auto ? '멈춤' : '재생'} onClick={() => setLine(mode.idx >= lineData.sans.length ? 0 : mode.idx, mode.src, !mode.auto)}>
                {mode.auto ? <IconPause size={18} /> : <IconPlayFill size={18} />}
              </button>
              <button className="icon-btn" aria-label="닫기" onClick={() => setMode({ kind: 'normal' })}>
                <IconClose size={18} />
              </button>
            </div>
          )}
          <div className="board-area">
            <EvalBar score={curEval} orientation={orientation} />
            <Board
              fen={fen}
              orientation={orientation}
              interactive={interactive}
              moveColor={move?.color}
              lastMove={lastMove}
              arrows={arrows}
              badge={badge}
              animate={animate}
              onMove={onRetryMove}
            />
          </div>
          <div className="player slim">
            <span className={'side-dot ' + orientation} />
            <span className="player-name">{nameOf(orientation)}</span>
            {accOf(orientation) && <span className="acc-chip">{accOf(orientation)}</span>}
          </div>
          {review && <MoveStrip review={review} ply={ply} go={jump} />}
        </div>

        <aside className="side">
          {progress && (
            <div className="rv-panel">
              <div className="rv-sec">
                <div className="row between">
                  <b className="small">{progress.verify ? '큰 실수 후보 재확인 중' : '엔진 분석 중'}</b>
                  <span className="muted tiny num">
                    {progress.done}/{progress.total} · 깊이 {progress.verify ?? DEPTH_VALUE[settings.depth]}
                  </span>
                </div>
                <Progress value={progress.done / Math.max(1, progress.total)} />
              </div>
            </div>
          )}
          {error && <div className="error">{error}</div>}
          {review &&
            (view === 'summary' ? (
              <Summary
                rec={rec}
                review={review}
                onStart={showMoves}
                graph={<EvalGraph evals={review.evals} cur={ply} marks={marks} onPick={(p) => (p !== ply && jump(p), setView('moves'))} />}
                onJump={(p) => {
                  jump(p);
                  setView('moves');
                }}
                onChangeUser={changeUserColor}
                onReanalyze={(d) => {
                  engine.cancel(REVIEW_TAG);
                  setReview(null);
                  void runAnalysis(rec, d);
                }}
                onPlay={() => nav.go('play')}
                onPuzzles={() => nav.go('puzzles')}
              />
            ) : (
              <MovesPanel
                review={review}
                ply={ply}
                mode={mode}
                setMode={setMode}
                setLine={setLine}
                go={jump}
                nextBad={nextBad}
                onPlayFrom={playFromHere}
                onAnalyze={analyzeHere}
                controls={controls}
                graph={<EvalGraph evals={review.evals} cur={ply} marks={marks} onPick={(p) => p !== ply && jump(p)} />}
              />
            ))}
        </aside>
      </div>
      <div className="mob-only rv-dock">
        {review && view === 'summary' ? (
          <button className="btn primary big" onClick={showMoves}>
            <IconPlayFill size={18} /> 리뷰 시작
          </button>
        ) : (
          controls
        )}
      </div>
    </div>
  );
}
