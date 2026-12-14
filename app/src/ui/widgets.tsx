import type { Color } from 'chess.js';
import type { Score } from '../engine/stockfish';
import { CLS_INFO, type Cls } from '../review/types';
import { evalBarRatio, formatScore, winWhite } from '../review/winprob';

export function ClsIcon({ cls, size = 18 }: { cls: Cls; size?: number }) {
  const i = CLS_INFO[cls];
  return (
    <span className="cls-icon" style={{ background: i.color, width: size, height: size, fontSize: size * 0.5 }} title={i.ko} aria-label={i.ko}>
      {i.sym}
    </span>
  );
}

/** 세로 평가 막대(보드 옆) */
export function EvalBar({ score, orientation }: { score?: Score; orientation: Color }) {
  const r = evalBarRatio(score);
  const label = score ? formatScore(score).replace('+', '') : '';
  return (
    <div className={'evalbar' + (orientation === 'b' ? ' flipped' : '')} aria-label={`평가 ${label}`}>
      <div className="evalbar-white" style={{ height: `${r * 100}%` }} />
      <span className={'evalbar-label ' + (r >= 0.5 ? 'on-white' : 'on-black')}>{label}</span>
    </div>
  );
}

/** 게임 우세 그래프(백 기대 점수). 누르거나 끌어서 이동 */
export function EvalGraph(p: { evals: Score[]; cur: number; marks: { ply: number; cls: Cls }[]; onPick: (ply: number) => void }) {
  const W = 600;
  const H = 120;
  const n = Math.max(1, p.evals.length - 1);
  const pts = p.evals.map((s, i) => [(i / n) * W, H - winWhite(s) * H] as const);
  const area = `M0,${H} ` + pts.map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`).join(' ') + ` L${W},${H} Z`;
  const pick = (clientX: number, el: SVGSVGElement) => {
    const r = el.getBoundingClientRect();
    p.onPick(Math.max(0, Math.min(n, Math.round(((clientX - r.left) / r.width) * n))));
  };
  return (
    <svg
      className="graph"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      role="slider"
      aria-label="게임 우세 그래프"
      aria-valuenow={p.cur}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        pick(e.clientX, e.currentTarget);
      }}
      onPointerMove={(e) => e.buttons && pick(e.clientX, e.currentTarget)}
    >
      <rect width={W} height={H} fill="#2b2520" />
      <path d={area} fill="#f5efe6" />
      <line x1="0" y1={H / 2} x2={W} y2={H / 2} stroke="#9b8f80" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
      <line x1={(p.cur / n) * W} y1="0" x2={(p.cur / n) * W} y2={H} stroke="#e8914a" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      {p.marks.map((m) => {
        const [x, y] = pts[m.ply] ?? [0, 0];
        return <circle key={m.ply} cx={x} cy={y} r="5.5" fill={CLS_INFO[m.cls].color} stroke="#fff" strokeWidth="1.5" />;
      })}
    </svg>
  );
}

export function Progress({ value }: { value: number }) {
  return (
    <div className="progress" role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${Math.round(value * 100)}%` }} />
    </div>
  );
}
