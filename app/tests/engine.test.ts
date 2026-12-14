// 엔진 래퍼의 큐·선점·취소·장애 처리를 가짜 워커로 검증
import { describe, expect, it } from 'vitest';
import { EngineCancelled, EngineFailed, StockfishEngine, type WorkerLike } from '../src/engine/stockfish';

class FakeWorker implements WorkerLike {
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  onerror: ((ev: { message?: string }) => void) | null = null;
  log: string[] = [];
  searching: string | null = null;
  terminated = false;
  autoFinish = false;
  postMessage(msg: string) {
    this.log.push(msg);
    const reply = (l: string) => queueMicrotask(() => this.onmessage?.({ data: l }));
    if (msg === 'uci') reply('uciok');
    else if (msg === 'isready') reply('readyok');
    else if (msg.startsWith('position fen ')) this.searching = msg.slice(13);
    else if (msg.startsWith('go')) {
      if (this.autoFinish) this.finish();
    } else if (msg === 'stop') this.finish('stopmove');
  }
  /** 현재 검색을 끝냄(info + bestmove) */
  finish(best = 'e2e4') {
    const send = (l: string) => queueMicrotask(() => this.onmessage?.({ data: l }));
    send(`info depth 10 multipv 1 score cp 20 pv ${best}`);
    send(`bestmove ${best}`);
  }
  terminate() {
    this.terminated = true;
  }
}

const tick = () => new Promise((r) => setTimeout(r, 0));
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const BLACK = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

describe('StockfishEngine', () => {
  it('UCI 초기화 후 분석 결과를 돌려주고, 흑 차례 점수는 백 기준으로 뒤집음', async () => {
    const w = new FakeWorker();
    w.autoFinish = true;
    const e = new StockfishEngine(() => w);
    const r = await e.analyze(BLACK, { depth: 10 });
    expect(w.log.slice(0, 2)).toEqual(['uci', 'setoption name Hash value 32']);
    expect(r.bestmove).toBe('e2e4');
    expect(r.lines[0].score).toEqual({ cp: -20 });
  });

  it('높은 우선순위 작업이 오면 진행 중인 작업을 멈추고(선점) 나중에 다시 실행', async () => {
    const w = new FakeWorker();
    const e = new StockfishEngine(() => w);
    const order: string[] = [];
    const low = e.analyze(START, { depth: 20, priority: 0, tag: 'review' }).then(() => order.push('low'));
    await tick();
    await tick();
    const high = e.analyze(BLACK, { movetime: 100, priority: 10, tag: 'bot' }).then(() => order.push('high'));
    await tick();
    expect(w.log).toContain('stop'); // 선점
    await tick();
    await tick();
    // 이제 high 검색 중 → 끝내기
    expect(w.searching).toBe(BLACK);
    w.finish();
    await high;
    await tick();
    // low가 다시 실행됨
    expect(w.searching).toBe(START);
    w.finish();
    await low;
    expect(order).toEqual(['high', 'low']);
  });

  it('태그로 취소: 대기 작업과 진행 작업 모두 EngineCancelled로 거절', async () => {
    const w = new FakeWorker();
    const e = new StockfishEngine(() => w);
    const a = e.analyze(START, { tag: 'x' });
    const b = e.analyze(BLACK, { tag: 'x' });
    const c = e.analyze(START, { tag: 'y' });
    await tick();
    await tick();
    e.cancel('x');
    await expect(a).rejects.toBeInstanceOf(EngineCancelled);
    await expect(b).rejects.toBeInstanceOf(EngineCancelled);
    await tick();
    w.finish();
    await expect(c).resolves.toBeTruthy();
    expect(e.pending).toBe(0);
  });

  it('워커가 죽으면 모든 작업 실패 후, 다음 요청에서 새 워커로 재시작', async () => {
    const workers: FakeWorker[] = [];
    const e = new StockfishEngine(() => {
      const w = new FakeWorker();
      workers.push(w);
      return w;
    });
    const a = e.analyze(START);
    const b = e.analyze(BLACK);
    await tick();
    await tick();
    workers[0].onerror?.({ message: 'OOM' });
    await expect(a).rejects.toBeInstanceOf(EngineFailed);
    await expect(b).rejects.toBeInstanceOf(EngineFailed);
    expect(workers[0].terminated).toBe(true);
    workers.length; // 재시작
    const c = e.analyze(START);
    await tick();
    await tick();
    expect(workers.length).toBe(2);
    workers[1].finish();
    await expect(c).resolves.toBeTruthy();
  });

  it('MultiPV·강도 제한 옵션은 바뀔 때만 보냄', async () => {
    const w = new FakeWorker();
    w.autoFinish = true;
    const e = new StockfishEngine(() => w);
    await e.analyze(START, { multipv: 2, limitElo: 1600 });
    await e.analyze(START, { multipv: 2, limitElo: 1600 });
    await e.analyze(START, { multipv: 1 });
    const opts = w.log.filter((l) => l.startsWith('setoption') && !l.includes('Hash'));
    expect(opts).toEqual([
      'setoption name UCI_LimitStrength value false',
      'setoption name MultiPV value 1',
      'setoption name MultiPV value 2',
      'setoption name UCI_LimitStrength value true',
      'setoption name UCI_Elo value 1600',
      'setoption name MultiPV value 1',
      'setoption name UCI_LimitStrength value false',
    ]);
  });
});
