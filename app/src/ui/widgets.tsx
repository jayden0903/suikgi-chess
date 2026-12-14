import type { Color } from 'chess.js';
import type { Score } from '../engine/stockfish';
import { CLS_INFO, type Cls } from '../review/types';
import { evalBarRatio, formatScore, winWhite } from '../review/winprob';

/** 분류 아이콘: 색 원판 위 흰 글리프(직접 그린 SVG) */
export function ClsIcon({ cls, size = 18 }: { cls: Cls; size?: number }) {
  const i = CLS_INFO[cls];
  const txt = (t: string, fs = 13) => (
    <text x="12" y="12.5" textAnchor="middle" dominantBaseline="central" fontSize={fs} fontWeight="900" fill="#fff" fontFamily="-apple-system,system-ui,sans-serif" letterSpacing="-1">
      {t}
    </text>
  );
  const glyph: Record<Cls, React.ReactNode> = {
    brilliant: txt('!!', 12),
    great: txt('!', 15),
    best: <path d="M12 5.2l2.05 4.15 4.58.67-3.32 3.23.79 4.56L12 15.65l-4.1 2.16.79-4.56-3.32-3.23 4.58-.67z" fill="#fff" />,
    excellent: <path d="M8.2 11.2v6.6H6.4v-6.6zm1.6 6.6V11l2.6-4.2c.8.1 1.3.8 1.1 1.6l-.5 2.4h3.4c.9 0 1.5.8 1.3 1.6l-1 4.5c-.2.6-.7.9-1.3.9z" fill="#fff" />,
    good: <path d="M7 12.4l3.2 3.1L17.2 8.6" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />,
    book: (
      <g fill="none" stroke="#fff" strokeWidth="1.7" strokeLinejoin="round">
        <path d="M5.6 7.6c2.2-.9 4.3-.8 6.4.6 2.1-1.4 4.2-1.5 6.4-.6v8.8c-2.2-.9-4.3-.8-6.4.6-2.1-1.4-4.2-1.5-6.4-.6z" />
        <path d="M12 8.2v8.8" />
      </g>
    ),
    inaccuracy: txt('?!', 11.5),
    mistake: txt('?', 15),
    miss: <path d="M8.4 8.4l7.2 7.2M15.6 8.4l-7.2 7.2" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />,
    blunder: txt('??', 12),
  };
  return (
    <svg className="cls-icon" width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={i.ko}>
      <circle cx="12" cy="12" r="12" fill={i.color} />
      {glyph[cls]}
    </svg>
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
