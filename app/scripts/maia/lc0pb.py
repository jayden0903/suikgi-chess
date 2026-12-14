"""lc0 가중치(.pb.gz, protobuf) 최소 파서: 외부 라이브러리 없이 net.proto 구조를 읽음."""
import gzip, struct

def varint(b, i):
    r = s = 0
    while True:
        x = b[i]; i += 1
        r |= (x & 0x7F) << s; s += 7
        if x < 0x80: return r, i

def fields(b):
    """(field_no, wire_type, value) 나열. wire 2는 bytes, 0은 int, 5는 4바이트, 1은 8바이트"""
    i = 0
    while i < len(b):
        k, i = varint(b, i)
        f, w = k >> 3, k & 7
        if w == 0: v, i = varint(b, i)
        elif w == 2:
            n, i = varint(b, i); v = b[i:i+n]; i += n
        elif w == 5: v = b[i:i+4]; i += 4
        elif w == 1: v = b[i:i+8]; i += 8
        else: raise ValueError(f'wire {w}')
        yield f, w, v

def layer(b):
    """Weights.Layer → float 리스트(LINEAR16: min + (max-min)*u/65535)"""
    mn = mx = 0.0; params = b''; enc = 1
    for f, w, v in fields(b):
        if f == 1: mn = struct.unpack('<f', v)[0]
        elif f == 2: mx = struct.unpack('<f', v)[0]
        elif f == 3: params = v
        elif f == 4: enc = v
    if enc not in (0, 1): raise ValueError(f'encoding {enc}')
    us = struct.unpack(f'<{len(params)//2}H', params)
    return [mn + (mx - mn) * u / 65535.0 for u in us]

CONV = {1: 'weights', 2: 'biases', 3: 'bn_means', 4: 'bn_stddivs', 5: 'bn_gammas', 6: 'bn_betas'}
SE = {1: 'w1', 2: 'b1', 3: 'w2', 4: 'b2'}

def conv(b): return {CONV[f]: layer(v) for f, w, v in fields(b) if f in CONV}
def se(b): return {SE[f]: layer(v) for f, w, v in fields(b) if f in SE}

def load(path):
    raw = gzip.open(path).read()
    net = {'format': None, 'weights': None}
    for f, w, v in fields(raw):
        if f == 4: net['format_raw'] = v
        if f == 10: wb = v
    W = {'residual': []}
    names = {1: 'input', 3: 'policy', 11: 'policy1', 6: 'value', 12: 'moves_left'}
    for f, w, v in fields(wb):
        if f == 2:
            blk = {}
            for g, _, u in fields(v):
                if g == 1: blk['conv1'] = conv(u)
                elif g == 2: blk['conv2'] = conv(u)
                elif g == 3: blk['se'] = se(u)
            W['residual'].append(blk)
        elif f in names: W[names[f]] = conv(v)
        elif w == 2 and f in (4, 5, 7, 8, 9, 10, 13, 14, 15, 16):
            W[{4: 'ip_pol_w', 5: 'ip_pol_b', 7: 'ip1_val_w', 8: 'ip1_val_b', 9: 'ip2_val_w', 10: 'ip2_val_b', 13: 'ip1_mov_w', 14: 'ip1_mov_b', 15: 'ip2_mov_w', 16: 'ip2_mov_b'}[f]] = layer(v)
        else:
            W.setdefault('_other', []).append(f)
    # 형식 정보
    fmt = {}
    for f, w, v in fields(net.get('format_raw', b'')):
        if f == 2:
            for g, _, u in fields(v): fmt[g] = u
    W['format'] = fmt
    return W

if __name__ == '__main__':
    import sys
    W = load(sys.argv[1])
    print('format', W['format'], 'other', W.get('_other'))
    print('input', {k: len(v) for k, v in W['input'].items()})
    print('residual', len(W['residual']), {k: {kk: len(vv) for kk, vv in v.items()} for k, v in W['residual'][0].items()})
    for k in ('policy1', 'policy', 'value', 'moves_left'):
        if k in W: print(k, {kk: len(vv) for kk, vv in W[k].items()})
    for k in ('ip_pol_w', 'ip_pol_b', 'ip1_val_w', 'ip1_val_b', 'ip2_val_w', 'ip2_val_b'):
        if k in W: print(k, len(W[k]))
