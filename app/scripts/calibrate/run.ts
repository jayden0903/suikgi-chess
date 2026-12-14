// 봇 레이팅 측정 도구(노드에서 실행: build.mjs로 번들 후 node)
//   play <botId> <games> <out.jsonl> [seed]   봇끼리(같은 봇) 대국 생성
//   analyze <in.jsonl> <out.jsonl> <shard> <shards>   모든 국면을 같은 깊이로 분석해 선수별 지표 기록
import { createRequire } from 'node:module';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { StockfishEngine, engine as appEngine, type Score, type WorkerLike } from '../../src/engine/stockfish';
import { chooseBotMove, getBot } from '../../src/engine/bots';
import { gameAccuracy, moveAccuracy, winFor } from '../../src/review/winprob';
import { setMaiaBackend, type MaiaLevel } from '../../src/engine/maiaRunner';
import { movePolicy, parseMaia, type MaiaNet } from '../../src/engine/maia';
import { fileURLToPath } from 'node:url';

// Maia: 노드에서는 파일을 직접 읽어 실행
const nets = new Map<MaiaLevel, MaiaNet>();
const maiaDir = fileURLToPath(new URL('../../public/maia/', import.meta.url));
setMaiaBackend(async (level, fens) => {
  let net = nets.get(level);
  if (!net) {
    const b = readFileSync(`${maiaDir}maia-${level}.bin`);
    net = parseMaia(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
    nets.set(level, net);
  }
  return movePolicy(net, fens);
});

const require = createRequire(import.meta.url);
const node = new StockfishEngine(() => {
  const w: WorkerLike = { onmessage: null, onerror: null, postMessage: (m: string) => sf.processCommand(m), terminate: () => sf.terminate?.() };
  const sf = require('stockfish')('lite-single', (l: string) => w.onmessage?.({ data: l }));
  return w;
});
Object.assign(appEngine, { analyze: node.analyze.bind(node), cancel: node.cancel.bind(node) });

const DEPTH = 12;

async function play(botId: string, games: number, out: string, cfgJson?: string, tag?: string) {
  const base = getBot(botId);
  // 설정을 바꿔 가며 측정(그리드 탐색용)
  const bot = cfgJson ? { ...base, cfg: { ...base.cfg, ...JSON.parse(cfgJson) } } : base;
  const label = tag ?? botId;
  for (let g = 0; g < games; g++) {
    const c = new Chess();
    const fens = [c.fen()];
    while (!c.isGameOver() && c.history().length < 200) {
      const { uci } = await chooseBotMove(bot, c.fen(), Math.random, fens);
      c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: (uci[4] as 'q') || undefined });
      fens.push(c.fen());
    }
    appendFileSync(out, JSON.stringify({ id: `${label}-${process.pid}-${g}`, bot: label, san: c.history() }) + '\n');
  }
}

/** 끝난 국면의 점수(백 기준): 메이트 당한 쪽이 0, 무승부 0.5 */
function terminal(c: Chess): Score | null {
  if (c.isCheckmate()) return { mate: c.turn() === 'w' ? -1 : 1 };
  if (c.isDraw()) return { cp: 0 };
  return null;
}

async function analyze(inp: string, out: string, shard: number, shards: number) {
  const lines = readFileSync(inp, 'utf8').trim().split('\n');
  writeFileSync(out, '');
  for (let i = shard; i < lines.length; i += shards) {
    const g = JSON.parse(lines[i]);
    const c = new Chess();
    const scores: Score[] = [];
    const movers: ('w' | 'b')[] = [];
    let ok = true;
    for (let k = 0; k <= g.san.length; k++) {
      const t = terminal(c);
      if (t) scores.push(t);
      else {
        const r = await node.analyze(c.fen(), { depth: DEPTH, multipv: 1 });
        scores.push(r.lines[0]?.score ?? { cp: 0 });
      }
      if (k === g.san.length) break;
      movers.push(c.turn());
      try {
        c.move(g.san[k]);
      } catch {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const res: Record<string, unknown> = { id: g.id, elo: g.elo, bot: g.bot, plies: g.san.length };
    for (const side of ['w', 'b'] as const) {
      const accs: number[] = [];
      const sizes: number[] = [];
      let blunders = 0,
        mistakes = 0,
        cpl = 0,
        n = 0;
      movers.forEach((m, k) => {
        if (m !== side) return;
        const before = winFor(scores[k], side);
        const after = winFor(scores[k + 1], side);
        accs.push(moveAccuracy(before, after));
        const d = (before - after) * 100;
        if (d >= 15) {
          blunders++;
          // 블런더 크기(cp, 둔 쪽 기준 손실). 메이트는 ±2000으로 봄
          const cv = (x: Score) => (x.mate !== undefined ? Math.sign(x.mate) * 2000 : Math.max(-2000, Math.min(2000, x.cp ?? 0)));
          sizes.push(Math.round((side === 'w' ? 1 : -1) * (cv(scores[k]) - cv(scores[k + 1]))));
        }
        else if (d >= 10) mistakes++;
        const cp = (s: Score) => (s.mate !== undefined ? Math.sign(s.mate) * 1000 : Math.max(-1000, Math.min(1000, s.cp ?? 0)));
        const sgn = side === 'w' ? 1 : -1;
        cpl += Math.max(0, sgn * (cp(scores[k]) - cp(scores[k + 1])));
        n++;
      });
      res[side] = { sizes, acc: gameAccuracy(accs), mean: accs.reduce((a, b) => a + b, 0) / Math.max(1, n), blunders, mistakes, acpl: cpl / Math.max(1, n), n };
    }
    appendFileSync(out, JSON.stringify(res) + '\n');
  }
}

/** 두 봇 맞대결(색 번갈아). 결과를 JSONL로: {a, b, aWhite, result} */
async function match(a: string, b: string, games: number, out: string) {
  const A = getBot(a),
    B = getBot(b);
  for (let g = 0; g < games; g++) {
    const aWhite = (g + process.pid) % 2 === 0;
    const c = new Chess();
    const fens = [c.fen()];
    while (!c.isGameOver() && c.history().length < 250) {
      const bot = (c.turn() === 'w') === aWhite ? A : B;
      const { uci } = await chooseBotMove(bot, c.fen(), Math.random, fens);
      c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: (uci[4] as 'q') || undefined });
      fens.push(c.fen());
    }
    const result = c.isCheckmate() ? (c.turn() === 'w' ? '0-1' : '1-0') : '1/2-1/2';
    appendFileSync(out, JSON.stringify({ a, b, aWhite, result, plies: c.history().length }) + '\n');
  }
}

const [mode, ...args] = process.argv.slice(2);
(async () => {
  if (mode === 'play') await play(args[0], Number(args[1]), args[2], args[3], args[4]);
  else if (mode === 'match') await match(args[0], args[1], Number(args[2]), args[3]);
  else if (mode === 'analyze') await analyze(args[0], args[1], Number(args[2]), Number(args[3]));
  node.cancel();
  process.exit(0);
})();
