// Maia 웹 워커: 신경망을 받아 두고 정책(수별 확률)을 계산
import { movePolicy, parseMaia, type MaiaNet } from './maia';

const nets = new Map<number, Promise<MaiaNet>>();
function load(level: number, base: string): Promise<MaiaNet> {
  let p = nets.get(level);
  if (!p) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 10_000);
    p = fetch(`${base}maia-${level}.bin`, { signal: ctl.signal })
      .finally(() => clearTimeout(t))
      .then((r) => {
        if (!r.ok) throw new Error(`Maia ${level} 불러오기 실패 (${r.status})`);
        return r.arrayBuffer();
      })
      .then(parseMaia);
    p.catch(() => nets.delete(level));
    nets.set(level, p);
  }
  return p;
}

self.onmessage = async (e: MessageEvent<{ id: number; level: number; fens: string[]; base: string }>) => {
  const { id, level, fens, base } = e.data;
  try {
    const net = await load(level, base);
    (self as unknown as Worker).postMessage({ id, policy: movePolicy(net, fens) });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: String(err) });
  }
};
