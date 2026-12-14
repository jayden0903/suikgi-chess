// Stockfish(WASM) Web Worker 래퍼
// - 엔진 하나를 앱 전체가 공유(아이폰 메모리 고려)
// - 우선순위 큐: 더 높은 우선순위 작업이 오면 진행 중인 낮은 작업을 멈추고(선점) 나중에 다시 실행
// - 태그 단위 취소, 워커 장애 시 대기 작업 전부 실패 처리 후 다음 요청에서 재시작
// - 모든 평가값은 "백 기준"으로 정규화

export interface Score {
  cp?: number; // 센티폰(백 기준)
  mate?: number; // +N: 백이 N수 메이트, -N: 흑이 N수 메이트
}

export interface EngineLine {
  uci: string;
  pv: string[];
  score: Score;
  depth: number;
}

export interface AnalysisResult {
  fen: string;
  bestmove: string | null;
  lines: EngineLine[];
}

export interface AnalyzeOptions {
  depth?: number;
  movetime?: number;
  multipv?: number;
  /** 숫자면 강도 제한(UCI_Elo), null/생략이면 전력 */
  limitElo?: number | null;
  priority?: number; // 높을수록 먼저
  tag?: string; // 취소용 태그
  /** 탐색 중간 결과(깊이가 오를 때마다) — 분석 보드 실시간 표시용 */
  onInfo?: (lines: EngineLine[], depth: number) => void;
}

export interface WorkerLike {
  postMessage(msg: string): void;
  terminate(): void;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onerror: ((ev: { message?: string }) => void) | null;
}

interface Job {
  fen: string;
  opts: AnalyzeOptions;
  resolve: (r: AnalysisResult) => void;
  reject: (e: Error) => void;
  lines: Map<number, EngineLine>;
  cancelled: boolean;
  preempted: boolean;
}

export class EngineCancelled extends Error {
  constructor() {
    super('engine job cancelled');
    this.name = 'EngineCancelled';
  }
}

export class EngineFailed extends Error {
  constructor(msg: string) {
    super(msg);
    this.name = 'EngineFailed';
  }
}

export const isCancel = (e: unknown) => e instanceof EngineCancelled;

const STARTUP_TIMEOUT = 20_000;

export class StockfishEngine {
  private worker: WorkerLike | null = null;
  private ready: Promise<void> | null = null;
  private queue: Job[] = [];
  private current: Job | null = null;
  private waiters: { token: string; fn: () => void }[] = [];
  private multiPv = 1;
  private limitElo: number | null = null;

  constructor(private readonly createWorker: () => WorkerLike) {}

  /** 미리 로드(첫 대국을 빠르게) */
  warmup(): Promise<void> {
    return this.ensure();
  }

  analyze(fen: string, opts: AnalyzeOptions = {}): Promise<AnalysisResult> {
    return new Promise<AnalysisResult>((resolve, reject) => {
      const job: Job = { fen, opts, resolve, reject, lines: new Map(), cancelled: false, preempted: false };
      this.enqueue(job);
      this.ensure().then(
        () => this.pump(),
        (e: Error) => {
          this.queue = this.queue.filter((j) => j !== job);
          reject(e);
        },
      );
    });
  }

  /** 태그가 일치하는(생략 시 전부) 대기/진행 작업 취소 */
  cancel(tag?: string) {
    const match = (j: Job) => tag === undefined || j.opts.tag === tag;
    const removed = this.queue.filter(match);
    this.queue = this.queue.filter((j) => !match(j));
    for (const j of removed) j.reject(new EngineCancelled());
    if (this.current && match(this.current) && !this.current.cancelled) {
      this.current.cancelled = true;
      if (!this.current.preempted) this.send('stop');
    }
  }

  /** 테스트·진단용 */
  get pending() {
    return this.queue.length + (this.current ? 1 : 0);
  }

  private prio(j: Job) {
    return j.opts.priority ?? 0;
  }

  private enqueue(job: Job) {
    let i = this.queue.findIndex((j) => this.prio(j) < this.prio(job));
    if (i < 0) i = this.queue.length;
    this.queue.splice(i, 0, job);
  }

  private send(cmd: string) {
    this.worker?.postMessage(cmd);
  }

  private waitFor(token: string): Promise<void> {
    return new Promise((res) => this.waiters.push({ token, fn: res }));
  }

  private ensure(): Promise<void> {
    if (this.ready) return this.ready;
    const p = new Promise<void>((resolve, reject) => {
      let w: WorkerLike;
      try {
        w = this.createWorker();
      } catch (e) {
        reject(new EngineFailed('엔진을 시작할 수 없습니다: ' + (e as Error).message));
        return;
      }
      this.worker = w;
      const timer = setTimeout(() => {
        reject(new EngineFailed('엔진 응답이 없습니다(시간 초과).'));
        this.fail(new EngineFailed('엔진 시작 시간 초과'));
      }, STARTUP_TIMEOUT);
      w.onmessage = (ev) => this.onLine(typeof ev.data === 'string' ? ev.data : String(ev.data));
      w.onerror = (ev) => {
        clearTimeout(timer);
        const err = new EngineFailed('엔진 오류: ' + (ev?.message ?? 'unknown'));
        reject(err);
        this.fail(err);
      };
      (async () => {
        const uciok = this.waitFor('uciok');
        this.send('uci');
        await uciok;
        this.send('setoption name Hash value 32');
        this.send('setoption name UCI_LimitStrength value false');
        this.send('setoption name MultiPV value 1');
        const ok = this.waitFor('readyok');
        this.send('isready');
        await ok;
        clearTimeout(timer);
        resolve();
      })();
    });
    this.ready = p;
    return p;
  }

  /** 워커 장애: 모든 작업 실패, 다음 요청 때 새 워커로 재시작 */
  private fail(err: Error) {
    const jobs = [...this.queue, ...(this.current ? [this.current] : [])];
    this.queue = [];
    this.current = null;
    for (const j of jobs) j.reject(err);
    try {
      this.worker?.terminate();
    } catch {
      /* ignore */
    }
    this.worker = null;
    this.ready = null;
    this.waiters = [];
    this.multiPv = 1;
    this.limitElo = null;
  }

  private pump() {
    if (!this.worker) return;
    if (this.current) {
      // 선점: 더 급한 작업이 기다리면 현재 검색을 멈추고 나중에 다시 실행
      const next = this.queue[0];
      const cur = this.current;
      if (next && this.prio(next) > this.prio(cur) && !cur.preempted && !cur.cancelled) {
        cur.preempted = true;
        this.send('stop');
      }
      return;
    }
    const job = this.queue.shift();
    if (!job) return;
    this.current = job;
    const multipv = Math.max(1, job.opts.multipv ?? 1);
    if (multipv !== this.multiPv) {
      this.send(`setoption name MultiPV value ${multipv}`);
      this.multiPv = multipv;
    }
    const elo = job.opts.limitElo ?? null;
    if (elo !== this.limitElo) {
      if (elo === null) this.send('setoption name UCI_LimitStrength value false');
      else {
        this.send('setoption name UCI_LimitStrength value true');
        this.send(`setoption name UCI_Elo value ${Math.round(elo)}`);
      }
      this.limitElo = elo;
    }
    this.send(`position fen ${job.fen}`);
    if (job.opts.movetime) this.send(`go movetime ${job.opts.movetime}`);
    else this.send(`go depth ${job.opts.depth ?? 12}`);
  }

  private onLine(line: string) {
    for (const w of this.waiters.filter((x) => line.startsWith(x.token))) {
      this.waiters = this.waiters.filter((x) => x !== w);
      w.fn();
    }
    const job = this.current;
    if (!job) return;
    if (line.startsWith('info ') && line.includes(' pv ')) {
      if (job.preempted || line.includes(' lowerbound') || line.includes(' upperbound')) return;
      const parsed = parseInfo(line, job.fen.split(' ')[1] === 'b');
      if (parsed) {
        job.lines.set(parsed.mpv, parsed.line);
        // 같은 깊이의 multipv가 모두 모였을 때 알림
        const want = Math.max(1, job.opts.multipv ?? 1);
        if (job.opts.onInfo && !job.cancelled && (parsed.mpv === want || parsed.mpv === job.lines.size)) {
          const lines = [...job.lines.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
          if (lines.every((l) => l.depth === parsed.line.depth)) job.opts.onInfo(lines, parsed.line.depth);
        }
      }
      return;
    }
    if (line.startsWith('bestmove')) {
      this.current = null;
      if (job.cancelled) job.reject(new EngineCancelled());
      else if (job.preempted) {
        job.preempted = false;
        job.lines.clear();
        this.enqueue(job);
      } else {
        const bm = line.split(/\s+/)[1];
        const lines = [...job.lines.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
        job.resolve({ fen: job.fen, bestmove: bm && bm !== '(none)' ? bm : null, lines });
      }
      this.pump();
    }
  }
}

function num(line: string, key: string): number | undefined {
  const m = line.match(new RegExp(`(?:^| )${key} (-?\\d+)`));
  return m ? parseInt(m[1], 10) : undefined;
}

/** UCI info 줄 파싱(점수는 백 기준으로 변환) */
export function parseInfo(line: string, blackToMove: boolean): { mpv: number; line: EngineLine } | null {
  const depth = num(line, 'depth');
  const pvStr = line.split(' pv ')[1];
  if (depth === undefined || !pvStr) return null;
  const mpv = num(line, 'multipv') ?? 1;
  const cp = num(line, 'score cp');
  const mate = num(line, 'score mate');
  const sgn = blackToMove ? -1 : 1;
  const pv = pvStr.trim().split(/\s+/);
  const score: Score = mate !== undefined ? { mate: sgn * mate } : { cp: sgn * (cp ?? 0) };
  return { mpv, line: { uci: pv[0], pv, score, depth } };
}

function browserWorker(): WorkerLike {
  const url = new URL('engine/stockfish-19-lite-single.js', document.baseURI).href;
  return new Worker(url) as unknown as WorkerLike;
}

export const engine = new StockfishEngine(browserWorker);
