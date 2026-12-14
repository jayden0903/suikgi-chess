"""Maia(lc0 SE, 컨볼루션 정책) 가중치 → 앱용 float16 바이너리.
배치 정규화를 컨볼루션에 접어 넣음: y = conv(x)*scale + shift, scale = gamma/sqrt(var+1e-5), shift = beta - mean*scale (+bias*scale)
lc0의 bn_stddivs는 이름과 달리 분산(variance)으로 저장됨.
출력 순서(모두 float16 LE):
  input:  w[64][112][9], b[64]
  6×(conv1 w[64][64][9], b[64]; conv2 w[64][64][9], b[64]; se w1[8][64], b1[8], w2[128][8], b2[128])
  policy1: w[64][64][9], b[64]
  policy:  w[80][64][9], b[80]
사용: python3 convert.py in.pb.gz out.bin"""
import math, struct, sys
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from lc0pb import load

EPS = 1e-5

def fold(c, cin, cout):
    w = c['weights']; assert len(w) == cout * cin * 9, (len(w), cout, cin)
    bias = c.get('biases') or [0.0] * cout
    if 'bn_means' in c:
        g = c.get('bn_gammas') or [1.0] * cout
        scale = [g[o] / math.sqrt(c['bn_stddivs'][o] + EPS) for o in range(cout)]
        shift = [c['bn_betas'][o] + (bias[o] - c['bn_means'][o]) * scale[o] for o in range(cout)]
    else:
        scale = [1.0] * cout; shift = bias
    out = [w[o * cin * 9 + k] * scale[o] for o in range(cout) for k in range(cin * 9)]
    return out, shift

def main(src, dst):
    W = load(src)
    assert W['format'].get(3) == 4 and W['format'].get(4) == 2, f"지원하지 않는 형식 {W['format']}"
    vals = []
    w, b = fold(W['input'], 112, 64); vals += w + b
    for blk in W['residual']:
        for k in ('conv1', 'conv2'):
            w, b = fold(blk[k], 64, 64); vals += w + b
        se = blk['se']
        assert len(se['w1']) == 512 and len(se['w2']) == 1024
        vals += se['w1'] + se['b1'] + se['w2'] + se['b2']
    w, b = fold(W['policy1'], 64, 64); vals += w + b
    w, b = fold(W['policy'], 64, 80); vals += w + b
    with open(dst, 'wb') as f:
        f.write(struct.pack(f'<{len(vals)}e', *vals))
    print(dst, len(vals), 'params', len(W['residual']), 'blocks')

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
