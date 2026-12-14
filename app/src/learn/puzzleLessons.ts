// 자동 생성: scripts/learn/gen-puzzle-lessons.mjs (Lichess 퍼즐 DB, CC0). 직접 고치지 말고 스크립트를 고치세요.
import type { Lesson } from './lessons';

export const PUZZLE_LESSONS: Lesson[] = [
  {
    "id": "deflection",
    "cat": "전술",
    "title": "떼어내기(디플렉션)",
    "summary": "지키는 기물을 다른 곳으로 끌어내기",
    "steps": [
      {
        "text": "상대 기물이 중요한 칸이나 기물을 지키고 있으면, 그 기물이 다른 일을 하도록 강요해 자리를 비우게 할 수 있어요. 체크나 잡을 수밖에 없는 미끼가 대표적이에요. (예제 1: Lichess 퍼즐 1jaum)",
        "fen": "8/6p1/R3pk1p/8/2P1n1P1/1P3N2/1r3PKP/8 b - - 0 49",
        "last": [
          "b6",
          "a6"
        ],
        "follow": [
          "g2g1",
          "f2f3"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "b2f2"
          ],
          "prompt": "흑: 지키는 기물을 떼어내는 수를 찾으세요.",
          "success": "Rxf2+. 이어서 Kg1 Rxf3으로 마무리돼요."
        }
      },
      {
        "text": "예제 2 (Lichess 퍼즐 2XRNZ, 레이팅 794). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "8/6p1/2k3p1/3R3p/2K2P1P/2P3P1/r7/8 b - - 0 40",
        "last": [
          "d4",
          "c4"
        ],
        "follow": [
          "c4d3",
          "c6d5"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "a2a4"
          ],
          "prompt": "흑: 지키는 기물을 떼어내는 수를 찾으세요.",
          "success": "Ra4+. 이어서 Kd3 Kxd5로 마무리돼요."
        }
      },
      {
        "text": "예제 3 (Lichess 퍼즐 0gw8Y, 레이팅 824). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "2k5/Kn4pp/1P1P4/5p2/4p3/B6P/8/8 w - - 0 59",
        "last": [
          "e5",
          "e4"
        ],
        "follow": [
          "c8d7",
          "a7b7"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "d6d7"
          ],
          "prompt": "백: 지키는 기물을 떼어내는 수를 찾으세요.",
          "success": "d7+. 이어서 Kxd7 Kxb7로 마무리돼요."
        }
      }
    ]
  },
  {
    "id": "attraction",
    "cat": "전술",
    "title": "끌어들이기(어트랙션)",
    "summary": "상대 킹·기물을 나쁜 칸으로 유인",
    "steps": [
      {
        "text": "희생으로 상대 기물(특히 킹)을 원하는 칸으로 끌어들인 뒤, 그 칸에서 포크·메이트 같은 전술을 거는 방법이에요. (예제 1: Lichess 퍼즐 1eNPh)",
        "fen": "3r1r1k/2p1q1pp/1p1p1p2/4n3/1P2P3/1B5R/P5PP/3Q1R1K w - - 6 27",
        "last": [
          "a8",
          "d8"
        ],
        "follow": [
          "h8h7",
          "d1h5"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "h3h7"
          ],
          "prompt": "백: 상대를 나쁜 칸으로 끌어들이는 수를 찾으세요.",
          "success": "Rxh7+. 이어서 Kxh7 Qh5#로 메이트!"
        }
      },
      {
        "text": "예제 2 (Lichess 퍼즐 05hMr, 레이팅 1123). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "5rk1/p2b2p1/1p1Np1Qp/3p4/3Pp3/P1P4P/3q2PK/5R2 w - - 1 39",
        "last": [
          "e8",
          "f8"
        ],
        "follow": [
          "g8f8",
          "g6f7"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "f1f8"
          ],
          "prompt": "백: 상대를 나쁜 칸으로 끌어들이는 수를 찾으세요.",
          "success": "Rxf8+. 이어서 Kxf8 Qf7#로 메이트!"
        }
      },
      {
        "text": "예제 3 (Lichess 퍼즐 3AfBf, 레이팅 1158). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "3r2k1/R1p2ppp/8/8/2q1r3/6Q1/5PPP/2B2RK1 b - - 1 25",
        "last": [
          "e3",
          "g3"
        ],
        "follow": [
          "g1f1",
          "d8d1"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "c4f1"
          ],
          "prompt": "흑: 상대를 나쁜 칸으로 끌어들이는 수를 찾으세요.",
          "success": "Qxf1+. 이어서 Kxf1 Rd1#로 메이트!"
        }
      }
    ]
  },
  {
    "id": "trapped",
    "cat": "전술",
    "title": "갇힌 기물",
    "summary": "도망칠 칸이 없는 기물 잡기",
    "steps": [
      {
        "text": "상대 기물이 갈 수 있는 칸이 모두 막혀 있으면, 공격만 해도 그 기물을 얻을 수 있어요. 가장자리로 나간 비숍·나이트·퀸이 자주 갇혀요. (예제 1: Lichess 퍼즐 1el47)",
        "fen": "8/p7/1p6/1P1PkPpp/P3P3/n1p2P1P/4K3/3B4 b - - 1 46",
        "last": [
          "f2",
          "e2"
        ],
        "follow": [
          "d1c2",
          "a3c2"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "c3c2"
          ],
          "prompt": "흑: 갇힌 기물을 노리는 수를 찾으세요.",
          "success": "c2. 이어서 Bxc2 Nxc2로 마무리돼요."
        }
      },
      {
        "text": "예제 2 (Lichess 퍼즐 2HAsp, 레이팅 1294). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "r3k2r/pppqbpQp/3p4/8/4P1n1/2N5/PPP2PPP/R1B1R1K1 b kq - 0 11",
        "last": [
          "d4",
          "g7"
        ],
        "follow": [
          "g7f6",
          "g4f6"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "e7f6"
          ],
          "prompt": "흑: 갇힌 기물을 노리는 수를 찾으세요.",
          "success": "Bf6. 이어서 Qxf6 Nxf6으로 마무리돼요."
        }
      }
    ]
  },
  {
    "id": "intermezzo",
    "cat": "전술",
    "title": "중간수(인터메조)",
    "summary": "되잡기 전에 더 센 수 먼저",
    "steps": [
      {
        "text": "상대가 기물을 잡으면 바로 되잡고 싶어지지만, 그 전에 체크나 더 큰 위협을 끼워 넣으면 더 많은 것을 얻을 때가 있어요. (예제 1: Lichess 퍼즐 3gXDE)",
        "fen": "rnbqk2r/p4ppp/5b2/2pQ4/8/P1N2N2/1P2PPPP/R3KB1R b KQkq - 0 10",
        "last": [
          "d1",
          "d5"
        ],
        "follow": [
          "b2c3",
          "d8d5"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "f6c3"
          ],
          "prompt": "흑: 바로 되잡지 말고 더 강한 수를 찾으세요.",
          "success": "Bxc3+. 이어서 bxc3 Qxd5로 마무리돼요."
        }
      },
      {
        "text": "예제 2 (Lichess 퍼즐 091Wn, 레이팅 1031). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "rnbqk2r/pp3pp1/5b1p/2pB4/8/2NP2P1/PPP2P1P/R2QK1NR b KQkq - 0 9",
        "last": [
          "g2",
          "d5"
        ],
        "follow": [
          "b2c3",
          "d8d5"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "f6c3"
          ],
          "prompt": "흑: 바로 되잡지 말고 더 강한 수를 찾으세요.",
          "success": "Bxc3+. 이어서 bxc3 Qxd5로 마무리돼요."
        }
      },
      {
        "text": "예제 3 (Lichess 퍼즐 1kNC8, 레이팅 1175). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "2r3k1/1p3pp1/p1n3p1/6N1/2P2Q2/qP5P/5PP1/3rR1K1 w - - 0 27",
        "last": [
          "d8",
          "d1"
        ],
        "follow": [
          "g8h8",
          "e1d1"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "f4f7"
          ],
          "prompt": "백: 바로 되잡지 말고 더 강한 수를 찾으세요.",
          "success": "Qxf7+. 이어서 Kh8 Rxd1로 마무리돼요."
        }
      }
    ]
  },
  {
    "id": "doublecheck",
    "cat": "전술",
    "title": "더블 체크",
    "summary": "두 기물로 동시에 체크",
    "steps": [
      {
        "text": "앞 기물이 비키면서 체크하고, 뒤 기물도 체크가 되면 더블 체크예요. 막거나 잡아서는 피할 수 없어 킹이 움직여야만 해요. (예제 1: Lichess 퍼즐 25E5r)",
        "fen": "7k/1pr2p2/1q4pp/8/3R1P2/b1B3P1/2K3P1/3R4 w - - 1 33",
        "last": [
          "d7",
          "c7"
        ],
        "follow": [
          "h8h7",
          "d8h8"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "d4d8"
          ],
          "prompt": "백: 더블 체크(또는 그것으로 이어지는 수)를 찾으세요.",
          "success": "Rd8+. 이어서 Kh7 Rh8#로 메이트!"
        }
      },
      {
        "text": "예제 2 (Lichess 퍼즐 2SpNr, 레이팅 797). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "Q7/pp2kp2/3p3p/q5p1/1n6/5N2/PPb1PPPP/R3KB1R b KQ - 0 15",
        "last": [
          "h8",
          "a8"
        ],
        "task": {
          "kind": "mate",
          "prompt": "흑: 더블 체크(또는 그것으로 이어지는 수)를 찾으세요.",
          "success": "Nd3# — 체크메이트!"
        }
      },
      {
        "text": "예제 3 (Lichess 퍼즐 0FyRc, 레이팅 956). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "3rkb1r/ppq2ppp/2p2n2/8/4B1b1/5N2/PPP2PPP/R1BQR1K1 w k - 1 13",
        "last": [
          "a8",
          "d8"
        ],
        "task": {
          "kind": "mate",
          "prompt": "백: 더블 체크(또는 그것으로 이어지는 수)를 찾으세요.",
          "success": "Bxc6# — 체크메이트!"
        }
      }
    ]
  },
  {
    "id": "clearance",
    "cat": "전술",
    "title": "길 비우기·엑스레이",
    "summary": "내 기물의 길을 열고, 기물 너머를 노리기",
    "steps": [
      {
        "text": "내 기물이 다른 내 기물의 길을 막고 있으면, 그 기물을 템포 있게 비켜 길을 열 수 있어요(길 비우기). 상대 기물 너머의 칸까지 노리는 것을 엑스레이라고 해요. (예제 1: Lichess 퍼즐 1v5Ey)",
        "fen": "r4rk1/1pb2ppp/p2qpn2/3pn3/8/2P1PN1P/PPBBQPP1/R4RK1 b - - 5 16",
        "last": [
          "d4",
          "f3"
        ],
        "follow": [
          "g2f3",
          "d6h2"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "e5f3"
          ],
          "prompt": "흑: 길을 열거나 기물 너머를 노리는 수를 찾으세요.",
          "success": "Nxf3+. 이어서 gxf3 Qh2#로 메이트!"
        }
      },
      {
        "text": "예제 2 (Lichess 퍼즐 3fYJ4, 레이팅 626). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "5r1k/pp4p1/7p/4p3/5R2/8/PPP3PP/4qQ1K b - - 2 25",
        "last": [
          "c4",
          "f1"
        ],
        "follow": [
          "f4f1",
          "f8f1"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "e1f1"
          ],
          "prompt": "흑: 길을 열거나 기물 너머를 노리는 수를 찾으세요.",
          "success": "Qxf1+. 이어서 Rxf1 Rxf1#로 메이트!"
        }
      },
      {
        "text": "예제 3 (Lichess 퍼즐 1p7qQ, 레이팅 681). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "r4rk1/2pqnpbp/3p2p1/R2Pp3/Q1P1P3/5PP1/3BN1KP/5R2 b - - 2 20",
        "last": [
          "d1",
          "a4"
        ],
        "follow": [
          "a5a4",
          "a8a4"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "d7a4"
          ],
          "prompt": "흑: 길을 열거나 기물 너머를 노리는 수를 찾으세요.",
          "success": "Qxa4. 이어서 Rxa4 Rxa4로 마무리돼요."
        }
      }
    ]
  },
  {
    "id": "promotion",
    "cat": "엔드게임",
    "title": "승격 전술",
    "summary": "폰을 퀸으로 만드는 수단",
    "steps": [
      {
        "text": "승격 칸을 지키는 기물을 떼어내거나, 승격하면서 체크·포크를 거는 등 폰을 퀸으로 만드는 전술이에요. (예제 1: Lichess 퍼즐 2Nlse)",
        "fen": "3r2k1/p3Pppp/8/2p5/2p5/8/5PPP/2q2NK1 w - - 0 27",
        "last": [
          "b8",
          "d8"
        ],
        "task": {
          "kind": "mate",
          "prompt": "백: 폰을 승격시키는(또는 그 길을 여는) 수를 찾으세요.",
          "success": "exd8=Q# — 체크메이트!"
        }
      },
      {
        "text": "예제 2 (Lichess 퍼즐 1rJiT, 레이팅 757). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "R7/8/1PK5/8/8/6k1/7p/8 b - - 0 61",
        "last": [
          "h8",
          "a8"
        ],
        "follow": [
          "c6c7",
          "h1a8"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "h2h1q"
          ],
          "prompt": "흑: 폰을 승격시키는(또는 그 길을 여는) 수를 찾으세요.",
          "success": "h1=Q+. 이어서 Kc7 Qxa8로 마무리돼요."
        }
      },
      {
        "text": "예제 3 (Lichess 퍼즐 2rpq8, 레이팅 767). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "4B3/8/7p/1PK5/6kP/3p4/8/8 b - - 0 45",
        "last": [
          "b4",
          "b5"
        ],
        "follow": [
          "e8g6",
          "d2d1q"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "d3d2"
          ],
          "prompt": "흑: 폰을 승격시키는(또는 그 길을 여는) 수를 찾으세요.",
          "success": "d2. 이어서 Bg6 d1=Q로 마무리돼요."
        }
      }
    ]
  },
  {
    "id": "defense",
    "cat": "전술",
    "title": "방어 수 찾기",
    "summary": "위협을 먼저 막기",
    "steps": [
      {
        "text": "공격만 전술이 아니에요. 상대의 위협(체크·잡기·메이트)을 먼저 보고 막는 수를 찾는 것도 중요한 기술이에요. (예제 1: Lichess 퍼즐 3ppwl)",
        "fen": "8/8/p5p1/K6p/2N4k/8/P7/8 b - - 1 39",
        "last": [
          "b4",
          "a5"
        ],
        "follow": [
          "a5a6",
          "g5g4"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "g6g5"
          ],
          "prompt": "흑: 상대의 위협을 막는 최선의 수를 찾으세요.",
          "success": "g5. 이어서 Kxa6 g4로 마무리돼요."
        }
      },
      {
        "text": "예제 2 (Lichess 퍼즐 0CaOX, 레이팅 760). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "8/8/3pp1p1/8/1k1Q2KP/1p3P2/2r5/8 b - - 9 55",
        "last": [
          "b2",
          "d4"
        ],
        "follow": [
          "d4c4",
          "b4c4"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "c2c4"
          ],
          "prompt": "흑: 상대의 위협을 막는 최선의 수를 찾으세요.",
          "success": "Rc4. 이어서 Qxc4+ Kxc4로 마무리돼요."
        }
      },
      {
        "text": "예제 3 (Lichess 퍼즐 2k5ik, 레이팅 899). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "8/1K1Q1k2/P4p1p/7P/8/8/3pr3/8 b - - 2 60",
        "last": [
          "d8",
          "d7"
        ],
        "follow": [
          "d7e7",
          "f7e7"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "e2e7"
          ],
          "prompt": "흑: 상대의 위협을 막는 최선의 수를 찾으세요.",
          "success": "Re7. 이어서 Qxe7+ Kxe7로 마무리돼요."
        }
      }
    ]
  },
  {
    "id": "matepatterns",
    "cat": "기본 체크메이트",
    "title": "메이트 패턴",
    "summary": "오페라·아나스타시아·필즈버리·훅 메이트",
    "steps": [
      {
        "text": "자주 나오는 메이트 모양을 알아 두면 실전에서 빨리 찾을 수 있어요. 오페라 메이트(룩+비숍으로 마지막 줄), 아나스타시아 메이트(나이트+룩으로 가장자리), 필즈버리 메이트(룩+비숍, 킹 앞이 열렸을 때), 훅 메이트(룩+나이트+폰). (예제 1: Lichess 퍼즐 2zJWS)",
        "fen": "4r1k1/5ppp/8/8/P1B5/5QPb/5P1P/4R1K1 b - - 0 25",
        "last": [
          "c1",
          "e1"
        ],
        "follow": [
          "c4f1",
          "e1f1"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "e8e1"
          ],
          "prompt": "흑: 메이트(또는 메이트로 이어지는 첫 수)를 찾으세요.",
          "success": "Rxe1+. 이어서 Bf1 Rxf1#로 메이트!"
        }
      },
      {
        "text": "예제 2 (Lichess 퍼즐 33nOU, 레이팅 565). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "r5k1/pp3p2/4r2p/8/7Q/4bP2/KPPnN1PP/3R3R b - - 0 24",
        "last": [
          "a1",
          "a2"
        ],
        "follow": [
          "h4a4",
          "a6a4"
        ],
        "task": {
          "kind": "move",
          "answers": [
            "e6a6"
          ],
          "prompt": "흑: 메이트(또는 메이트로 이어지는 첫 수)를 찾으세요.",
          "success": "Ra6+. 이어서 Qa4 Rxa4#로 메이트!"
        }
      },
      {
        "text": "예제 3 (Lichess 퍼즐 2VKjm, 레이팅 400). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "k7/1p6/p1p2pr1/P2p4/1P1B2P1/2P1R2P/6K1/3q4 w - - 0 42",
        "last": [
          "g7",
          "f6"
        ],
        "task": {
          "kind": "mate",
          "prompt": "백: 메이트(또는 메이트로 이어지는 첫 수)를 찾으세요.",
          "success": "Re8# — 체크메이트!"
        }
      },
      {
        "text": "예제 4 (Lichess 퍼즐 1PfEr, 레이팅 645). 노란 칸이 상대가 방금 둔 수예요.",
        "fen": "8/1p2r3/p1p2k2/P2pNp2/1P1P3r/4P1RP/6PK/8 w - - 1 57",
        "last": [
          "g7",
          "f6"
        ],
        "task": {
          "kind": "mate",
          "prompt": "백: 메이트(또는 메이트로 이어지는 첫 수)를 찾으세요.",
          "success": "Rg6# — 체크메이트!"
        }
      }
    ]
  }
];
