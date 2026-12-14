import { useLayoutEffect, useMemo, useRef, useState, useEffect, type PointerEvent as RPointerEvent } from 'react';
import { Chess, type Color, type Square, type PieceSymbol } from 'chess.js';
import { BOARD_THEMES, useSettings } from '../store/settings';
import type { Cls } from '../review/types';
import { ClsIcon } from '../ui/widgets';
import { kingSquare } from './util';

export interface Arrow {
  from: string;
  to: string;
  color: string;
}

export interface BoardProps {
  fen: string;
  orientation: Color;
  interactive?: boolean;
  /** 사용자가 움직일 수 있는 색(기본: 둘 차례) */
  moveColor?: Color;
  lastMove?: [string, string] | null;
  arrows?: Arrow[];
  badge?: { square: string; cls: Cls } | null;
  highlight?: string[];
  /** fen이 바뀔 때 lastMove를 미끄러지듯 보여줄지(뒤로 가기 등에서는 false) */
  animate?: boolean;
  onMove?: (uci: string) => void;
  /** 상대 차례에 정해 둔 수(미리 두기). onPremove가 있으면 상대 차례에도 내 기물(moveColor)을 움직여 예약 */
  premove?: string | null;
  onPremove?: (uci: string | null) => void;
}

/**
 * 미리 두기 후보 칸: 상대 수에 따라 길이 열리거나 잡을 기물이 생길 수 있으므로
 * 다른 기물은 무시하고 기물의 움직임 모양만으로 계산(lichess와 같은 방식). 실제 합법 여부는 둘 때 확인.
 */
export function premoveTargets(chess: Chess, from: Square, color: Color): Square[] {
  const p = chess.get(from);
  if (!p || p.color !== color) return [];
  const f = FILES.indexOf(from[0]);
  const r = parseInt(from[1], 10) - 1;
  const out: Square[] = [];
  const add = (df: number, dr: number) => {
    const nf = f + df,
      nr = r + dr;
    if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) out.push(sqName(nf, nr));
  };
  const ray = (df: number, dr: number) => {
    for (let k = 1; k < 8; k++) add(df * k, dr * k);
  };
  if (p.type === 'p') {
    const dir = color === 'w' ? 1 : -1;
    add(0, dir);
    if (r === (color === 'w' ? 1 : 6)) add(0, 2 * dir);
    add(-1, dir);
    add(1, dir);
  } else if (p.type === 'n') {
    for (const [a, b] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) add(a, b);
  } else if (p.type === 'k') {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) add(a, b);
    const home = color === 'w' ? 'e1' : 'e8';
    if (from === home) {
      const rights = chess.getCastlingRights(color);
      if (rights.k) add(2, 0);
      if (rights.q) add(-2, 0);
    }
  } else {
    if (p.type !== 'b') [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => ray(a, b));
    if (p.type !== 'r') [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => ray(a, b));
  }
  // 내 기물이 있는 칸은 그 기물이 잡히면 갈 수 있으므로 제외하지 않음(lichess와 같음)
  return out;
}

const FILES = 'abcdefgh';
const BASE = import.meta.env.BASE_URL;

export function pieceUrl(color: Color, type: PieceSymbol) {
  return `${BASE}pieces/${color}${type.toUpperCase()}.svg`;
}

function sqName(file: number, rank: number): Square {
  return (FILES[file] + (rank + 1)) as Square;
}

/** 칸 → 화면 격자 좌표 */
function toGrid(sq: string, orientation: Color) {
  const file = FILES.indexOf(sq[0]);
  const rank = parseInt(sq[1], 10) - 1;
  return { fx: orientation === 'w' ? file : 7 - file, fy: orientation === 'w' ? 7 - rank : rank };
}

interface Drag {
  from: Square;
  sx: number; // 처음 닿은 위치(드래그 판정 기준)
  sy: number;
  x: number;
  y: number;
  moved: boolean;
  wasSelected: boolean;
}

export default function Board(props: BoardProps) {
  const { fen, orientation, interactive = false, lastMove, arrows = [], badge, highlight = [], animate = true, onMove } = props;
  const settings = useSettings();
  const theme = BOARD_THEMES[settings.boardTheme];
  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);
  const turn = chess.turn();
  const movable = interactive && (props.moveColor ?? turn) === turn;
  // 미리 두기: 상대 차례에 내 기물로 수를 예약
  const pmode = interactive && !!props.onPremove && !!props.moveColor && props.moveColor !== turn;
  const actor: Color = pmode ? props.moveColor! : turn;
  const canAct = movable || pmode;
  const premove = props.premove ?? null;

  const [selected, setSelected] = useState<Square | null>(null);
  // 드래그 상태: ref가 진짜 값(빠른 연속 이벤트에서도 최신), state는 고스트 그리기용
  const dragRef = useRef<Drag | null>(null);
  const [drag, setDragState] = useState<Drag | null>(null);
  const setDrag = (d: Drag | null) => {
    dragRef.current = d;
    setDragState(d);
  };
  const [promo, setPromo] = useState<{ from: Square; to: Square } | null>(null);
  const [anim, setAnim] = useState<{ to: string; dx: number; dy: number; id: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  // 사용자 표시(우클릭): 화살표·동그라미
  const [marks, setMarks] = useState<{ arrows: Arrow[]; circles: string[] }>({ arrows: [], circles: [] });
  const drawFrom = useRef<Square | null>(null);
  const prevFen = useRef(fen);
  const droppedByDrag = useRef(false);

  // 새 포지션: 선택 해제 + 이동 애니메이션
  useLayoutEffect(() => {
    if (prevFen.current === fen) return;
    prevFen.current = fen;
    // 내 기물을 잡고 있던 중이면(미리 두기 중 상대가 둠) 선택·드래그를 유지해 그대로 둘 수 있게
    const own = props.moveColor;
    const keep = (sq: Square | null | undefined) => !!sq && !!own && chess.get(sq)?.color === own;
    setSelected((s) => (keep(s) ? s : null));
    if (!keep(dragRef.current?.from)) setDrag(null);
    setPromo(null);
    setMarks({ arrows: [], circles: [] });
    const skip = droppedByDrag.current;
    droppedByDrag.current = false;
    if (!animate || skip || !lastMove) {
      setAnim(null);
      return;
    }
    const a = toGrid(lastMove[0], orientation);
    const b = toGrid(lastMove[1], orientation);
    setAnim((p) => ({ to: lastMove[1], dx: (a.fx - b.fx) * 100, dy: (a.fy - b.fy) * 100, id: (p?.id ?? 0) + 1 }));
  }, [fen, animate, lastMove, orientation]);

  useEffect(() => {
    if (!interactive) setSelected(null);
  }, [interactive]);

  const targets = useMemo(() => {
    if (selected && pmode) return premoveTargets(chess, selected, actor).map((to) => ({ to, capture: !!chess.get(to) }));
    if (!selected || !movable) return [] as { to: Square; capture: boolean }[];
    const seen = new Set<string>();
    return chess
      .moves({ square: selected, verbose: true })
      .filter((m) => (seen.has(m.to) ? false : (seen.add(m.to), true)))
      .map((m) => ({ to: m.to, capture: !!m.captured }));
  }, [selected, movable, pmode, actor, chess]);

  const checkSq = chess.inCheck() ? kingSquare(chess, turn) : null;

  function squareAt(clientX: number, clientY: number): Square | null {
    const el = ref.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const fx = Math.floor(((clientX - r.left) / r.width) * 8);
    const fy = Math.floor(((clientY - r.top) / r.height) * 8);
    if (fx < 0 || fx > 7 || fy < 0 || fy > 7) return null;
    return sqName(orientation === 'w' ? fx : 7 - fx, orientation === 'w' ? 7 - fy : fy);
  }

  function relPos(clientX: number, clientY: number) {
    const r = ref.current!.getBoundingClientRect();
    return { x: clientX - r.left, y: clientY - r.top };
  }

  function attempt(from: Square, to: Square, byDrag: boolean): boolean {
    if (pmode) {
      if (!premoveTargets(chess, from, actor).includes(to)) return false;
      const p = chess.get(from);
      const promo = p?.type === 'p' && (to[1] === '8' || to[1] === '1') ? 'q' : '';
      setSelected(null);
      props.onPremove?.(from + to + promo);
      return true;
    }
    const legal = chess.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (!legal.length) return false;
    if (legal.some((m) => m.promotion)) {
      setPromo({ from, to });
      droppedByDrag.current = byDrag;
      return true;
    }
    setSelected(null);
    droppedByDrag.current = byDrag;
    onMove?.(from + to);
    return true;
  }

  function onPointerDown(e: RPointerEvent<HTMLDivElement>) {
    if (promo) return;
    const sq = squareAt(e.clientX, e.clientY);
    if (!sq) return;
    if (e.button === 2) {
      // 우클릭: 예약한 미리 두기 취소(없으면 화살표 그리기)
      if (premove) {
        props.onPremove?.(null);
        setSelected(null);
        return;
      }
      drawFrom.current = sq;
      return;
    }
    if (e.button > 0) return;
    if (marks.arrows.length || marks.circles.length) setMarks({ arrows: [], circles: [] });
    if (canAct && selected && sq !== selected && targets.some((t) => t.to === sq)) {
      attempt(selected, sq, false);
      return;
    }
    const p = chess.get(sq);
    if (canAct && p && p.color === actor) {
      setSelected(sq);
      const { x, y } = relPos(e.clientX, e.clientY);
      setDrag({ from: sq, sx: x, sy: y, x, y, moved: false, wasSelected: selected === sq });
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } else {
      setSelected(null);
      if (premove) props.onPremove?.(null); // 빈 곳을 누르면 미리 두기 취소
    }
  }

  function onPointerMove(e: RPointerEvent<HTMLDivElement>) {
    const d = dragRef.current;
    if (!d) return;
    const { x, y } = relPos(e.clientX, e.clientY);
    // 처음 닿은 위치에서 4px 넘게 움직이면 드래그(직전 이벤트 기준이면 천천히 끌 때 영영 드래그가 안 됨)
    const moved = d.moved || Math.hypot(x - d.sx, y - d.sy) > 4;
    if (!moved) {
      dragRef.current = { ...d, x, y };
      return;
    }
    setDrag({ ...d, x, y, moved });
  }

  function onPointerUp(e: RPointerEvent<HTMLDivElement>) {
    if (e.button === 2 && drawFrom.current) {
      const from = drawFrom.current;
      drawFrom.current = null;
      const to = squareAt(e.clientX, e.clientY);
      if (!to) return;
      setMarks((m) => {
        if (to === from) {
          const has = m.circles.includes(to);
          return { ...m, circles: has ? m.circles.filter((c) => c !== to) : [...m.circles, to] };
        }
        const has = m.arrows.some((a) => a.from === from && a.to === to);
        return {
          ...m,
          arrows: has ? m.arrows.filter((a) => !(a.from === from && a.to === to)) : [...m.arrows, { from, to, color: '#e9a23b' }],
        };
      });
      return;
    }
    const d = dragRef.current;
    if (!d) return;
    const sq = squareAt(e.clientX, e.clientY);
    setDrag(null);
    // 다른 칸에서 손을 떼면 이동 거리와 상관없이 수로 처리
    if (sq && sq !== d.from) {
      attempt(d.from, sq, d.moved);
      return;
    }
    if (!d.moved && d.wasSelected) setSelected(null);
  }

  const squares = [];
  for (let fy = 0; fy < 8; fy++) {
    for (let fx = 0; fx < 8; fx++) {
      const file = orientation === 'w' ? fx : 7 - fx;
      const rank = orientation === 'w' ? 7 - fy : fy;
      const sq = sqName(file, rank);
      const light = (file + rank) % 2 === 1;
      const p = chess.get(sq);
      const isLast = lastMove && (lastMove[0] === sq || lastMove[1] === sq);
      const t = targets.find((x) => x.to === sq);
      const ghosted = drag?.moved && drag.from === sq;
      const sliding = anim && anim.to === sq;
      squares.push(
        <div key={sq} className={'sq' + (light ? ' l' : ' d')} data-square={sq}>
          {isLast && <div className="sq-last" />}
          {highlight.includes(sq) && <div className="sq-hint" />}
          {selected === sq && <div className="sq-sel" />}
          {premove && (premove.slice(0, 2) === sq || premove.slice(2, 4) === sq) && <div className="sq-pre" />}
          {checkSq === sq && <div className="sq-check" />}
          {settings.coords && fx === 0 && <span className="coord coord-rank">{rank + 1}</span>}
          {settings.coords && fy === 7 && <span className="coord coord-file">{FILES[file]}</span>}
          {p && (
            <img
              key={sliding ? `a${anim.id}` : 's'}
              className={'piece' + (sliding ? ' slide' : '')}
              src={pieceUrl(p.color, p.type)}
              alt=""
              draggable={false}
              style={{
                ...(ghosted ? { opacity: 0.25 } : null),
                ...(sliding ? { ['--dx' as string]: `${anim.dx}%`, ['--dy' as string]: `${anim.dy}%` } : null),
              }}
            />
          )}
          {t && <div className={t.capture ? 'sq-capture' : 'sq-dot'} />}
        </div>,
      );
    }
  }

  const center = (s: string) => {
    const g = toGrid(s, orientation);
    return { x: g.fx * 100 + 50, y: g.fy * 100 + 50, ...g };
  };
  const dragPiece = drag?.moved ? chess.get(drag.from) : null;

  return (
    <div className="board-wrap">
      <div
        ref={ref}
        className={'board' + (canAct ? ' movable' : '')}
        style={{ ['--light' as string]: theme.light, ['--dark' as string]: theme.dark }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => setDrag(null)}
        onContextMenu={(e) => e.preventDefault()}
      >
        {squares}
        {(arrows.length > 0 || marks.arrows.length > 0 || marks.circles.length > 0) && (
          <svg className="arrows" viewBox="0 0 800 800" aria-hidden>
            {marks.circles.map((sq) => {
              const c = center(sq);
              return <circle key={'c' + sq} cx={c.x} cy={c.y} r={44} fill="none" stroke="#e9a23b" strokeWidth={8} opacity={0.9} />;
            })}
            {[...arrows, ...marks.arrows].map((a, i) => {
              const s = center(a.from);
              const t = center(a.to);
              const len = Math.hypot(t.x - s.x, t.y - s.y) || 1;
              const ux = (t.x - s.x) / len;
              const uy = (t.y - s.y) / len;
              const head = 36;
              const ex = t.x - ux * head;
              const ey = t.y - uy * head;
              const px = -uy * 27;
              const py = ux * 27;
              return (
                <g key={i} opacity={0.85}>
                  <line x1={s.x + ux * 16} y1={s.y + uy * 16} x2={ex} y2={ey} stroke={a.color} strokeWidth={17} strokeLinecap="round" />
                  <polygon points={`${t.x - ux * 2},${t.y - uy * 2} ${ex + px},${ey + py} ${ex - px},${ey - py}`} fill={a.color} />
                </g>
              );
            })}
          </svg>
        )}
        {badge && settings.showBadgesOnBoard && (() => {
          const c = center(badge.square);
          return (
            <div
              key={badge.square + badge.cls}
              className="board-badge"
              style={{ left: `${(c.fx + (c.fx === 7 ? 0.62 : 0.76)) * 12.5}%`, top: `${(c.fy - (c.fy === 0 ? -0.02 : 0.2)) * 12.5}%` }}
            >
              <ClsIcon cls={badge.cls} size={64} />
            </div>
          );
        })()}
        {dragPiece && drag && (
          <img className="piece drag-ghost" src={pieceUrl(dragPiece.color, dragPiece.type)} alt="" draggable={false} style={{ left: drag.x, top: drag.y }} />
        )}
        {promo && (
          <div className="promo-overlay" onPointerDown={(e) => (e.stopPropagation(), setPromo(null))}>
            {(() => {
              const c = center(promo.to);
              const down = c.fy === 0;
              return (
                <div className="promo-col" style={{ left: `${c.fx * 12.5}%`, top: down ? 0 : undefined, bottom: down ? undefined : 0, flexDirection: down ? 'column' : 'column-reverse' }}>
                  {(['q', 'n', 'r', 'b'] as PieceSymbol[]).map((pt) => (
                    <button
                      key={pt}
                      className="promo-btn"
                      aria-label={pt}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const pr = promo;
                        setPromo(null);
                        setSelected(null);
                        onMove?.(pr.from + pr.to + pt);
                      }}
                    >
                      <img src={pieceUrl(turn, pt)} alt="" draggable={false} />
                    </button>
                  ))}
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
