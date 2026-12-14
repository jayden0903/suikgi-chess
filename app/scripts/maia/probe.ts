// Maia 구현 검증: 사람 대국에서 (1) 수 종류→정책 평면 대응을 통계로 찾고 (2) 수 일치율을 잰다.
// 사용: node .probe.mjs <maia.bin> <human.jsonl> <eloMin> <eloMax> [rule50Scale]
import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { encode, forward, moveType, parseMaia, persp, setTypeToPlane, sqIndex, movePolicy } from '../../src/engine/maia';

const [bin, human, lo, hi, r50] = process.argv.slice(2);
const buf = readFileSync(bin);
const net = parseMaia(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const games = readFileSync(human, 'utf8')
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l))
  .filter((g) => g.elo >= +lo && g.elo < +hi);

type Sample = { fens: string[]; uci: string };
const samples: Sample[] = [];
for (const g of games) {
  const c = new Chess();
  const fens = [c.fen()];
  for (const san of g.san) {
    const m = c.move(san);
    samples.push({ fens: fens.slice(-8), uci: m.lan });
    fens.push(c.fen());
  }
}
// 앞 절반으로 대응 찾기, 뒤 절반으로 평가
const half = Math.floor(samples.length / 2);
const nFit = Math.min(half, 6000);
const S = Array.from({ length: 73 }, () => new Float64Array(80));
const N = new Int32Array(73);
const t0 = Date.now();
for (const s of samples.slice(0, nFit)) {
  const us = new Chess(s.fens[s.fens.length - 1]).turn();
  const logits = forward(net, encode(s.fens, r50 ? +r50 : 1));
  const f = persp(sqIndex(s.uci.slice(0, 2)), us),
    t = persp(sqIndex(s.uci.slice(2, 4)), us);
  const ty = moveType(f, t, s.uci[4]);
  let mean = 0;
  for (let p = 0; p < 80; p++) mean += logits[p * 64 + f] / 80;
  let sd = 0;
  for (let p = 0; p < 80; p++) sd += (logits[p * 64 + f] - mean) ** 2 / 80;
  sd = Math.sqrt(sd) || 1;
  for (let p = 0; p < 80; p++) S[ty][p] += (logits[p * 64 + f] - mean) / sd;
  N[ty]++;
}
console.log(`평균 ${((Date.now() - t0) / nFit).toFixed(1)}ms/국면, 표본 ${samples.length}`);
const map: number[] = [];
const lines: string[] = [];
for (let ty = 0; ty < 73; ty++) {
  let best = -1,
    bv = -1e9,
    second = -1e9;
  for (let p = 0; p < 80; p++) {
    const v = N[ty] ? S[ty][p] / N[ty] : 0;
    if (v > bv) {
      second = bv;
      bv = v;
      best = p;
    } else if (v > second) second = v;
  }
  map.push(N[ty] ? best : -1);
  if (N[ty]) lines.push(`${ty}:${best}(n${N[ty]},z${bv.toFixed(1)}/${second.toFixed(1)})`);
}
console.log(lines.join(' '));
console.log('MAP', JSON.stringify(map));
function evalWith(m: number[]) {
  setTypeToPlane(m);
  let hit = 0,
    n = 0;
  for (const s of samples.slice(half, half + 2000)) {
    if (movePolicy(net, s.fens)[0].uci === s.uci) hit++;
    n++;
  }
  return hit / n;
}
console.log('항등 대응 일치율', evalWith(Array.from({ length: 73 }, (_, i) => i)).toFixed(3));
console.log('찾은 대응 일치율', evalWith(map.map((p, i) => (p < 0 ? i : p))).toFixed(3));
