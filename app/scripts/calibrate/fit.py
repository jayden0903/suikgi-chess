"""사람 데이터로 레이팅→지표 곡선 맞추기, 봇 지표를 레이팅으로 역산.
- Lichess 레이팅 R에 대해 acc_mean ~ 선형, log(blunder/100) ~ 선형(최소제곱, 구간 표본수 가중)
- chess.com 래피드 환산: lucb3(2025) 래피드↔래피드 변환식"""
import json, math, sys
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from summarize import summarize

# Lichess 래피드 → chess.com 래피드: lucb3(2025) "Converting Chess.com to Lichess Ratings: A New Data-Driven Method"
# 같은 시간(10+0)·같은 엔진 깊이(13)로 7.5만 판의 수 정밀도를 맞춘 7차 다항식(래피드). 500~2600에서 단조.
_C = [-1.5643446939104476e-19, 1.9181728962123964e-15, -9.604852714700698e-12, 2.5310705975897389e-8,
      -3.7767766830985903e-5, 3.2037977111173628e-2, -1.3370078341728121e1, 2.2500120508668001e3]

def li2cc(r):
    r = max(500.0, r)  # 500 아래는 곡선이 꺾이므로 사용하지 않음
    return sum(k * r ** (7 - i) for i, k in enumerate(_C))

def cc2li(c):
    lo, hi = 500.0, 2700.0
    for _ in range(60):
        mid = (lo + hi) / 2
        if li2cc(mid) < c: lo = mid
        else: hi = mid
    return (lo + hi) / 2

def wls(xs, ys, ws):
    sw = sum(ws); mx = sum(w*x for x, w in zip(xs, ws)) / sw; my = sum(w*y for y, w in zip(ys, ws)) / sw
    b = sum(w*(x-mx)*(y-my) for x, y, w in zip(xs, ys, ws)) / sum(w*(x-mx)**2 for x, w in zip(xs, ws))
    return my - b*mx, b

def fit(human_path):
    h = summarize(human_path, lambda r: int(r['elo'] // 100) * 100)
    pts = [(k + 50, v) for k, v in h.items() if 500 <= k <= 2200]
    a1, b1 = wls([p for p, _ in pts], [v['acc_mean'] for _, v in pts], [v['n'] for _, v in pts])
    a2, b2 = wls([p for p, _ in pts], [math.log(v['blunder100']) for _, v in pts], [v['n'] for _, v in pts])
    return (a1, b1), (a2, b2)

if __name__ == '__main__':
    (a1, b1), (a2, b2) = fit(sys.argv[1])
    print(f'acc_mean = {a1:.2f} + {b1*100:.3f}/100pt   log(blunder100) = {a2:.3f} + {b2*100:.4f}/100pt')
    print('chess.com 라벨 → Lichess → 목표 정확도 / 블런더(100수당)')
    for cc in [400, 700, 1000, 1300, 1600, 1900, 2300]:
        li = cc2li(cc)
        print(f'  {cc:5d} → {li:6.0f} → acc {a1 + b1*li:5.1f} / blunder {math.exp(a2 + b2*li):5.2f}')
    if len(sys.argv) > 2:
        print('봇 측정 → 역산(Lichess, chess.com)')
        for k, v in summarize(sys.argv[2], lambda r: r['bot']).items():
            ra = (v['acc_mean'] - a1) / b1
            rb = (math.log(max(v['blunder100'], 0.3)) - a2) / b2
            r = (ra + rb) / 2
            print(f"  {k:9s} acc {v['acc_mean']:5.1f} bl {v['blunder100']:5.2f} → 정확도기준 {ra:6.0f} 블런더기준 {rb:6.0f} → Lichess {r:6.0f} ≈ chess.com {li2cc(r):6.0f}")
