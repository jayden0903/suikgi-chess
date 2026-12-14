// 강의·오프닝 콘텐츠 검증: 합법성 + 실제 엔진으로 정답 확인
import { afterAll, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { Chess, type Square } from 'chess.js';
import { StockfishEngine, type WorkerLike } from '../src/engine/stockfish';
import { LESSONS, LESSON_CATS, stepFen } from '../src/learn/lessons';
import { STUDY_OPENINGS } from '../src/learn/openings';
import { winFor } from '../src/review/winprob';
import { terminalScore } from '../src/review/classify';
import { tryMove } from '../src/chess/util';

const require = createRequire(import.meta.url);
function nodeWorker(): WorkerLike {
  const w: WorkerLike = { onmessage: null, onerror: null, postMessage: (m: string) => sf.processCommand(m), terminate: () => sf.terminate?.() };
  const sf = require('stockfish')('lite-single', (l: string) => w.onmessage?.({ data: l }));
  return w;
}
const engine = new StockfishEngine(nodeWorker);
afterAll(() => engine.cancel());

const isSq = (s: string) => /^[a-h][1-8]$/.test(s);

async function scoreAfter(fen: string, uci: string) {
  const c = new Chess(fen);
  tryMove(c, uci);
  return terminalScore(c) ?? (await engine.analyze(c.fen(), { depth: 16 })).lines[0].score;
}

describe('강의 콘텐츠', () => {
  it('모든 강의가 분류에 속하고 id가 겹치지 않음', () => {
    const ids = LESSONS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of LESSONS) expect(LESSON_CATS as readonly string[]).toContain(l.cat);
  });

  for (const l of LESSONS)
    l.steps.forEach((s, i) => {
      it(`${l.title} #${i + 1}`, async () => {
        const fen = stepFen(s);
        const c = new Chess(fen);
        for (const [a, b] of s.arrows ?? []) expect(isSq(a) && isSq(b)).toBe(true);
        for (const m of s.marks ?? []) expect(isSq(m)).toBe(true);
        if (s.demo) {
          const d = new Chess(fen);
          for (const u of s.demo) expect(tryMove(d, u), `demo ${u}`).not.toBeNull();
        }
        const t = s.task;
        if (!t) return;
        expect(c.isGameOver()).toBe(false);
        const mover = c.turn();
        const legal = c.moves({ verbose: true });
        if (t.kind === 'mate') {
          expect(legal.some((m) => m.san.endsWith('#')), '메이트가 있어야 함').toBe(true);
        } else if (t.kind === 'check') {
          expect(legal.some((m) => /[+#]$/.test(m.san))).toBe(true);
        } else if (t.kind === 'practice') {
          const sc = (await engine.analyze(fen, { depth: 16 })).lines[0].score;
          const pov = mover === 'w' ? 1 : -1;
          const winning = (sc.mate !== undefined && sc.mate * pov > 0) || (sc.cp ?? 0) * pov >= 400;
          expect(winning, `이길 수 있는 장면 ${JSON.stringify(sc)}`).toBe(true);
        } else {
          for (const a of t.answers) expect(legal.some((m) => m.lan === a), `정답 ${a} 합법`).toBe(true);
          if (!t.free) {
            const best = (await engine.analyze(fen, { depth: 18 })).lines[0];
            const wBest = winFor(best.score, mover);
            for (const a of t.answers) {
              const w = winFor(await scoreAfter(fen, a), mover);
              // 초보자에게 흔한 정상 방어(예: 스콜라스 메이트 방어 …Qf6)는 6%까지 허용
              const tol = l.id === 'principles' ? 0.06 : 0.05;
              // 둘 다 확실히 이기는 수면(예: 대칭인 킹 이동) 작은 평가 차이는 무시
              if (!(wBest >= 0.9 && w >= 0.85)) expect(wBest - w, `${a}의 승률 손실(엔진 최선 ${best.uci})`).toBeLessThanOrEqual(tol);
            }
          }
        }
      }, 60_000);
    });
});

describe('오프닝 학습 수순', () => {
  for (const o of STUDY_OPENINGS)
    it(o.name, async () => {
      const c = new Chess();
      for (const san of o.line.split(' ')) {
        try {
          c.move(san);
        } catch {
          throw new Error(`${o.name}: 불법 수 ${san}`);
        }
      }
      expect(c.history().length).toBeGreaterThanOrEqual(10);
      // 내가 두는 색의 차례로 끝나야 연습 마지막이 상대 응수로 끝나지 않음 → 끝 수는 내 수
      const lastMover = c.history({ verbose: true }).at(-1)!.color;
      expect(lastMover).toBe(o.side);
      const sc = (await engine.analyze(c.fen(), { depth: 16 })).lines[0].score;
      expect(Math.abs(sc.cp ?? 9999), `${o.name} 끝 장면 평가 ${JSON.stringify(sc)}`).toBeLessThanOrEqual(150);
      expect(o.ideas.length).toBeGreaterThanOrEqual(2);
      void ('' as Square);
    }, 60_000);
});
