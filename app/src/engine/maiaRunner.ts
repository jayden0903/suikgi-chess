// Maia 실행기: 브라우저에서는 웹 워커(화면이 멈추지 않게), 노드(측정 도구)에서는 직접 실행하도록 바꿔 끼울 수 있음
export type MaiaLevel = 1100 | 1300 | 1500 | 1700 | 1900;
export type MaiaPolicy = { uci: string; p: number }[];
type Backend = (level: MaiaLevel, fens: string[]) => Promise<MaiaPolicy>;

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, { res: (p: MaiaPolicy) => void; rej: (e: Error) => void }>();

function workerBackend(level: MaiaLevel, fens: string[]): Promise<MaiaPolicy> {
  if (!worker) {
    worker = new Worker(new URL('./maia.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; policy?: MaiaPolicy; error?: string }>) => {
      const h = pending.get(e.data.id);
      if (!h) return;
      pending.delete(e.data.id);
      if (e.data.policy) h.res(e.data.policy);
      else h.rej(new Error(e.data.error ?? 'maia error'));
    };
    worker.onerror = (e) => {
      for (const h of pending.values()) h.rej(new Error(e.message || 'maia worker error'));
      pending.clear();
      worker?.terminate();
      worker = null; // 다음 요청에서 다시 만듦
    };
  }
  const id = ++seq;
  const base = new URL('maia/', document.baseURI).href;
  return new Promise((res, rej) => {
    // 신경망을 못 받거나 워커가 멈추면 엔진 모델로 넘어가도록 시간 제한
    const timer = setTimeout(() => {
      if (pending.delete(id)) rej(new Error('Maia 응답 시간 초과'));
    }, 12_000);
    pending.set(id, {
      res: (p) => (clearTimeout(timer), res(p)),
      rej: (e) => (clearTimeout(timer), rej(e)),
    });
    worker!.postMessage({ id, level, fens, base });
  });
}

let backend: Backend = workerBackend;
export function setMaiaBackend(b: Backend) {
  backend = b;
}
export function maiaPolicy(level: MaiaLevel, fens: string[]): Promise<MaiaPolicy> {
  return backend(level, fens);
}
