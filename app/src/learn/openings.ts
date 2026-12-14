// 오프닝 학습 데이터(주요 수순 + 핵심 아이디어). 수순은 tests/learn.test.ts에서 합법성과 엔진 평가로 검증합니다.
import type { Color } from 'chess.js';

export interface StudyOpening {
  id: string;
  name: string;
  side: Color; // 내가 두는 색
  eco: string;
  line: string; // SAN 수순(공백 구분)
  ideas: string[];
}

export const STUDY_OPENINGS: StudyOpening[] = [
  // ───── 백 ─────
  {
    id: 'italian',
    name: '이탈리안 게임 (지우오코 피아니시모)',
    side: 'w',
    eco: 'C50',
    line: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 a4',
    ideas: [
      '비숍이 c4에서 흑의 약한 f7을 노립니다.',
      'c3·d3로 중앙을 단단히 받치고, 나중에 d4로 중앙을 엽니다.',
      'a4는 흑의 …b5로 비숍이 밀려나는 것을 막는 예방 수예요.',
    ],
  },
  {
    id: 'ruy',
    name: '루이 로페즈 (클로즈드)',
    side: 'w',
    eco: 'C84',
    line: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3',
    ideas: [
      'Bb5는 e5 폰을 지키는 c6 나이트에 압박을 줍니다.',
      'c3 다음 d4로 큰 중앙을 만드는 것이 백의 계획이에요.',
      'h3는 흑 비숍의 …Bg4 핀을 미리 막습니다.',
    ],
  },
  {
    id: 'qgd-w',
    name: '퀸즈 갬빗 (거절 변화)',
    side: 'w',
    eco: 'D55',
    line: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4',
    ideas: [
      'c4로 흑의 d5 폰을 흔들어 중앙을 차지하려는 갬빗입니다.',
      'Bg5는 f6 나이트를 핀해서 d5에 대한 흑의 수비를 약하게 해요.',
      '백은 퀸사이드에서 공간을, 흑은 …c5나 …e5로 반격을 노립니다.',
    ],
  },
  {
    id: 'london',
    name: '런던 시스템',
    side: 'w',
    eco: 'D02',
    line: 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3 O-O Bd3',
    ideas: [
      '비숍을 e3 폰보다 먼저 f4로 꺼내는 것이 핵심(나중엔 갇혀요).',
      'c3·d4·e3 폰 삼각형으로 단단한 구조를 만듭니다.',
      '같은 배치를 거의 모든 흑 수비에 쓸 수 있어 외울 것이 적어요.',
    ],
  },
  {
    id: 'scotch',
    name: '스카치 게임',
    side: 'w',
    eco: 'C45',
    line: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4',
    ideas: [
      '3.d4로 바로 중앙을 열어 빠른 전개 싸움을 만듭니다.',
      'Nxc6 bxc6 후 e5로 흑 나이트를 쫓아내며 공간을 얻어요.',
      'c4로 d5 나이트를 몰아내면 흑 기물이 어색해집니다.',
    ],
  },

  // ───── 흑 (1.e4 상대) ─────
  {
    id: 'najdorf',
    name: '시실리안 나이도르프',
    side: 'b',
    eco: 'B90',
    line: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2 O-O O-O-O Nbd7',
    ideas: [
      '…c5로 비대칭 구조를 만들어 이기려는 흑의 가장 날카로운 수비예요.',
      '…a6는 백 나이트·비숍이 b5로 오는 것을 막고 …b5 반격을 준비합니다.',
      '서로 반대쪽으로 캐슬링하면 누가 먼저 공격하느냐의 경주가 돼요.',
    ],
  },
  {
    id: 'french',
    name: '프렌치 디펜스 (어드밴스)',
    side: 'b',
    eco: 'C02',
    line: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 c4 Nbd2 Na5',
    ideas: [
      '…e6·…d5로 단단한 진영을 만들고 백의 중앙 폰 사슬을 공격합니다.',
      '…c5와 …Qb6로 사슬의 밑동인 d4를 노려요.',
      '흑의 약점은 c8 비숍이 폰들에 갇히기 쉽다는 것.',
    ],
  },
  {
    id: 'caro',
    name: '카로칸 디펜스 (클래시컬)',
    side: 'b',
    eco: 'B19',
    line: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6',
    ideas: [
      '프렌치와 달리 c8 비숍을 폰 사슬 밖(f5)으로 먼저 꺼냅니다.',
      '구조가 매우 단단해 실수가 적고, 엔드게임에서 강해요.',
      'h4–h5로 쫓아오는 비숍은 h7로 물러나 나중에 교환합니다.',
    ],
  },
  {
    id: 'scandi',
    name: '스칸디나비안 디펜스',
    side: 'b',
    eco: 'B01',
    line: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5 Bd2 e6',
    ideas: [
      '1…d5로 바로 중앙 싸움을 겁니다. 외울 이론이 적어요.',
      '퀸이 a5로 피해 핀과 압박을 노립니다.',
      '…c6·…Bf5·…e6로 카로칸과 비슷한 단단한 진영을 만들어요.',
    ],
  },

  // ───── 흑 (1.d4 상대) ─────
  {
    id: 'qgd-b',
    name: '퀸즈 갬빗 거절',
    side: 'b',
    eco: 'D37',
    line: 'd4 d5 c4 e6 Nc3 Nf6 Nf3 Be7 Bf4 O-O e3 c5',
    ideas: [
      '…e6로 d5를 지키며 고전적인 단단한 진영을 만듭니다.',
      '캐슬링을 마친 뒤 …c5로 백의 중앙에 반격해요.',
      '흑의 숙제는 c8 비숍을 어떻게 활용하느냐입니다.',
    ],
  },
  {
    id: 'slav',
    name: '슬라브 디펜스',
    side: 'b',
    eco: 'D17',
    line: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O',
    ideas: [
      '…c6로 d5를 지켜 c8 비숍의 길을 막지 않습니다.',
      '…dxc4로 폰을 받고 …Bf5로 비숍을 먼저 꺼내요.',
      '…Bb4로 c3 나이트를 핀하며 e4 진출을 견제합니다.',
    ],
  },
  {
    id: 'kid',
    name: '킹스 인디언 디펜스',
    side: 'b',
    eco: 'E97',
    line: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7',
    ideas: [
      '백에게 중앙을 내주고 나중에 …e5·…f5로 공격하는 하이퍼모던 수비입니다.',
      'g7 비숍이 긴 대각선을 지배해요.',
      '중앙이 닫히면 흑은 킹사이드(…f5–f4), 백은 퀸사이드에서 공격합니다.',
    ],
  },
  {
    id: 'nimzo',
    name: '님조 인디언 디펜스',
    side: 'b',
    eco: 'E46',
    line: 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6',
    ideas: [
      '…Bb4로 c3 나이트를 핀해서 백의 e4 진출을 막습니다.',
      '필요하면 …Bxc3로 백에게 겹폰을 만들어 줘요.',
      '…d5·…c5로 중앙에 반격하는 유연한 수비입니다.',
    ],
  },
];

export function openingById(id: string): StudyOpening | undefined {
  return STUDY_OPENINGS.find((o) => o.id === id);
}
