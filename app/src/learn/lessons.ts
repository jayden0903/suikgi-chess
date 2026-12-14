// 강의 콘텐츠(직접 작성). 모든 장면·정답은 tests/learn.test.ts에서 엔진으로 검증합니다.
import { Chess } from 'chess.js';
import { PUZZLE_LESSONS } from './puzzleLessons';

export type Task =
  /** 정해진 수(들) 중 하나. free=true면 규칙 연습이라 엔진 최선 여부는 검사하지 않음 */
  | { kind: 'move'; answers: string[]; prompt: string; success: string; hint?: string; free?: boolean }
  /** 체크메이트가 되는 수면 무엇이든 정답 */
  | { kind: 'mate'; prompt: string; success: string; hint?: string }
  /** 체크가 되는 수면 무엇이든 정답 */
  | { kind: 'check'; prompt: string; success: string }
  /** 엔진(최선 수비)을 상대로 maxMoves 수 안에 체크메이트 */
  | { kind: 'practice'; prompt: string; maxMoves: number; success: string };

export interface Step {
  text: string;
  /** 장면: FEN 또는 시작 포지션에서 둔 SAN 수순 */
  fen?: string;
  moves?: string;
  arrows?: [string, string][];
  marks?: string[];
  /** 직전 수(상대가 방금 둔 수) 강조 */
  last?: [string, string];
  /** 정답 뒤 이어지는 수순(UCI): 성공하면 '이어서 보기'로 재생 */
  follow?: string[];
  /** ▶로 보여줄 수순(UCI) */
  demo?: string[];
  task?: Task;
}

export interface Lesson {
  id: string;
  cat: string;
  title: string;
  summary: string;
  steps: Step[];
}

export const LESSON_CATS = ['기초', '전술', '기본 체크메이트', '엔드게임', '오프닝 원칙'] as const;

const BASE_LESSONS: Lesson[] = [
  // ───────── 기초 ─────────
  {
    id: 'moves',
    cat: '기초',
    title: '기물의 움직임',
    summary: '여섯 가지 기물이 어떻게 움직이고 잡는지',
    steps: [
      {
        text: '룩은 가로·세로로 원하는 만큼 움직입니다. 다른 기물을 뛰어넘을 수는 없어요.',
        fen: 'k7/3n4/8/8/3R4/8/8/7K w - - 0 1',
        arrows: [['d4', 'd7']],
        task: { kind: 'move', answers: ['d4d7'], prompt: '룩으로 d7의 나이트를 잡으세요.', success: '룩은 세로줄을 따라 곧장 갑니다.' },
      },
      {
        text: '비숍은 대각선으로만 움직입니다. 그래서 비숍은 평생 한 가지 색 칸에만 머물러요.',
        fen: 'k7/8/8/5r2/8/3B4/8/7K w - - 0 1',
        task: { kind: 'move', answers: ['d3f5'], prompt: '비숍으로 f5의 룩을 잡으세요.', success: '대각선으로 두 칸 가서 잡았어요.' },
      },
      {
        text: '나이트는 L자(두 칸 + 옆 한 칸)로 움직이고, 유일하게 다른 기물을 뛰어넘을 수 있습니다.',
        fen: 'k7/8/8/4q3/8/3N4/8/7K w - - 0 1',
        task: { kind: 'move', answers: ['d3e5'], prompt: '나이트로 퀸을 잡으세요.', success: '나이트의 L자 점프로 퀸을 잡았어요.' },
      },
      {
        text: '퀸은 룩과 비숍을 합친 기물입니다. 가로·세로·대각선 어디로든 갈 수 있어요.',
        fen: 'k7/8/8/8/1r6/8/8/1Q5K w - - 0 1',
        task: { kind: 'move', answers: ['b1b4'], prompt: '퀸으로 룩을 잡으세요.', success: '퀸은 가장 강한 기물이에요(9점).' },
      },
      {
        text: '폰은 앞으로 한 칸(처음엔 두 칸까지) 가지만, 잡을 때는 대각선 앞으로 잡습니다.',
        fen: 'k7/8/8/8/3n4/4P3/8/7K w - - 0 1',
        task: { kind: 'move', answers: ['e3d4'], prompt: '폰으로 나이트를 잡으세요.', success: '폰은 대각선으로 잡아요.' },
      },
    ],
  },
  {
    id: 'check',
    cat: '기초',
    title: '체크와 체크메이트',
    summary: '킹을 공격하는 체크, 피할 수 없으면 체크메이트',
    steps: [
      {
        text: '상대 킹을 공격하는 수를 체크라고 합니다. 체크를 받은 쪽은 반드시 피하거나, 막거나, 공격한 기물을 잡아야 해요.',
        fen: '4k3/8/8/8/8/8/8/R5K1 w - - 0 1',
        task: { kind: 'check', prompt: '룩으로 체크를 거세요.', success: '체크! 킹이 공격받고 있어요.' },
      },
      {
        text: '체크를 피할 방법이 전혀 없으면 체크메이트, 게임이 끝납니다. 킹이 자기 폰에 갇혀 있으면 마지막 줄(백랭크)이 약점이 돼요.',
        fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
        task: { kind: 'mate', prompt: '한 수 만에 체크메이트하세요.', success: '백랭크 메이트! 킹이 자기 폰에 막혀 도망칠 곳이 없어요.' },
      },
      {
        text: '퀸과 킹이 협력하면 구석의 킹을 체크메이트할 수 있어요.',
        fen: '7k/8/6K1/8/8/8/8/5Q2 w - - 0 1',
        task: { kind: 'mate', prompt: '한 수 만에 체크메이트하세요.', success: '킹이 g7·h7을 막고, 퀸이 8랭크를 막았어요.' },
      },
      {
        text: '주의: 체크가 아닌데 둘 수가 하나도 없으면 스테일메이트, 무승부입니다. 이 장면에서 Qf7을 두면 흑 킹이 갈 곳이 없어 무승부가 돼요. ▶로 확인해 보세요.',
        fen: '7k/8/6K1/8/8/8/8/5Q2 w - - 0 1',
        demo: ['f1f7'],
      },
    ],
  },
  {
    id: 'special',
    cat: '기초',
    title: '특수 규칙',
    summary: '캐슬링, 앙파상, 폰 승격',
    steps: [
      {
        text: '캐슬링: 킹을 룩 쪽으로 두 칸 옮기고, 룩이 킹을 넘어 옆에 섭니다. 킹과 룩이 한 번도 움직이지 않았고, 사이가 비어 있고, 킹이 체크를 받고 있지 않으며 지나가거나 도착하는 칸이 공격받지 않을 때만 가능해요.',
        fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1',
        task: { kind: 'move', answers: ['e1g1'], prompt: '킹사이드 캐슬링을 하세요(킹을 g1로).', success: '킹은 안전한 구석으로, 룩은 중앙 쪽으로 나왔어요.', free: true },
      },
      {
        text: '앙파상: 상대 폰이 두 칸 전진해 내 폰 바로 옆에 섰다면, 바로 다음 수에 한 칸만 온 것처럼 대각선으로 잡을 수 있어요.',
        fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
        arrows: [['d7', 'd5']],
        task: { kind: 'move', answers: ['e5d6'], prompt: '방금 두 칸 온 d5 폰을 앙파상으로 잡으세요.', success: '앙파상! d6로 가면서 d5 폰을 잡았어요.', free: true },
      },
      {
        text: '폰이 마지막 줄에 닿으면 퀸·룩·비숍·나이트 중 하나로 승격합니다. 보통 퀸을 고르죠.',
        fen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1',
        task: { kind: 'move', answers: ['a7a8q'], prompt: '폰을 퀸으로 승격하세요.', success: '새 퀸이 태어났어요.', free: true },
      },
      {
        text: '가끔은 나이트 승격이 더 강합니다. 나이트로 승격하면서 킹과 퀸을 동시에 공격할 수 있다면요.',
        fen: '8/q1P1k3/8/8/8/8/6P1/7K w - - 0 1',
        task: { kind: 'move', answers: ['c7c8n'], prompt: '가장 강한 승격을 찾으세요.', success: '나이트 승격 체크! 킹이 피하면 퀸을 잡아요.', hint: '퀸으로 승격하면 퀸 대 퀸이 될 뿐이에요. c8에서 킹과 a7 퀸을 동시에 노리는 기물은?' },
      },
    ],
  },
  {
    id: 'value',
    cat: '기초',
    title: '기물 가치와 교환',
    summary: '폰 1 · 나이트/비숍 3 · 룩 5 · 퀸 9',
    steps: [
      {
        text: '기물의 대략적인 가치: 폰 1, 나이트 3, 비숍 3, 룩 5, 퀸 9. 잡을 수 있는 게 여럿이면 더 비싼 것을 잡으세요.',
        fen: '4k3/2r5/8/3N4/8/4p3/8/4K3 w - - 0 1',
        task: { kind: 'move', answers: ['d5c7'], prompt: '나이트로 가장 비싼 기물을 잡으세요.', success: '룩(5점)을 잡으면서 체크까지!' },
      },
      {
        text: '지켜지고 있는 기물을 비싼 기물로 잡으면 손해예요. d5 폰은 e6 폰이 지키고 있습니다.',
        fen: '4k3/8/4p3/3p4/8/1p6/8/3QK3 w - - 0 1',
        marks: ['d5'],
        task: { kind: 'move', answers: ['d1b3'], prompt: '안전하게 잡을 수 있는 폰을 잡으세요.', success: 'b3 폰은 아무도 지키지 않아요. 공짜!', hint: 'Qxd5는 exd5로 퀸을 잃어요.' },
      },
    ],
  },

  // ───────── 전술 ─────────
  {
    id: 'hanging',
    cat: '전술',
    title: '무방비 기물 잡기',
    summary: '아무도 지키지 않는 기물은 공짜',
    steps: [
      {
        text: '상대가 지켜지지 않은 기물을 내놓으면 바로 잡으세요. 백이 방금 Nxe5로 폰을 잡았지만, 그 나이트는 무방비예요.',
        moves: 'e4 e5 Nf3 Nc6 Nxe5',
        task: { kind: 'move', answers: ['c6e5'], prompt: '흑: 공짜 기물을 잡으세요.', success: '나이트(3점)를 얻었어요. 폰 하나와 바꾼 백의 큰 손해예요.' },
      },
      {
        text: '핀에 걸린 기물도 핀 방향을 따라서는 움직일 수 있어요. 핀을 건 기물을 잡는 것도 됩니다. 백 퀸은 b4 비숍과 킹 사이에 있어요.',
        fen: '4k3/8/8/8/1b6/8/3Q4/4K3 w - - 0 1',
        task: { kind: 'move', answers: ['d2b4'], prompt: '비숍을 잡으세요.', success: '같은 대각선 위에서 움직였으니 합법이에요.' },
      },
    ],
  },
  {
    id: 'fork',
    cat: '전술',
    title: '포크(양수겸장)',
    summary: '한 기물로 두 개를 동시에 공격',
    steps: [
      {
        text: '포크는 한 기물로 두 목표를 동시에 공격하는 수입니다. 나이트 포크가 특히 강해요.',
        fen: 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1',
        task: { kind: 'move', answers: ['b5c7'], prompt: '킹과 룩을 동시에 공격하세요.', success: '킹과 룩을 함께 노린 포크! 킹이 피하면 룩을 잡아요.' },
      },
      {
        text: '폰도 포크를 할 수 있어요. 가장 싼 기물의 포크라 상대는 큰 손해를 봅니다.',
        fen: '4k3/8/8/2n1r3/8/3P4/8/6K1 w - - 0 1',
        task: { kind: 'move', answers: ['d3d4'], prompt: '폰 하나로 두 기물을 공격하세요.', success: '나이트와 룩 중 하나는 잃게 돼요.' },
      },
      {
        text: '퀸은 여러 방향을 동시에 보기 때문에 포크의 명수입니다.',
        fen: 'r5k1/8/8/8/8/8/8/3QK3 w - - 0 1',
        task: { kind: 'move', answers: ['d1d5'], prompt: '퀸으로 체크하면서 룩도 노리세요.', success: '킹이 피하면 대각선 끝의 a8 룩을 잡아요.' },
      },
    ],
  },
  {
    id: 'pin',
    cat: '전술',
    title: '핀',
    summary: '뒤에 더 귀한 기물이 있어 움직일 수 없게 만들기',
    steps: [
      {
        text: '핀은 공격받은 기물 뒤에 더 귀한 기물(특히 킹)이 있어서 그 기물이 비킬 수 없는 상태예요. 퀸이 킹 앞에 서 있으면 큰 기회입니다.',
        fen: '6k1/5qpp/8/8/8/1P6/4B1PP/6K1 w - - 0 1',
        task: { kind: 'move', answers: ['e2c4'], prompt: '흑 퀸을 킹에 묶으세요.', success: '퀸이 핀에 걸렸어요. Qxc4 bxc4로 퀸을 비숍과 바꾸게 돼요.', hint: '비숍이 g8–a2 대각선에 서면…' },
      },
    ],
  },
  {
    id: 'skewer',
    cat: '전술',
    title: '스큐어(꼬치)',
    summary: '앞의 귀한 기물을 비키게 해서 뒤를 잡기',
    steps: [
      {
        text: '스큐어는 핀의 반대입니다. 앞에 있는 더 귀한 기물(킹)을 공격해 비키게 만들고, 뒤에 있던 기물을 잡아요.',
        fen: '2k4q/8/8/8/8/8/8/R5K1 w - - 0 1',
        task: { kind: 'move', answers: ['a1a8'], prompt: '킹 너머의 퀸을 노리세요.', success: '킹이 비키면 Rxh8로 퀸을 잡아요.' },
      },
    ],
  },
  {
    id: 'discovered',
    cat: '전술',
    title: '디스커버드 어택',
    summary: '앞 기물이 비키며 뒤 기물의 공격이 열림',
    steps: [
      {
        text: '앞의 기물이 움직이면서 뒤에 숨어 있던 기물의 공격선이 열리는 것을 디스커버드 어택이라고 해요. 움직이는 기물이 체크까지 하면 상대는 둘 다 막을 수 없습니다.',
        fen: '3q4/4k3/8/8/3N4/8/8/3QK3 w - - 0 1',
        arrows: [['d1', 'd8']],
        task: {
          kind: 'move',
          answers: ['d4c6'],
          prompt: '나이트로 체크하며 퀸끼리의 공격선을 여세요.',
          success: 'Nc6+는 체크이면서 d8 퀸도 공격해요. 킹이 피하면 퀸을 잡습니다.',
          hint: 'Nf5+도 체크지만 …Ke8로 버티면 퀸 교환이 돼요. 퀸까지 직접 노리는 칸을 찾으세요.',
        },
      },
    ],
  },
  {
    id: 'backrank',
    cat: '전술',
    title: '백랭크 메이트',
    summary: '자기 폰에 갇힌 킹을 마지막 줄에서 잡기',
    steps: [
      {
        text: '캐슬링한 킹 앞의 폰 세 개가 그대로인데 마지막 줄을 지키는 기물이 없으면 위험합니다.',
        fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
        task: { kind: 'mate', prompt: '한 수 만에 메이트하세요.', success: '백랭크 메이트!' },
      },
      {
        text: '마지막 줄을 지키는 기물이 하나뿐이면, 그 기물을 잡아 버리면 됩니다.',
        fen: '3r2k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
        task: { kind: 'mate', prompt: '한 수 만에 메이트하세요.', success: '지키던 룩을 잡으면서 메이트!' },
      },
      {
        text: '예방법: 여유가 있을 때 h3(흑은 h6) 같은 수로 킹이 숨 쉴 칸(루프트)을 만들어 두세요.',
        fen: '6k1/5pp1/7p/8/8/8/5PPP/3R2K1 w - - 0 1',
        demo: ['d1d8', 'g8h7'],
      },
    ],
  },
  {
    id: 'smothered',
    cat: '전술',
    title: '스모더드 메이트',
    summary: '자기 기물에 둘러싸인 킹을 나이트로',
    steps: [
      {
        text: '킹이 자기 기물들에 완전히 둘러싸여 있으면 나이트 하나로 메이트할 수 있어요.',
        fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
        task: { kind: 'mate', prompt: '나이트로 메이트하세요.', success: '스모더드 메이트! 킹이 자기 룩과 폰에 막혔어요.' },
      },
    ],
  },

  // ───────── 기본 체크메이트 ─────────
  {
    id: 'ladder',
    cat: '기본 체크메이트',
    title: '두 룩 사다리 메이트',
    summary: '두 룩이 번갈아 한 줄씩 밀어붙이기',
    steps: [
      {
        text: '룩 하나가 한 줄을 막고, 다른 룩이 다음 줄에서 체크합니다. 이렇게 번갈아 사다리처럼 킹을 가장자리로 밀어요.',
        fen: '6k1/R7/8/8/8/8/8/1R4K1 w - - 0 1',
        task: { kind: 'mate', prompt: '마지막 한 칸, 메이트하세요.', success: '7랭크는 a7 룩이, 8랭크는 b8 룩이 막았어요.' },
      },
      {
        text: '실습: 엔진이 최선으로 버팁니다. 두 룩으로 메이트하세요. 룩이 킹에 너무 가까이 가면 잡히니 멀리서 밀어붙이세요.',
        fen: '8/8/3k4/8/8/8/8/R3K2R w - - 0 1',
        task: { kind: 'practice', prompt: '20수 안에 메이트하세요.', maxMoves: 20, success: '사다리 메이트 성공!' },
      },
    ],
  },
  {
    id: 'kq',
    cat: '기본 체크메이트',
    title: '퀸 + 킹 메이트',
    summary: '퀸으로 상자를 좁히고 킹으로 마무리',
    steps: [
      {
        text: '퀸을 상대 킹에서 나이트가 한 번 뛴 거리(L자)만큼 떨어진 곳에 두면 킹이 갈 수 있는 상자가 계속 좁아집니다. 킹이 가장자리에 닿으면 내 킹을 가까이 데려와 마무리하세요. 스테일메이트만 조심!',
        fen: '7k/8/6K1/8/8/8/8/5Q2 w - - 0 1',
        task: { kind: 'mate', prompt: '마무리 한 수를 두세요.', success: '퀸과 킹의 협력 메이트!' },
      },
      {
        text: '실습: 중앙에 있는 킹을 상대로 퀸 메이트를 완성하세요.',
        fen: '8/8/8/4k3/8/8/8/4K2Q w - - 0 1',
        task: { kind: 'practice', prompt: '20수 안에 메이트하세요(스테일메이트 주의).', maxMoves: 20, success: '퀸 메이트 성공!' },
      },
    ],
  },
  {
    id: 'kr',
    cat: '기본 체크메이트',
    title: '룩 + 킹 메이트',
    summary: '룩으로 줄을 막고 킹끼리 마주 보게',
    steps: [
      {
        text: '룩으로 상대 킹을 한 구역에 가두고, 내 킹을 데려와 킹끼리 마주 보게(오포지션) 한 뒤 룩으로 체크하면 메이트입니다.',
        fen: '4k3/8/4K3/8/8/8/8/7R w - - 0 1',
        task: { kind: 'mate', prompt: '킹끼리 마주 본 지금, 메이트하세요.', success: '룩 메이트!' },
      },
      {
        text: '실습: 룩 하나로 메이트하세요. 시간이 걸려도 괜찮아요.',
        fen: '8/8/8/4k3/8/8/8/4K2R w - - 0 1',
        task: { kind: 'practice', prompt: '35수 안에 메이트하세요.', maxMoves: 35, success: '룩 메이트 성공! 엔드게임의 기본기를 갖췄어요.' },
      },
    ],
  },

  // ───────── 엔드게임 ─────────
  {
    id: 'opposition',
    cat: '엔드게임',
    title: '오포지션과 폰 승격',
    summary: '킹끼리 마주 보는 싸움이 승패를 가름',
    steps: [
      {
        text: '킹과 폰 대 킹. 킹이 폰 바로 앞 6랭크에 서 있으면(룩폰 제외) 누구 차례든 이깁니다. 핵심은 킹으로 길을 여는 것.',
        fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
        task: { kind: 'move', answers: ['e6d6', 'e6f6'], prompt: '백: 이기는 수를 찾으세요.', success: '킹이 옆으로 비켜 폰이 전진할 길을 열었어요.', hint: '폰은 내 킹에 막혀 움직일 수 없어요. 킹이 옆으로 비켜야 해요.' },
      },
      {
        text: '수비하는 쪽은 상대 킹과 마주 보는 자리(오포지션)를 차지하면 비길 수 있어요.',
        fen: '4k3/8/8/4K3/4P3/8/8/8 b - - 0 1',
        task: { kind: 'move', answers: ['e8e7'], prompt: '흑: 비기는 유일한 수를 찾으세요.', success: '오포지션! 백 킹이 앞으로 나올 수 없어요.' },
      },
    ],
  },
  {
    id: 'square',
    cat: '엔드게임',
    title: '폰의 스퀘어',
    summary: '킹이 폰을 따라잡을 수 있는지 한눈에',
    steps: [
      {
        text: '폰에서 승격 칸까지의 거리를 한 변으로 하는 정사각형(스퀘어)을 그려 보세요. 상대 킹이 그 안에 들어올 수 없으면 폰은 혼자 승격합니다.',
        fen: '8/8/8/8/7P/8/k7/7K w - - 0 1',
        marks: ['d4', 'd8', 'h8'],
        task: { kind: 'move', answers: ['h4h5'], prompt: '백: 이기는 수를 두세요.', success: '흑 킹은 스퀘어 밖이라 따라잡지 못해요.' },
      },
    ],
  },

  // ───────── 오프닝 원칙 ─────────
  {
    id: 'principles',
    cat: '오프닝 원칙',
    title: '오프닝 3원칙',
    summary: '중앙 · 전개 · 캐슬링',
    steps: [
      {
        text: '원칙 1. 중앙(e4·d4·e5·d5)을 차지하세요. 중앙의 폰은 기물이 나올 길을 열고 상대 기물을 몰아냅니다.',
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        marks: ['e4', 'd4', 'e5', 'd5'],
        task: { kind: 'move', answers: ['e2e4', 'd2d4', 'c2c4', 'g1f3'], prompt: '중앙을 노리는 첫 수를 두세요.', success: '좋은 출발이에요.', free: true },
      },
      {
        text: '원칙 2. 나이트와 비숍을 먼저 꺼내세요(전개). 같은 기물을 두 번 움직이거나 퀸을 일찍 꺼내지 마세요.',
        moves: 'e4 e5',
        task: { kind: 'move', answers: ['g1f3', 'b1c3', 'f1c4', 'f1b5'], prompt: '기물을 하나 전개하세요.', success: '기물이 싸움에 참여했어요.', free: true },
      },
      {
        text: '퀸이 일찍 나와 f7을 노리는 함정(스콜라스 메이트)을 조심하세요. Qxf7#를 막아야 합니다.',
        moves: 'e4 e5 Bc4 Nc6 Qh5',
        arrows: [['h5', 'f7'], ['c4', 'f7']],
        task: { kind: 'move', answers: ['g7g6', 'd8e7', 'd8f6'], prompt: '흑: f7을 지키세요.', success: '막았어요! 이제 퀸을 몰아내며 전개하면 흑이 좋아져요.', hint: 'Nf6??는 Qxf7#로 끝나요.' },
      },
      {
        text: '원칙 3. 빨리 캐슬링해서 킹을 안전하게, 룩을 중앙으로.',
        moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5',
        task: { kind: 'move', answers: ['e1g1'], prompt: '캐슬링하세요.', success: '킹은 안전하고 룩이 곧 중앙으로 나올 수 있어요.', free: true },
      },
    ],
  },
];

/** 직접 쓴 강의 + Lichess 퍼즐로 만든 전술·패턴 강의 */
export const LESSONS: Lesson[] = [...BASE_LESSONS, ...PUZZLE_LESSONS];

/** 단계의 시작 FEN */
export function stepFen(s: Step): string {
  if (s.fen) return s.fen;
  const c = new Chess();
  for (const san of (s.moves ?? '').split(' ').filter(Boolean)) c.move(san);
  return c.fen();
}

export function lessonById(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id);
}
