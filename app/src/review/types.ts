import type { Color } from 'chess.js';
import type { Score } from '../engine/stockfish';

export type Cls =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder';

export const CLS_ORDER: Cls[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];

export const CLS_INFO: Record<Cls, { ko: string; sym: string; color: string; desc: string }> = {
  brilliant: { ko: '묘수', sym: '!!', color: '#22b3a4', desc: '좋은 기물 희생 — 찾기 어려운 최선수' },
  great: { ko: '좋은 발견', sym: '!', color: '#4f8fd8', desc: '승부를 바꾼 수 또는 유일한 좋은 수' },
  best: { ko: '최선', sym: '★', color: '#78a83a', desc: '엔진 1순위 수' },
  excellent: { ko: '훌륭함', sym: '✓✓', color: '#8ab452', desc: '최선과 거의 같은 수' },
  good: { ko: '좋음', sym: '✓', color: '#8a9a74', desc: '괜찮지만 더 좋은 수가 있었음' },
  book: { ko: '정석', sym: '≡', color: '#a5845f', desc: '알려진 오프닝 수' },
  inaccuracy: { ko: '부정확', sym: '?!', color: '#e2b03a', desc: '조금 손해 보는 수' },
  mistake: { ko: '실수', sym: '?', color: '#e5863a', desc: '형세를 확실히 나쁘게 만든 수' },
  miss: { ko: '놓침', sym: '✕', color: '#e05a78', desc: '상대 실수를 응징할 기회를 놓친 수' },
  blunder: { ko: '블런더', sym: '??', color: '#d7413b', desc: '기물이나 승부를 잃는 큰 실수' },
};

export const BAD_CLS: Cls[] = ['inaccuracy', 'mistake', 'miss', 'blunder'];

export type Tag =
  | 'hanging' // 기물을 공짜로 내줌
  | 'allowedMate' // 메이트 허용
  | 'missedMate' // 메이트 놓침
  | 'missedWin' // 물질 이득 놓침
  | 'missedFork' // 포크 놓침
  | 'missedPunish' // 상대 실수 응징 실패
  | 'earlyQueen' // 퀸 조기 출격
  | 'kingWalk' // 오프닝에서 킹 이동(캐슬링 권리 상실)
  | 'fPawn' // 킹 앞 f폰 조기 전진
  | 'positional'; // 그 외 형세 악화

export const TAG_INFO: Record<Tag, { ko: string; tip: string }> = {
  hanging: {
    ko: '기물 방치',
    tip: '두기 전에 "방금 움직인 기물과 그 기물이 지키던 기물이 안전한가?"를 확인하세요.',
  },
  allowedMate: {
    ko: '메이트 허용',
    tip: '상대의 체크·잡기·위협(CCT)을 먼저 보세요. 킹 주변 폰을 함부로 밀지 마세요.',
  },
  missedMate: { ko: '메이트 놓침', tip: '체크가 되는 수부터 모두 살펴보세요. 강제수가 가장 먼저입니다.' },
  missedWin: { ko: '이득 놓침', tip: '상대 기물 중 지켜지지 않은 것이 있는지 매 수마다 확인하세요.' },
  missedFork: { ko: '포크 놓침', tip: '나이트·폰·퀸으로 두 기물을 동시에 공격할 칸이 있는지 찾아보세요.' },
  missedPunish: {
    ko: '응징 실패',
    tip: '상대가 이상한 수를 두면 "왜 그 수를 뒀지? 무엇이 약해졌지?"를 먼저 물어보세요.',
  },
  earlyQueen: { ko: '퀸 조기 출격', tip: '오프닝에서는 나이트·비숍을 먼저 전개하고 퀸은 나중에 꺼내세요.' },
  kingWalk: { ko: '킹 이동', tip: '캐슬링 전에 킹을 움직이면 캐슬링을 할 수 없어요. 킹은 캐슬링으로 일찍 안전한 곳에 두세요.' },
  fPawn: { ko: 'f폰 조기 전진', tip: 'f폰은 킹을 지키는 폰입니다. 오프닝에서 함부로 밀면 대각선이 열립니다.' },
  positional: { ko: '형세 판단', tip: '활동성이 낮은 기물을 찾아 좋은 칸으로 옮기는 계획을 세우세요.' },
};

export type Phase = 'opening' | 'middlegame' | 'endgame';

/** 리뷰 화면에 보이는 사실 한 줄: "원인 · 나이트 무방비 · 8. cxd4" */
export interface Fact {
  k: string; // 라벨(원인·결과·최선·정석·희생…)
  text: string;
  tone: 'bad' | 'good' | 'info';
  /** 함께 보여줄 수순: best=최선 진행(둔 수 대신), reply=둔 수 뒤 상대 진행 */
  line?: { src: 'best' | 'reply'; len: number };
}

export interface MoveReview {
  ply: number; // 1부터
  color: Color;
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: Score; // 백 기준(최선 진행 시)
  evalAfter: Score; // 백 기준
  winBefore: number; // 둔 사람 기준
  winAfter: number;
  loss: number;
  accuracy: number;
  bestUci: string | null;
  bestSan: string | null;
  bestLine: string[]; // SAN
  bestScore?: Score;
  secondSan?: string | null;
  secondScore?: Score;
  replyLine: string[]; // 둔 뒤 상대 최선 진행(SAN)
  cls: Cls;
  phase: Phase;
  tags: Tag[];
  title: string;
  headline: string;
  notes: string[];
  facts: Fact[];
}

export interface Lesson {
  title: string;
  body: string;
  plies: number[];
  action?: 'puzzles' | 'bot' | 'review';
}

export interface SideSummary {
  accuracy: number;
  rating: number;
  counts: Record<Cls, number>;
  phase: Record<Phase, number | null>;
}

export interface GameReview {
  version: number;
  depth: number;
  moves: MoveReview[];
  evals: Score[]; // 포지션 0..n 의 평가(백 기준)
  white: SideSummary;
  black: SideSummary;
  opening: string | null;
  keyMoments: number[]; // ply 목록
  lessons: Lesson[]; // 사용자 색 기준
  summary: string;
  userColor: Color;
}
