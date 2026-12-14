import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color } from 'chess.js';
import Board, { type Arrow } from '../../chess/Board';
import { listPuzzles, recordPuzzle, type Puzzle } from '../../store/db';
import { engine, isCancel } from '../../engine/stockfish';
import { judgeMove } from '../../review/attempt';
import { formatScore } from '../../review/winprob';
import { describeMove } from '../../review/purpose';
import { formatLine, josa, settledLength, sideName, uciToMove } from '../../chess/util';
import { play, playForSan } from '../../chess/sound';
import { useNav } from '../../nav';
import { TAG_INFO } from '../../review/types';
import { ClsIcon } from '../../ui/widgets';
import { IconArrow, IconBulb, IconRetry } from '../../ui/icons';

const TAG = 'puzzle';

/** 다음 퍼즐: 안 푼 것 → 틀린 것 → 가장 오래전에 푼 것 */
export function pickNext(all: Puzzle[], exclude?: string, rand = Math.random): Puzzle | null {
  const pool = all.filter((p) => p.id !== exclude);
  if (!pool.length) return all[0] ?? null;
  const pick = (arr: Puzzle[]) => arr[Math.floor(rand() * arr.length)];
  const fresh = pool.filter((p) => p.attempts === 0);
  if (fresh.length) return pick(fresh);
  const failed = pool.filter((p) => p.lastResult === 'fail');
  if (failed.length) return pick(failed);
  return [...pool].sort((a, b) => (a.lastTried ?? 0) - (b.lastTried ?? 0))[0];
}

type State =
  | { kind: 'solve' }
  | { kind: 'checking' }
  | { kind: 'ok'; text: string; uci: string }
  | { kind: 'fail'; text: string; uci: string };

export default function MistakePuzzles() {
  const nav = useNav();
  const [all, setAll] = useState<Puzzle[] | null>(null);
  const [cur, setCur] = useState<Puzzle | null>(null);
  const [fen, setFen] = useState('');
  const [state, setState] = useState<State>({ kind: 'solve' });
  const [hint, setHint] = useState(0);
  const [answer, setAnswer] = useState(false);
  const recorded = useRef(false);
  const token = useRef(0); // 퍼즐을 바꿀 때마다 증가 → 이전 퍼즐의 늦은 결과 무시
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    void listPuzzles().then((p) => {
      setAll(p);
      load(pickNext(p));
    });
    return () => {
      token.current++;
      if (timer.current) clearTimeout(timer.current);
      engine.cancel(TAG);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function load(p: Puzzle | null) {
    token.current++;
    if (timer.current) clearTimeout(timer.current);
    engine.cancel(TAG);
    recorded.current = false;
    setCur(p);
    setFen(p?.fen ?? '');
    setState({ kind: 'solve' });
    setHint(0);
    setAnswer(false);
  }

  async function record(ok: boolean) {
    if (!cur || recorded.current) return;
    recorded.current = true;
    setAll(await recordPuzzle(cur.id, ok));
  }

  async function onMove(uci: string) {
    if (!cur) return;
    const my = token.current;
    if (timer.current) clearTimeout(timer.current);
    setState({ kind: 'checking' });
    try {
      const j = await judgeMove(cur.fen, uci, {
        analyze: (f, d) => engine.analyze(f, { depth: d, multipv: 1, tag: TAG, priority: 3 }),
        depth: 12,
        bestUci: cur.bestUci,
      });
      if (!j || my !== token.current) return;
      playForSan(j.san);
      setFen(j.fenAfter);
      const fair = hint === 0 && !answer;
      if (j.ok) {
        play('good');
        setState({ kind: 'ok', uci, text: j.best ? `정답! ${josa(j.san, '이가')} 최선수예요.` : `좋아요! ${j.san}도 최선(${cur.bestSan})만큼 좋은 수예요.` });
        await record(fair);
      } else {
        play('bad');
        setState({ kind: 'fail', uci, text: `${josa(j.san, '은는')} 정답이 아니에요 (평가 ${formatScore(j.scoreAfter)}). 다시 찾아보세요.` });
        await record(false);
        timer.current = setTimeout(() => my === token.current && setFen(cur.fen), 900);
      }
    } catch (e) {
      if (!isCancel(e) && my === token.current) setState({ kind: 'solve' });
    }
  }

  const color: Color = cur ? (new Chess(cur.fen).turn() as Color) : 'w';
  const arrows: Arrow[] = useMemo(() => {
    if (!cur) return [];
    if (answer || hint >= 2) {
      const b = uciToMove(cur.bestUci);
      return [{ from: b.from, to: b.to, color: '#5f9e35' }];
    }
    if (state.kind === 'fail') {
      const u = uciToMove(state.uci);
      return [{ from: u.from, to: u.to, color: '#c2363c' }];
    }
    return [];
  }, [cur, answer, hint, state]);

  if (!all) return <div className="page muted">불러오는 중…</div>;
  const solved = all.filter((p) => p.lastResult === 'ok').length;

  if (!cur)
    return (
      <div className="page">
        <div className="page-head">
          <div>
            <h1 className="page-title">내 실수 퍼즐</h1>
            <p className="page-sub">리뷰에서 나온 실수·블런더·놓침 장면이 자동으로 퍼즐이 돼요.</p>
          </div>
        </div>
        <div className="card empty">
          <h3>아직 퍼즐이 없어요</h3>
          <p className="muted">봇과 대국하거나 chess.com 게임을 불러와 리뷰하면 여기에 쌓여요.</p>
          <div className="row">
            <button className="btn primary" onClick={() => nav.go('play')}>
              봇과 대국
            </button>
            <button className="btn" onClick={() => nav.go('review')}>
              게임 불러오기
            </button>
          </div>
        </div>
      </div>
    );

  const interactive = state.kind === 'solve' || (state.kind === 'fail' && fen === cur.fen);
  return (
    <div className="game">
      <div className="board-col">
        <div className="player">
          <span className={'side-dot ' + color} />
          <span className="player-name">{sideName(color)} 차례 · 최선수를 찾으세요</span>
        </div>
        <Board
          fen={fen}
          orientation={color}
          interactive={interactive}
          moveColor={color}
          arrows={arrows}
          highlight={hint >= 1 && state.kind !== 'ok' ? [cur.bestUci.slice(0, 2)] : []}
          onMove={(u) => void onMove(u)}
        />
      </div>
      <aside className="side">
        <div className="card m-second">
          <div className="row between">
            <h3 style={{ margin: 0 }}>내 실수 퍼즐</h3>
            <span className="muted small">
              해결 <span className="num">{solved}/{all.length}</span>
            </span>
          </div>
          <div className="explain-head" style={{ marginTop: 12 }}>
            <ClsIcon cls={cur.cls} size={28} />
            <div>
              <b>실제 게임: {cur.title}</b>
              <div className="muted tiny">{cur.tags.map((t) => TAG_INFO[t].ko).join(' · ')}</div>
            </div>
          </div>
        </div>
        <div className="explain m-first">
          {state.kind === 'solve' && <p>이 장면에서 실제로는 실수했어요. 이번엔 가장 좋은 수를 찾아 두세요.</p>}
          {state.kind === 'checking' && <p className="muted">엔진이 확인하는 중…</p>}
          {state.kind === 'ok' && <p className="ok-text">{state.text}</p>}
          {state.kind === 'fail' && (
            <p className="bad-text">
              {state.text}
              {cur.tags[0] && <span className="muted small"> 힌트: {TAG_INFO[cur.tags[0]].tip}</span>}
            </p>
          )}
          {(answer || state.kind === 'ok') && cur.line.length > 0 && (
            <div className="best">
              <span className="best-tag">정답 라인</span>
              <div className="line">{formatLine(cur.fen, cur.line.slice(0, 6))}</div>
              {(() => {
                // 정답 첫 수가 하는 일
                const c = new Chess(cur.fen);
                const ucis: string[] = [];
                for (const sn of cur.line.slice(0, 8)) {
                  try {
                    const m = c.move(sn);
                    ucis.push(m.lan);
                  } catch {
                    break;
                  }
                }
                const why = ucis.length ? describeMove(cur.fen, ucis, settledLength(cur.line)).text : '';
                return why && !/더 좋은 자리/.test(why) ? (
                  <p className="small muted" style={{ marginTop: 4 }}>
                    {cur.bestSan}: {why}
                  </p>
                ) : null;
              })()}
            </div>
          )}
          <div className="row wrap">
            {state.kind !== 'ok' && (
              <>
                <button className="btn sm" onClick={() => setHint((h) => Math.min(2, h + 1))} disabled={hint >= 2}>
                  <IconBulb size={16} /> 힌트{hint > 0 ? ` ${hint}/2` : ''}
                </button>
                <button
                  className="btn sm"
                  onClick={() => {
                    setAnswer(true);
                    void record(false);
                  }}
                >
                  정답 보기
                </button>
              </>
            )}
            {(state.kind === 'fail' || state.kind === 'ok') && (
              <button
                className="btn sm"
                onClick={() => {
                  setFen(cur.fen);
                  setState({ kind: 'solve' });
                }}
              >
                <IconRetry size={16} /> 다시 풀기
              </button>
            )}
            <button className="btn sm primary" onClick={() => load(pickNext(all, cur.id))}>
              다음 퍼즐 <IconArrow size={16} />
            </button>
          </div>
          <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => nav.go('review', { gameId: cur.gameId, ply: cur.ply })}>
            실제 게임 리뷰에서 보기
          </button>
        </div>
      </aside>
    </div>
  );
}
