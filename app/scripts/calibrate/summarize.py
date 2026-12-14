"""분석 결과(JSONL) 요약: 레이팅 구간(또는 봇)별 정확도 중앙값·평균, 100수당 블런더."""
import json, sys, statistics as st
from collections import defaultdict

def rows(path):
    for line in open(path):
        r = json.loads(line)
        for side in ('w', 'b'):
            s = r[side]
            if s['n'] < 10: continue
            yield r, s

def summarize(path, key):
    g = defaultdict(list)
    for r, s in rows(path):
        g[key(r)].append(s)
    out = {}
    for k in sorted(g):
        v = g[k]
        moves = sum(x['n'] for x in v)
        out[k] = dict(n=len(v), acc_med=st.median(x['acc'] for x in v), acc_mean=st.mean(x['acc'] for x in v),
                      blunder100=100 * sum(x['blunders'] for x in v) / moves, acpl_med=st.median(x['acpl'] for x in v),
                      big100=100 * sum(1 for x in v for z in x.get('sizes', []) if z >= 500) / moves,
                      queen100=100 * sum(1 for x in v for z in x.get('sizes', []) if z >= 800) / moves)
    return out

if __name__ == '__main__':
    path, mode = sys.argv[1], sys.argv[2]
    key = (lambda r: int(r['elo'] // 100) * 100) if mode == 'human' else (lambda r: r['bot'])
    for k, v in summarize(path, key).items():
        print(f"{k!s:>9} n={v['n']:4d} acc_mean={v['acc_mean']:5.1f} blunder/100={v['blunder100']:5.2f} 500cp+/100={v['big100']:5.2f} 800cp+/100={v['queen100']:5.2f}")
