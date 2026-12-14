"""리뷰의 '게임 레이팅' 추정표: 한 게임 정확도 → chess.com 래피드 레이팅(사람 데이터의 정확도 구간별 레이팅 중앙값).
표본은 Lichess 500~2200 구간에서 구간마다 같은 수를 뽑은 것."""
import json, sys, statistics as st
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from fit import li2cc

pts = []
for line in open(sys.argv[1]):
    r = json.loads(line)
    if not (500 <= r['elo'] < 2300): continue
    for side in 'wb':
        s = r[side]
        if s['n'] >= 15: pts.append((s['acc'], r['elo']))
edges = [0, 50, 55, 60, 65, 70, 74, 78, 82, 85, 88, 91, 94, 101]
for lo, hi in zip(edges, edges[1:]):
    v = [e for a, e in pts if lo <= a < hi]
    if len(v) < 15: continue
    accm = st.median(a for a, e in pts if lo <= a < hi)
    print(f'[{accm:5.1f}, {round(li2cc(st.median(v)) / 10) * 10:5.0f}],  // n={len(v)} Lichess 중앙값 {st.median(v):.0f}')
