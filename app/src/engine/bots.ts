// 독자 봇 캐릭터 8종과 수 선택 알고리즘
import { Chess, type Move } from 'chess.js';
import { engine, type Score } from './stockfish';
import { naturalness, pickNatural } from './humanize';
import type { AvatarSpec } from '../ui/Avatar';

type BotCfg =
  /**
   * 사람 모델: 보통 수는 엔진 후보(depth·multipv) 중 점수(temp)와 겉보기 자연스러움(natW)으로 고르고,
   * blunder 확률로 "그럴듯해 보이지만 실제로 손해(≥150cp, maxLoss 이하)인 수"를 둠.
   * 값은 scripts/calibrate로 사람 대국 데이터에 맞춰 측정한 것.
   */
  | { kind: 'soft'; depth: number; multipv: number; temp: number; natW: number; blunder: number; maxLoss: number }
  | { kind: 'max'; movetime: number };

export interface Bot {
  id: string;
  name: string;
  avatar: AvatarSpec;
  elo: number;
  group: '입문' | '초급' | '중급' | '고급' | '마스터';
  desc: string;
  cfg: BotCfg;
  /** 보통 수에 쓰는 생각 시간(초) */
  tempo: number;
  talk: { start: string[]; capture: string[]; check: string[]; win: string[]; lose: string[]; draw: string[] };
}

export const BOTS: Bot[] = [
  {
    id: 'chick',
    name: '병아리 삐약',
    avatar: { piece: 'p', color: '#e2a91e' },
    elo: 400,
    group: '입문',
    desc: '체스를 막 배운 병아리. 기물을 자주 놓쳐요.',
    cfg: { kind: 'soft', depth: 1, multipv: 8, temp: 990, natW: 0.6, blunder: 0.26, maxLoss: 1200 },
    tempo: 1.6,
    talk: {
      start: ['삐약! 나 체스 배웠어!', '말은 어떻게 움직이더라…?'],
      capture: ['앗, 그거 내 거였는데!', '삐약?!'],
      check: ['체크! 맞지? 맞지?'],
      win: ['삐약삐약! 이겼다!!'],
      lose: ['삐약… 다음엔 이길 거야.'],
      draw: ['비겼다! 삐약!'],
    },
  },
  {
    id: 'sprout',
    name: '새싹 토리',
    avatar: { piece: 'p', color: '#4f9d63' },
    elo: 700,
    group: '입문',
    desc: '규칙은 다 알아요. 가끔 큰 실수를 합니다.',
    cfg: { kind: 'soft', depth: 2, multipv: 8, temp: 800, natW: 0.5, blunder: 0.265, maxLoss: 1000 },
    tempo: 2,
    talk: {
      start: ['안녕! 천천히 둬도 돼.', '오늘은 캐슬링을 꼭 해볼 거야.'],
      capture: ['으, 놓쳤다.', '그 기물 지켰어야 했는데!'],
      check: ['체크야!'],
      win: ['우와, 내가 이겼어!'],
      lose: ['잘 뒀다! 많이 배웠어.'],
      draw: ['무승부! 좋은 게임이었어.'],
    },
  },
  {
    id: 'squirrel',
    name: '다람쥐 도토',
    avatar: { piece: 'n', color: '#a8683a' },
    elo: 1000,
    group: '초급',
    desc: '폰을 모으는 걸 좋아해요. 전술에 약한 편.',
    cfg: { kind: 'soft', depth: 3, multipv: 6, temp: 690, natW: 0.35, blunder: 0.25, maxLoss: 900 },
    tempo: 2.2,
    talk: {
      start: ['도토리 걸고 한 판!', '폰 하나도 소중해.'],
      capture: ['내 도토리…!', '흥, 계산에 있었어.'],
      check: ['체크! 도망가!'],
      win: ['도토리는 내 거!'],
      lose: ['잘했어. 도토리 줄게.'],
      draw: ['도토리 반씩 나누자.'],
    },
  },
  {
    id: 'fox',
    name: '여우 루나',
    avatar: { piece: 'b', color: '#d9602b' },
    elo: 1300,
    group: '중급',
    desc: '함정을 좋아하는 여우. 방심하면 당해요.',
    cfg: { kind: 'soft', depth: 5, multipv: 5, temp: 560, natW: 0.25, blunder: 0.21, maxLoss: 700 },
    tempo: 2.6,
    talk: {
      start: ['후후, 함정 조심해.', '네가 어떤 수를 둘지 궁금한걸.'],
      capture: ['흥, 미끼였는데.', '좋아, 잡아가.'],
      check: ['체크. 어디로 도망갈래?'],
      win: ['역시 함정에 걸렸네.'],
      lose: ['내 함정을 다 피하다니…'],
      draw: ['오늘은 여기까지.'],
    },
  },
  {
    id: 'wolf',
    name: '늑대 그레이',
    avatar: { piece: 'r', color: '#5f7384' },
    elo: 1600,
    group: '중급',
    desc: '끈질긴 수비와 날카로운 반격.',
    cfg: { kind: 'soft', depth: 7, multipv: 5, temp: 320, natW: 0.15, blunder: 0.18, maxLoss: 600 },
    tempo: 3,
    talk: {
      start: ['사냥 시작이다.', '약점을 보이면 물어뜯는다.'],
      capture: ['…괜찮아. 아직이야.', '좋은 수군.'],
      check: ['체크.'],
      win: ['사냥 끝.'],
      lose: ['인정하지. 네가 강했다.'],
      draw: ['무승부라… 다음에 다시.'],
    },
  },
  {
    id: 'eagle',
    name: '독수리 하늘',
    avatar: { piece: 'q', color: '#3d6bb3' },
    elo: 1900,
    group: '고급',
    desc: '판 전체를 내려다보는 전략가.',
    cfg: { kind: 'soft', depth: 9, multipv: 4, temp: 200, natW: 0.1, blunder: 0.14, maxLoss: 500 },
    tempo: 3.3,
    talk: {
      start: ['높은 곳에서 보면 다 보여.', '좋은 계획을 보여줘.'],
      capture: ['계산했던 교환이야.', '예상보다 빠르군.'],
      check: ['체크. 시야를 넓혀봐.'],
      win: ['전략의 승리야.'],
      lose: ['놀라운 수였어.'],
      draw: ['균형 잡힌 게임이었어.'],
    },
  },
  {
    id: 'dragon',
    name: '용 미르',
    avatar: { piece: 'k', color: '#a8323a' },
    elo: 2300,
    group: '마스터',
    desc: '전술과 엔드게임 모두 강한 마스터급.',
    cfg: { kind: 'soft', depth: 12, multipv: 4, temp: 125, natW: 0.05, blunder: 0.125, maxLoss: 400 },
    tempo: 3.6,
    talk: {
      start: ['도전자가 왔군.', '한 수 한 수 신중하게.'],
      capture: ['흥미롭군.', '그 정도로는 안 된다.'],
      check: ['체크.'],
      win: ['더 수련하고 오거라.'],
      lose: ['…훌륭하다. 인정하마.'],
      draw: ['비김이라, 나쁘지 않군.'],
    },
  },
  {
    id: 'engine',
    name: '그랜드 엔진',
    avatar: { piece: 'k', color: '#2a2420' },
    elo: 3000,
    group: '마스터',
    desc: '제한 없는 Stockfish. 이기면 기적!',
    cfg: { kind: 'max', movetime: 1500 },
    tempo: 3,
    talk: {
      start: ['계산 시작.', '승률 계산 중… 99.8%.'],
      capture: ['예측 범위 내.', '물질 균형 갱신.'],
      check: ['체크.'],
      win: ['게임 종료. 분석을 추천합니다.'],
      lose: ['오류… 재계산 필요.'],
      draw: ['무승부. 흥미로운 결과.'],
    },
  },
];

export function getBot(id: string): Bot {
  return BOTS.find((b) => b.id === id) ?? BOTS[2];
}

export function say(bot: Bot, kind: keyof Bot['talk']): string {
  const arr = bot.talk[kind];
  return arr[Math.floor(Math.random() * arr.length)];
}

function moverCp(s: Score, whiteToMove: boolean): number {
  const v = s.mate !== undefined ? Math.sign(s.mate) * (100000 - Math.abs(s.mate) * 100) : (s.cp ?? 0);
  return whiteToMove ? v : -v;
}

export const BOT_TAG = 'bot';

export interface BotChoice {
  uci: string;
  /** 1·2위 후보 점수 차(cp, 둘 쪽 기준). 모르면 null */
  gap: number | null;
  /** 수읽기 없이 겉보기로 고른 수(사람다운 실수 후보) */
  impulsive?: boolean;
}

/** 봇의 수 선택 */
export async function chooseBotMove(bot: Bot, fen: string, rnd = Math.random): Promise<BotChoice> {
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (legal.length === 0) throw new Error('no legal moves');
  if (legal.length === 1) return { uci: legal[0].lan, gap: null };
  const cfg = bot.cfg;
  if (cfg.kind === 'max') {
    const r = await engine.analyze(fen, { movetime: cfg.movetime, multipv: 1, limitElo: null, priority: 10, tag: BOT_TAG });
    return { uci: r.bestmove ?? legal[0].lan, gap: null };
  }
  const r = await engine.analyze(fen, {
    depth: cfg.depth,
    multipv: Math.min(cfg.multipv, legal.length),
    limitElo: null,
    priority: 10,
    tag: BOT_TAG,
  });
  if (!r.lines.length) return { uci: r.bestmove ?? legal[0].lan, gap: null };
  const wtm = fen.split(' ')[1] === 'w';
  const vals = r.lines.map((l) => moverCp(l.score, wtm));
  const best = Math.max(...vals);
  const sorted = [...vals].sort((a, b) => b - a);
  const gap = sorted.length > 1 ? Math.min(2000, sorted[0] - sorted[1]) : null;
  // 메이트가 보이면 약한 봇도 대부분 둠
  if (best > 90000 && rnd() < 0.7) return { uci: r.lines[vals.indexOf(best)].uci, gap };
  // 사람다운 실수: 겉보기엔 자연스럽지만 실제로는 손해인 수(지켜진 기물 덥석 잡기, 위협 무시 등)
  if (rnd() < cfg.blunder) {
    const b = await humanBlunder(fen, legal, wtm, cfg.maxLoss, rnd);
    if (b) return { uci: b, gap, impulsive: true };
  }
  // 보통 수: 엔진 후보 중에서, 점수와 겉보기 자연스러움을 함께 고려.
  // 크게 이기고 있으면 사람처럼 마무리에 집중(덜 헤맴) → 기물만 다 바꾸고 비기는 일을 줄임
  const winning = best >= 400;
  const temp = winning ? cfg.temp * 0.3 : cfg.temp;
  const natW = winning ? cfg.natW * 0.5 : cfg.natW;
  const byUci = new Map(legal.map((m) => [m.lan, m]));
  const score = r.lines.map((l, i) => {
    const m = byUci.get(l.uci);
    const nat = m ? naturalness(fen, m) : 0;
    return (Math.max(vals[i], best - 2000) - best) / temp + natW * nat;
  });
  const top = Math.max(...score);
  const ws = score.map((v) => Math.exp(v - top));
  let x = rnd() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ws.length; i++) if ((x -= ws[i]) <= 0) return { uci: r.lines[i].uci, gap };
  return { uci: r.lines[0].uci, gap };
}

/** 모든 수를 얕게 평가해, 손해(≥150cp)인 수 중 가장 그럴듯해 보이는 것을 고름. 없으면 null */
async function humanBlunder(fen: string, legal: Move[], wtm: boolean, maxLoss: number, rnd: () => number): Promise<string | null> {
  const all = await engine.analyze(fen, { depth: 6, multipv: Math.min(legal.length, 120), limitElo: null, priority: 10, tag: BOT_TAG });
  if (all.lines.length < 2) return null;
  const vals = all.lines.map((l) => moverCp(l.score, wtm));
  const best = Math.max(...vals);
  const byUci = new Map(legal.map((m) => [m.lan, m]));
  const nat = new Map(legal.map((m) => [m.lan, naturalness(fen, m)]));
  const topNat = Math.max(...nat.values());
  const cands = all.lines
    .map((l, i) => ({ uci: l.uci, loss: best - vals[i], n: nat.get(l.uci) ?? -99 }))
    // 너무 엉뚱한 수(겉보기에도 이상한 수)는 제외
    .filter((c) => byUci.has(c.uci) && c.loss >= 150 && c.loss <= maxLoss && c.n >= topNat - 2.5);
  if (!cands.length) return null;
  const ws = cands.map((c) => Math.exp((c.n - topNat) / 0.8));
  let x = rnd() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ws.length; i++) if ((x -= ws[i]) <= 0) return cands[i].uci;
  return cands[0].uci;
}
