// Lichess 퍼즐(CC0, public/puzzles/tactics.json)에서 강의용 예제를 뽑아 src/learn/puzzleLessons.ts 생성.
// 각 단계: 퍼즐의 첫 수(상대 수)를 둔 국면 → 정답 첫 수. 남은 수순은 성공 메시지에 보여 줌.
import { readFileSync, writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';

const data = JSON.parse(readFileSync(new URL('../../public/puzzles/tactics.json', import.meta.url), 'utf8'));
const byId = new Map(data.map((p) => [p[0], p]));

// [id, cat, title, summary, intro(첫 단계 앞 설명), ids, prompt, kind('move'|'mate')]
const LESSONS = [
  ['deflection', '전술', '떼어내기(디플렉션)', '지키는 기물을 다른 곳으로 끌어내기',
    '상대 기물이 중요한 칸이나 기물을 지키고 있으면, 그 기물이 다른 일을 하도록 강요해 자리를 비우게 할 수 있어요. 체크나 잡을 수밖에 없는 미끼가 대표적이에요.',
    ['1jaum', '2XRNZ', '0gw8Y'], '지키는 기물을 떼어내는 수를 찾으세요.'],
  ['attraction', '전술', '끌어들이기(어트랙션)', '상대 킹·기물을 나쁜 칸으로 유인',
    '희생으로 상대 기물(특히 킹)을 원하는 칸으로 끌어들인 뒤, 그 칸에서 포크·메이트 같은 전술을 거는 방법이에요.',
    ['1eNPh', '05hMr', '3AfBf'], '상대를 나쁜 칸으로 끌어들이는 수를 찾으세요.'],
  ['trapped', '전술', '갇힌 기물', '도망칠 칸이 없는 기물 잡기',
    '상대 기물이 갈 수 있는 칸이 모두 막혀 있으면, 공격만 해도 그 기물을 얻을 수 있어요. 가장자리로 나간 비숍·나이트·퀸이 자주 갇혀요.',
    ['1el47', '2HAsp'], '갇힌 기물을 노리는 수를 찾으세요.'],
  ['intermezzo', '전술', '중간수(인터메조)', '되잡기 전에 더 센 수 먼저',
    '상대가 기물을 잡으면 바로 되잡고 싶어지지만, 그 전에 체크나 더 큰 위협을 끼워 넣으면 더 많은 것을 얻을 때가 있어요.',
    ['3gXDE', '091Wn', '1kNC8'], '바로 되잡지 말고 더 강한 수를 찾으세요.'],
  ['doublecheck', '전술', '더블 체크', '두 기물로 동시에 체크',
    '앞 기물이 비키면서 체크하고, 뒤 기물도 체크가 되면 더블 체크예요. 막거나 잡아서는 피할 수 없어 킹이 움직여야만 해요.',
    ['25E5r', '2SpNr', '0FyRc'], '더블 체크(또는 그것으로 이어지는 수)를 찾으세요.'],
  ['clearance', '전술', '길 비우기·엑스레이', '내 기물의 길을 열고, 기물 너머를 노리기',
    '내 기물이 다른 내 기물의 길을 막고 있으면, 그 기물을 템포 있게 비켜 길을 열 수 있어요(길 비우기). 상대 기물 너머의 칸까지 노리는 것을 엑스레이라고 해요.',
    ['1v5Ey', '3fYJ4', '1p7qQ'], '길을 열거나 기물 너머를 노리는 수를 찾으세요.'],
  ['promotion', '엔드게임', '승격 전술', '폰을 퀸으로 만드는 수단',
    '승격 칸을 지키는 기물을 떼어내거나, 승격하면서 체크·포크를 거는 등 폰을 퀸으로 만드는 전술이에요.',
    ['2Nlse', '1rJiT', '2rpq8'], '폰을 승격시키는(또는 그 길을 여는) 수를 찾으세요.'],
  ['defense', '전술', '방어 수 찾기', '위협을 먼저 막기',
    '공격만 전술이 아니에요. 상대의 위협(체크·잡기·메이트)을 먼저 보고 막는 수를 찾는 것도 중요한 기술이에요.',
    ['3ppwl', '0CaOX', '2k5ik'], '상대의 위협을 막는 최선의 수를 찾으세요.'],
  ['matepatterns', '기본 체크메이트', '메이트 패턴', '오페라·아나스타시아·필즈버리·훅 메이트',
    '자주 나오는 메이트 모양을 알아 두면 실전에서 빨리 찾을 수 있어요. 오페라 메이트(룩+비숍으로 마지막 줄), 아나스타시아 메이트(나이트+룩으로 가장자리), 필즈버리 메이트(룩+비숍, 킹 앞이 열렸을 때), 훅 메이트(룩+나이트+폰).',
    ['2zJWS', '33nOU', '2VKjm', '1PfEr'], '메이트(또는 메이트로 이어지는 첫 수)를 찾으세요.'],
];

/** 기보 끝 글자를 읽는 소리 기준으로 '으로/로' (앱의 josa와 같은 규칙) */
function euro(san) {
  const ch = san.replace(/[+#!?]+$/, '').slice(-1).toLowerCase();
  const batchim = /[136780lmnr]/.test(ch);
  const rieul = /[178l]/.test(ch);
  return san + (batchim && !rieul ? '으로' : '로');
}

function stepFor(id, prompt) {
  const p = byId.get(id);
  if (!p) throw new Error('퍼즐 없음 ' + id);
  const [, fen, movesStr, rating] = p;
  const moves = movesStr.split(' ');
  const c = new Chess(fen);
  c.move({ from: moves[0].slice(0, 2), to: moves[0].slice(2, 4), promotion: moves[0][4] });
  const start = c.fen();
  const side = c.turn() === 'w' ? '백' : '흑';
  const sans = [];
  for (const u of moves.slice(1)) sans.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san);
  const single = moves.length === 2;
  const mate = single && sans[0].endsWith('#');
  const tail = sans.slice(1);
  const rest = tail.length
    ? ` 이어서 ${[...tail.slice(0, -1), euro(tail[tail.length - 1])].join(' ')}${tail[tail.length - 1].endsWith('#') ? ' 메이트!' : ' 마무리돼요.'}`
    : '';
  return {
    fen: start,
    task: mate
      ? { kind: 'mate', prompt: `${side}: ${prompt}`, success: `${sans[0]} — 체크메이트!` }
      : { kind: 'move', answers: [moves[1]], prompt: `${side}: ${prompt}`, success: `${sans[0]}.${rest}` },
    rating,
    id,
    last: [moves[0].slice(0, 2), moves[0].slice(2, 4)],
    follow: moves.slice(2),
  };
}

const out = LESSONS.map(([id, cat, title, summary, intro, ids, prompt]) => {
  const steps = ids.map((pid, k) => {
    const s = stepFor(pid, prompt);
    return {
      text: k === 0 ? intro : `예제 ${k + 1} (Lichess 퍼즐 ${s.id}, 레이팅 ${s.rating}). 노란 칸이 상대가 방금 둔 수예요.`,
      fen: s.fen,
      last: s.last,
      ...(s.follow.length ? { follow: s.follow } : {}),
      task: s.task,
    };
  });
  steps[0].text += ` (예제 1: Lichess 퍼즐 ${ids[0]})`;
  return { id, cat, title, summary, steps };
});

const ts = `// 자동 생성: scripts/learn/gen-puzzle-lessons.mjs (Lichess 퍼즐 DB, CC0). 직접 고치지 말고 스크립트를 고치세요.
import type { Lesson } from './lessons';

export const PUZZLE_LESSONS: Lesson[] = ${JSON.stringify(out, null, 2)};
`;
writeFileSync(new URL('../../src/learn/puzzleLessons.ts', import.meta.url), ts);
console.log(out.map((l) => `${l.title}: ${l.steps.length}단계`).join('\n'));
