// 독자 봇 캐릭터 8종과 수 선택 알고리즘
import { Chess } from 'chess.js';
import { engine, type Score } from './stockfish';
import type { AvatarSpec } from '../ui/Avatar';

type BotCfg =
  | { kind: 'soft'; depth: number; multipv: number; temp: number; blunder: number }
  | { kind: 'elo'; elo: number; movetime: number }
  | { kind: 'max'; movetime: number };

export interface Bot {
  id: string;
  name: string;
  avatar: AvatarSpec;
  elo: number;
  group: '입문' | '초급' | '중급' | '고급' | '마스터';
  desc: string;
  cfg: BotCfg;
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
    cfg: { kind: 'soft', depth: 2, multipv: 8, temp: 450, blunder: 0.35 },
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
    cfg: { kind: 'soft', depth: 4, multipv: 6, temp: 260, blunder: 0.15 },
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
    cfg: { kind: 'soft', depth: 6, multipv: 5, temp: 140, blunder: 0.06 },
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
    cfg: { kind: 'soft', depth: 9, multipv: 4, temp: 60, blunder: 0.02 },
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
    cfg: { kind: 'elo', elo: 1600, movetime: 600 },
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
    cfg: { kind: 'elo', elo: 1900, movetime: 800 },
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
    cfg: { kind: 'elo', elo: 2300, movetime: 1000 },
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

/** 봇의 수를 UCI로 반환 */
export async function chooseBotMove(bot: Bot, fen: string): Promise<string> {
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (legal.length === 0) throw new Error('no legal moves');
  if (legal.length === 1) return legal[0].lan;
  const cfg = bot.cfg;
  if (cfg.kind === 'max') {
    const r = await engine.analyze(fen, { movetime: cfg.movetime, multipv: 1, limitElo: null, priority: 10, tag: BOT_TAG });
    return r.bestmove ?? legal[0].lan;
  }
  if (cfg.kind === 'elo') {
    const r = await engine.analyze(fen, { movetime: cfg.movetime, multipv: 1, limitElo: cfg.elo, priority: 10, tag: BOT_TAG });
    return r.bestmove ?? legal[0].lan;
  }
  // soft: 확률적 선택
  if (Math.random() < cfg.blunder) {
    // 랜덤 수지만 잡기 수를 약간 선호(초보다운 실수)
    const caps = legal.filter((m) => m.captured);
    const pool = caps.length && Math.random() < 0.4 ? caps : legal;
    return pool[Math.floor(Math.random() * pool.length)].lan;
  }
  const r = await engine.analyze(fen, {
    depth: cfg.depth,
    multipv: Math.min(cfg.multipv, legal.length),
    limitElo: null,
    priority: 10,
    tag: BOT_TAG,
  });
  if (!r.lines.length) return r.bestmove ?? legal[0].lan;
  const wtm = fen.split(' ')[1] === 'w';
  const vals = r.lines.map((l) => moverCp(l.score, wtm));
  const best = Math.max(...vals);
  // 메이트가 있으면 약한 봇도 대부분 찾음(현실감)
  if (best > 90000 && Math.random() < 0.7) return r.lines[vals.indexOf(best)].uci;
  const ws = vals.map((v) => Math.exp((Math.max(v, best - 2000) - best) / cfg.temp));
  const sum = ws.reduce((a, b) => a + b, 0);
  let x = Math.random() * sum;
  for (let i = 0; i < ws.length; i++) {
    x -= ws[i];
    if (x <= 0) return r.lines[i].uci;
  }
  return r.lines[0].uci;
}
