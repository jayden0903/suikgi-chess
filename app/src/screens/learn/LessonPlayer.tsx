// 강의 플레이어: 설명 → 보드에서 직접 두는 과제, 실습은 엔진 상대
import { useEffect, useRef, useState } from 'react';
import { Chess, type Color } from 'chess.js';
import Board, { type Arrow } from '../../chess/Board';
import { tryMove, uciToMove } from '../../chess/util';
import { play, playForSan } from '../../chess/sound';
import { engine, isCancel } from '../../engine/stockfish';
import { stepFen, type Lesson } from '../../learn/lessons';
import { completeLesson } from '../../store/learn';
import { IconCheck, IconNext, IconPlayFill, IconPrev, IconRetry } from '../../ui/icons';

type Phase = 'read' | 'task' | 'wait' | 'done' | 'failed';
const TAG = 'learn';

export default function LessonPlayer({ lesson, onExit, onNextLesson }: { lesson: Lesson; onExit: () => void; onNextLesson?: () => void }) {
  const [idx, setIdx] = useState(0);
  const step = lesson.steps[idx];
  const start = stepFen(step);
  const [fen, setFen] = useState(start);
  const [last, setLast] = useState<[string, string] | null>(lesson.steps[0].last ?? null);
  const [phase, setPhase] = useState<Phase>(lesson.steps[0].task ? 'task' : 'read');
  const [msg, setMsg] = useState('');
  const [wrong, setWrong] = useState<string | null>(null);
  const [showAns, setShowAns] = useState(false);
  const [practiceMoves, setPracticeMoves] = useState(0);
  const [finished, setFinished] = useState(false);
  const token = useRef(0);

  const orientation: Color = (start.split(' ')[1] as Color) ?? 'w';

  function reset(i = idx) {
    setFollowing(false);
    token.current++;
    engine.cancel(TAG);
    const s = lesson.steps[i];
    setFen(stepFen(s));
    setLast(s.last ?? null);
    setPhase(s.task ? 'task' : 'read');
    setMsg('');
    setWrong(null);
    setShowAns(false);
    setPracticeMoves(0);
  }

  // 단계 이동은 같은 렌더에서 상태를 맞춤(효과로 미루면 잠깐 보드가 잠김)
  function goTo(i: number) {
    setIdx(i);
    reset(i);
  }
  useEffect(
    () => () => {
      token.current++;
      engine.cancel(TAG);
    },
    [],
  );

  function success(text: string, solvedFen?: string, solvedLast?: [string, string]) {
    if (solvedFen) solvedRef.current = { fen: solvedFen, last: solvedLast ?? null };
    play('good');
    setPhase('done');
    setMsg(text);
    setWrong(null);
  }

  function failMove(uci: string, before: string, text: string) {
    play('bad');
    setWrong(uci);
    setMsg(text);
    setPhase('wait');
    const my = token.current;
    setTimeout(() => {
      if (my !== token.current) return;
      setFen(before);
      setLast(step.last ?? null);
      setPhase('task');
    }, 800);
  }

  async function onMove(uci: string) {
    const t = step.task;
    if (!t || phase !== 'task') return;
    const before = fen;
    const c = new Chess(fen);
    const m = tryMove(c, uci);
    if (!m) return;
    playForSan(m.san);
    setFen(c.fen());
    setLast([m.from, m.to]);
    if (t.kind === 'move') {
      if (t.answers.includes(uci)) success(t.success, c.fen(), [m.from, m.to]);
      else failMove(uci, before, t.hint ?? '다른 수를 찾아보세요.');
    } else if (t.kind === 'mate') {
      if (c.isCheckmate()) success(t.success);
      else failMove(uci, before, c.inCheck() ? '체크지만 메이트는 아니에요. 킹이 피할 칸이 있어요.' : t.hint ?? '메이트가 아니에요. 체크가 되는 수부터 살펴보세요.');
    } else if (t.kind === 'check') {
      if (c.inCheck()) success(t.success);
      else failMove(uci, before, '체크가 아니에요. 킹을 직접 공격해 보세요.');
    } else {
      // 실습: 엔진이 최선으로 수비
      const n = practiceMoves + 1;
      setPracticeMoves(n);
      if (c.isCheckmate()) return success(t.success);
      if (c.isGameOver()) {
        play('bad');
        setPhase('failed');
        setMsg(c.isStalemate() ? '스테일메이트(무승부)예요. 상대 킹에게 갈 칸을 남겨 두세요.' : '무승부가 됐어요. 다시 해 보세요.');
        return;
      }
      if (n >= t.maxMoves) {
        play('bad');
        setPhase('failed');
        setMsg(`${t.maxMoves}수 안에 메이트하지 못했어요. 다시 해 보세요.`);
        return;
      }
      setPhase('wait');
      const my = token.current;
      try {
        const r = await engine.analyze(c.fen(), { movetime: 300, tag: TAG, priority: 4 });
        if (my !== token.current || !r.bestmove) return;
        const m2 = tryMove(c, r.bestmove);
        if (m2) playForSan(m2.san);
        setFen(c.fen());
        if (m2) setLast([m2.from, m2.to]);
        setPhase('task');
      } catch (e) {
        if (!isCancel(e)) console.error(e);
      }
    }
  }

  /** 성공 뒤 이어지는 수순을 정답 직후 국면부터 재생(다시 눌러도 처음부터) */
  const solvedRef = useRef<{ fen: string; last: [string, string] | null } | null>(null);
  const [following, setFollowing] = useState(false);
  function playFollow() {
    if (!step.follow?.length || following || !solvedRef.current) return;
    const my = ++token.current;
    let f = solvedRef.current.fen;
    setFen(f);
    setLast(solvedRef.current.last);
    setFollowing(true);
    setTimeout(() => my === token.current && setFollowing(false), 250 + step.follow.length * 750);
    step.follow.forEach((u, i) =>
      setTimeout(() => {
        if (my !== token.current) return;
        const c = new Chess(f);
        const m = tryMove(c, u);
        if (!m) return;
        f = c.fen();
        playForSan(m.san);
        setFen(f);
        setLast([m.from, m.to]);
      }, 250 + i * 750),
    );
  }

  function playDemo() {
    if (!step.demo) return;
    reset();
    const my = token.current;
    let f = stepFen(step);
    step.demo.forEach((u, i) =>
      setTimeout(() => {
        if (my !== token.current) return;
        const c = new Chess(f);
        const m = tryMove(c, u);
        if (!m) return;
        f = c.fen();
        playForSan(m.san);
        setFen(f);
        setLast([m.from, m.to]);
        if (i === step.demo!.length - 1) setMsg(c.isStalemate() ? '스테일메이트 — 흑은 체크가 아닌데 둘 수가 없어요.' : '');
      }, 400 + i * 800),
    );
  }

  /** 정답 화살표 */
  function answerArrow(): Arrow | null {
    const t = step.task;
    if (!t) return null;
    if (t.kind === 'move') return { ...uciToMove(t.answers[0]), color: '#5fa040' };
    const c = new Chess(start);
    const want = t.kind === 'mate' ? (s: string) => s.endsWith('#') : t.kind === 'check' ? (s: string) => /[+#]$/.test(s) : () => false;
    const m = c.moves({ verbose: true }).find((x) => want(x.san));
    return m ? { from: m.from, to: m.to, color: '#5fa040' } : null;
  }

  async function nextStep() {
    if (idx < lesson.steps.length - 1) goTo(idx + 1);
    else {
      await completeLesson(lesson.id);
      setFinished(true);
      play('end');
    }
  }

  const t = step.task;
  const canNext = !t || phase === 'done';
  const arrows: Arrow[] = [...(step.arrows ?? []).map(([a, b]) => ({ from: a, to: b, color: '#4f8fd8' }))];
  if (wrong) arrows.push({ ...uciToMove(wrong), color: '#d7413b' });
  if (showAns) {
    const a = answerArrow();
    if (a) arrows.push(a);
  }

  return (
    <div className="review-page">
      <header className="rv-head">
        <button className="icon-btn" onClick={onExit} aria-label="강의 목록">
          <IconPrev size={22} />
        </button>
        <div className="rv-title">
          <b>{lesson.title}</b>
          <span className="muted tiny">
            {lesson.cat} · {idx + 1}/{lesson.steps.length}
          </span>
        </div>
      </header>
      <div className="game">
        <div className="board-col">
          <div className="player slim">
            <span className={'side-dot ' + (fen.split(' ')[1] as Color)} />
            <span className="player-name">{t ? (phase === 'done' ? '완료' : fen.split(' ')[1] === 'w' ? '백 차례' : '흑 차례') : '설명'}</span>
            {t?.kind === 'practice' && <span className="acc-chip">{`${practiceMoves}/${t.maxMoves}수`}</span>}
          </div>
          <Board
            fen={fen}
            orientation={orientation}
            interactive={phase === 'task'}
            lastMove={last}
            arrows={arrows}
            highlight={step.marks ?? []}
            onMove={(u) => void onMove(u)}
          />
        </div>
        <aside className="side">
          <div className="rv-panel m-first">
            {finished ? (
              <div className="rv-sec stack" style={{ gap: 8 }}>
                <b className="ok-text" style={{ fontSize: 18 }}>
                  <IconCheck size={20} /> 강의 완료
                </b>
                <p className="small">{lesson.title}의 모든 단계를 마쳤어요.</p>
              </div>
            ) : (
              <>
                <div className="lesson-steps">
                  {lesson.steps.map((_, i) => (
                    <i key={i} className={i < idx ? 'done' : i === idx ? 'cur' : ''} />
                  ))}
                </div>
                <div className="rv-sec stack" style={{ gap: 10 }}>
                  <p className="lesson-text">{step.text}</p>
                  {t && (
                    <div className={'task-box' + (phase === 'done' ? ' ok' : phase === 'failed' || wrong ? ' bad' : '')}>
                      <b>{phase === 'done' ? '정답!' : t.prompt}</b>
                      {msg && <span>{msg}</span>}
                    </div>
                  )}
                  {!t && msg && <p className="small muted">{msg}</p>}
                </div>
                <div className="rv-sec rv-actions">
                  {phase === 'done' && step.follow?.length ? (
                    <button className="btn sm" onClick={playFollow} disabled={following}>
                      <IconPlayFill size={14} /> 이어서 보기
                    </button>
                  ) : null}
                  {step.demo && (
                    <button className="btn sm" onClick={playDemo}>
                      <IconPlayFill size={14} /> 보여주기
                    </button>
                  )}
                  {t && phase !== 'done' && t.kind !== 'practice' && (
                    <button className="btn sm" onClick={() => setShowAns(true)} disabled={showAns}>
                      정답 보기
                    </button>
                  )}
                  {t && (phase === 'done' || phase === 'failed' || t.kind === 'practice') && (
                    <button className="btn sm" onClick={() => reset()}>
                      <IconRetry size={15} /> 다시
                    </button>
                  )}
                  {idx > 0 && (
                    <button className="btn sm" onClick={() => goTo(idx - 1)}>
                      <IconPrev size={15} /> 이전
                    </button>
                  )}
                </div>
              </>
            )}
            {finished ? (
              <div className="rv-sec rv-actions">
                <button className="btn sm" onClick={onExit}>
                  목록으로
                </button>
                {onNextLesson && (
                  <button className="btn sm primary" onClick={onNextLesson}>
                    다음 강의 <IconNext size={15} />
                  </button>
                )}
              </div>
            ) : (
              <button className="btn primary next-btn" onClick={() => void nextStep()} disabled={!canNext}>
                {idx < lesson.steps.length - 1 ? (
                  <>
                    다음 <IconPlayFill size={16} />
                  </>
                ) : (
                  '강의 마치기'
                )}
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
