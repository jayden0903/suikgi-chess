// 봇·코치·사용자 메달: 고유색 원판 위에 기물 실루엣(레벨이 오를수록 강한 기물)
import type { PieceSymbol } from 'chess.js';
import { pieceUrl } from '../chess/Board';

export interface AvatarSpec {
  piece: PieceSymbol;
  color: string; // 원판 색
}

export default function Avatar({ spec, size = 40, ring }: { spec: AvatarSpec; size?: number; ring?: boolean }) {
  return (
    <span
      className={'medal' + (ring ? ' ring' : '')}
      style={{ width: size, height: size, ['--medal' as string]: spec.color }}
      aria-hidden
    >
      <img src={pieceUrl('w', spec.piece)} alt="" draggable={false} />
    </span>
  );
}

export const COACH_AVATAR: AvatarSpec = { piece: 'n', color: '#c8702a' };
export const USER_AVATAR: AvatarSpec = { piece: 'p', color: '#6d655b' };
