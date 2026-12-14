"""강도 배율 탐색 결과에서 봇마다 목표 레이팅이 되는 배율을 보간.
입력: 사람 결과, 봇 결과(태그 '봇@배율'), grid.txt
출력: 봇별 (배율, 측정 레이팅) 점과 목표 배율, 그에 맞는 설정"""
import json, math, sys
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from fit import fit, li2cc
from summarize import summarize

TARGET = {'chick': 400, 'sprout': 700, 'squirrel': 1000, 'fox': 1300, 'wolf': 1600, 'eagle': 1900, 'dragon': 2300}
(a1, b1), (a2, b2) = fit(sys.argv[1])
res = summarize(sys.argv[2], lambda r: r['bot'])
grid = {}
for line in open(sys.argv[3]):
    b, tag, cfg = line.split(' ', 2)
    grid[tag] = (b, json.loads(cfg))

def rating(v):
    ra = (v['acc_mean'] - a1) / b1
    rb = (math.log(max(v['blunder100'], 0.3)) - a2) / b2
    return li2cc((ra + rb) / 2)

by = {}
for tag, v in res.items():
    b, cfg = grid[tag]
    f = float(tag.split('@')[1])
    by.setdefault(b, []).append((f, rating(v), v['n'], cfg))
for b, pts in by.items():
    pts.sort()
    xs = [math.log(f) for f, *_ in pts]; ys = [r for _, r, *_ in pts]
    mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
    slope = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sum((x - mx) ** 2 for x in xs)
    f = math.exp(mx + (TARGET[b] - my) / slope) if slope < 0 else float('nan')
    cfg0 = pts[1][3]; f0 = pts[1][0]
    t = round(cfg0['temp'] / f0 * f); p = round(min(.5, cfg0['blunder'] / f0 * f), 3)
    print(f"{b:9s} " + '  '.join(f'f{f_:.1f}:{r:5.0f}' for f_, r, *_ in pts) + f"  기울기 {slope:6.0f}/log  → 목표 {TARGET[b]} 배율 {f:.2f} (temp {t}, blunder {p}, depth {cfg0['depth']})")
