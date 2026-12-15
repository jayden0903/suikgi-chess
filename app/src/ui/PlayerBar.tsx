import { useMemo } from 'react';
import { Chess, type Color, type PieceSymbol } from 'chess.js';
import { VALUE } from '../chess/util';
import { pieceUrl } from '../chess/Board';
import Avatar, { type AvatarSpec } from './Avatar';

const START: Record<PieceSymbol, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
const ORDER: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p'];

/** color 쪽이 잡은 상대 기물과 물질 우위 */
export function captured(fen: string, color: Color) {
  const c = new Chess(fen);
  const cnt: Record<Color, Record<PieceSymbol, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
  };
  for (const row of c.board()) for (const p of row) if (p) cnt[p.color][p.type]++;
  const opp: Color = color === 'w' ? 'b' : 'w';
  const list: PieceSymbol[] = [];
  for (const t of ORDER) for (let i = 0; i < Math.max(0, START[t] - cnt[opp][t]); i++) list.push(t);
  let adv = 0;
  for (const t of ORDER) adv += (cnt[color][t] - cnt[opp][t]) * VALUE[t];
  return { list, opp, adv };
}

export function fmtClock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (ms < 20_000 && ms > 0) return `${m}:${String(r).padStart(2, '0')}.${Math.floor((ms % 1000) / 100)}`;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export default function PlayerBar(props: {
  fen: string;
  color: Color;
  name: string;
  rating?: string;
  avatar: AvatarSpec;
  clockMs?: number | null;
  active?: boolean;
  thinking?: boolean;
  /** 봇이 한 말(폰에서는 이름 옆 말풍선) */
  speech?: string;
}) {
  const { list, opp, adv } = useMemo(() => captured(props.fen, props.color), [props.fen, props.color]);
  return (
    <div className={'player' + (props.active ? ' to-move' : '')}>
      <Avatar spec={props.avatar} size={38} />
      <div className="player-info">
        <div className="player-name">
          <span className="pn">{props.name}</span>
          {props.rating && <span className="num">{props.rating}</span>}
          {props.thinking ? (
            <span className="dots" aria-label="생각 중">
              <i />
              <i />
              <i />
            </span>
          ) : (
            props.speech && (
              <span className="pb-say" key={props.speech}>
                {props.speech}
              </span>
            )
          )}
        </div>
        <div className="captured">
          {list.map((t, i) => (
            <img key={i} src={pieceUrl(opp, t)} alt="" className={'cap' + (i > 0 && list[i - 1] !== t ? ' gap' : '')} />
          ))}
          {adv > 0 && <span className="adv">+{adv}</span>}
        </div>
      </div>
      {props.clockMs != null && <div className={'clock' + (props.active ? ' running' : '') + (props.clockMs < 20_000 ? ' low' : '')}>{fmtClock(props.clockMs)}</div>}
    </div>
  );
}
