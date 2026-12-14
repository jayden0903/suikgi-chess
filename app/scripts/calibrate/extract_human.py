"""Lichess PGN -> 레이팅 구간별 사람 대국 표본(JSONL: {id, elo, tc, san:[...]}).
조건: Rapid/Classical, 정상 종료 또는 시간패, 두 선수 레이팅 차 < 100, 30수(60플라이) 이상 아니어도 20플라이 이상.
사용: python3 extract_human.py part.pgn out.jsonl [구간당 수]"""
import json, re, sys, random

src, out = sys.argv[1], sys.argv[2]
per = int(sys.argv[3]) if len(sys.argv) > 3 else 120
random.seed(1)
bands = {}
hdr = {}
moves_txt = []

def flush():
    if not hdr: return
    ev = hdr.get('Event', '')
    if 'Rapid' not in ev and 'Classical' not in ev: return
    if hdr.get('Termination') not in ('Normal', 'Time forfeit'): return
    try:
        we, be = int(hdr['WhiteElo']), int(hdr['BlackElo'])
    except (KeyError, ValueError):
        return
    if abs(we - be) >= 100: return
    text = ' '.join(moves_txt)
    text = re.sub(r'\{[^}]*\}', ' ', text)
    text = re.sub(r'\d+\.(\.\.)?', ' ', text)
    san = [t for t in text.split() if t not in ('1-0', '0-1', '1/2-1/2', '*')]
    if len(san) < 20: return
    elo = (we + be) / 2
    b = int(elo // 100) * 100
    bands.setdefault(b, []).append({'id': hdr['Site'].rsplit('/', 1)[-1], 'elo': elo, 'tc': hdr.get('TimeControl'), 'san': san})

with open(src, encoding='utf-8', errors='replace') as f:
    for line in f:
        line = line.rstrip('\n')
        if line.startswith('[Event '):
            flush(); hdr = {}; moves_txt = []
        if line.startswith('['):
            m = re.match(r'\[(\w+) "(.*)"\]', line)
            if m: hdr[m.group(1)] = m.group(2)
        elif line:
            moves_txt.append(line)
    flush()

with open(out, 'w') as o:
    for b in sorted(bands):
        g = bands[b]
        random.shuffle(g)
        print(b, len(g), file=sys.stderr)
        for x in g[:per]:
            o.write(json.dumps(x, ensure_ascii=False) + '\n')
