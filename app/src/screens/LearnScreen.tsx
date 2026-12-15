// 학습 탭: 강의 목록 / 오프닝 목록 → 각각 플레이어
import { useEffect, useState } from 'react';
import { LESSONS, LESSON_CATS, lessonById } from '../learn/lessons';
import { STUDY_OPENINGS, openingById } from '../learn/openings';
import { getLearn, type LearnState } from '../store/learn';
import LessonPlayer from './learn/LessonPlayer';
import OpeningTrainer from './learn/OpeningTrainer';
import { IconCheck, IconNext } from '../ui/icons';

const FIRST = ['e4', 'd4', 'c4'];

type View = { kind: 'list' } | { kind: 'lesson'; id: string } | { kind: 'opening'; id: string };

export default function LearnScreen() {
  const [tab, setTab] = useState<'lessons' | 'openings'>('lessons');
  const [view, setView] = useState<View>({ kind: 'list' });
  const [state, setState] = useState<LearnState>({ lessons: {}, openings: {} });
  const refresh = () => void getLearn().then(setState);
  useEffect(() => {
    refresh();
  }, [view.kind]);
  // 목록 ↔ 강의 이동 시 맨 위부터
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  if (view.kind === 'lesson') {
    const l = lessonById(view.id)!;
    const i = LESSONS.indexOf(l);
    const next = LESSONS[i + 1];
    return <LessonPlayer key={l.id} lesson={l} onExit={() => setView({ kind: 'list' })} onNextLesson={next ? () => setView({ kind: 'lesson', id: next.id }) : undefined} />;
  }
  if (view.kind === 'opening') {
    const o = openingById(view.id)!;
    return <OpeningTrainer key={o.id} op={o} progress={state.openings[o.id]} onExit={() => setView({ kind: 'list' })} onSaved={refresh} />;
  }

  const doneCount = LESSONS.filter((l) => state.lessons[l.id]?.done).length;
  const nextLesson = LESSONS.find((l) => !state.lessons[l.id]?.done);

  return (
    <div className="review-page">
      <header className="rv-head">
        <div className="rv-title">
          <h1>학습</h1>
        </div>
        <div className="seg">
          <button className={tab === 'lessons' ? 'on' : ''} onClick={() => setTab('lessons')}>
            강의
          </button>
          <button className={tab === 'openings' ? 'on' : ''} onClick={() => setTab('openings')}>
            오프닝
          </button>
        </div>
      </header>

      {tab === 'lessons' ? (
        <div className="learn-wrap">
          {nextLesson && (
            <button className="learn-hero" onClick={() => setView({ kind: 'lesson', id: nextLesson.id })}>
              <span className="muted tiny">{doneCount === 0 ? '여기서 시작' : '이어서 배우기'}</span>
              <b>{nextLesson.title}</b>
              <span className="small muted">{nextLesson.summary}</span>
              <span className="learn-go">
                시작 <IconNext size={16} />
              </span>
            </button>
          )}
          {LESSON_CATS.map((cat) => (
            <section key={cat} className="learn-sec">
              <h3>
                {cat}
                <span className="num"> · {LESSONS.filter((l) => l.cat === cat && state.lessons[l.id]?.done).length}/{LESSONS.filter((l) => l.cat === cat).length}</span>
              </h3>
              <div className="learn-grid">
                {LESSONS.filter((l) => l.cat === cat).map((l) => {
                  const done = state.lessons[l.id]?.done;
                  const no = LESSONS.indexOf(l) + 1;
                  return (
                    <button key={l.id} className={'learn-item' + (done ? ' done' : '')} onClick={() => setView({ kind: 'lesson', id: l.id })}>
                      <span className="learn-mark">{done ? <IconCheck size={16} /> : no}</span>
                      <span className="learn-txt">
                        <b>{l.title}</b>
                        <span className="tiny muted">{l.summary}</span>
                      </span>
                      <span className="tiny dim num">{l.steps.length}단계</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="learn-wrap">
          {(['w', 'b'] as const).map((side) => (
            <section key={side} className="learn-sec">
              <h3>{side === 'w' ? '백으로 두는 오프닝' : '흑으로 두는 수비'}</h3>
              <div className="learn-grid">
                {STUDY_OPENINGS.filter((o) => o.side === side)
                  // 첫 수로 묶음: 1.e4 → 1.d4 → 1.c4
                  .sort((a, b) => FIRST.indexOf(a.line.split(' ')[0]) - FIRST.indexOf(b.line.split(' ')[0]))
                  .map((o) => {
                  const p = state.openings[o.id];
                  const m = p?.mastery ?? 0;
                  return (
                    <button key={o.id} className={'learn-item' + (m >= 100 ? ' done' : '')} onClick={() => setView({ kind: 'opening', id: o.id })}>
                      <span className={'learn-mark side ' + o.side}>{m >= 100 ? <IconCheck size={16} /> : o.eco}</span>
                      <span className="learn-txt">
                        <b>{o.name}</b>
                        <span className="tiny muted">
                          {o.line.split(' ').slice(0, 6).join(' ')} …
                        </span>
                        <span className="mastery">
                          <i style={{ width: `${m}%` }} />
                        </span>
                      </span>
                      <span className="num tiny muted">{m}%</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
