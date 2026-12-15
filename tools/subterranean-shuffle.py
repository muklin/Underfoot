"""Shuffle two subterranean battlemaps into random black-gapped mixes.

Both source maps share room shapes and the 4 corner exits. The 7 rooms are found
where the maps differ; the rest is cut at tunnel chokepoints into 11 segments.
Each output: every room is map A, map B or black (never both); each exit is
filled or black; no two outputs alike. Seeded, never uses global randomness.

  python tools/subterranean-shuffle.py [--seed N] [--count 30] [--out DIR]
"""
import argparse, heapq, random, sys
from pathlib import Path
import numpy as np, cv2

ROOT = Path(__file__).resolve().parent.parent
BATTLE = ROOT / 'art' / 'Battlemaps'
SRC_A = BATTLE / 'Untitled.jpg'
SRC_B = BATTLE / 'image_63d5d1e6.jpeg'

# room name, box to read difference pixels from (x0,y0,x1,y1), close-kernel size
ROOMS = [('TL', (290, 50, 580, 300), 45), ('TR', (760, 55, 1040, 300), 45),
         ('Centre', (500, 240, 860, 530), 45), ('Left', (60, 300, 160, 460), 45),
         ('Right', (1080, 300, 1270, 500), 111), ('BL', (290, 470, 575, 715), 45),
         ('BR', (870, 560, 990, 680), 45)]
EXITS = [('exit TL', (70, 45)), ('exit TR', (1270, 45)),
         ('exit BL', (70, 705)), ('exit BR', (1270, 705))]
NAMES = [r[0] for r in ROOMS] + [e[0] for e in EXITS]
FEATHER = 5      # seam softness, pixels (sigma)
MIN_APART = 3    # outputs differ in at least this many segments


def build_labels(a, b):
    h, w = a.shape[:2]
    d = np.abs(a.astype(int) - b.astype(int)).max(axis=2)
    diff = (d > 30).astype(np.uint8)
    diff = cv2.morphologyEx(diff, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    mk = np.zeros((h, w), np.int32)
    for i, (_, (x0, y0, x1, y1), k) in enumerate(ROOMS, 1):
        sub = np.zeros((h, w), np.uint8)
        sub[y0:y1, x0:x1] = diff[y0:y1, x0:x1]
        sub = cv2.morphologyEx(sub, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
        sub = cv2.dilate(sub, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))
        mk[(sub > 0) & (mk == 0)] = i
    for j, (_, (cx, cy)) in enumerate(EXITS, len(ROOMS) + 1):
        cv2.circle(mk, (cx, cy), 50, j, -1)

    # narrow tunnel = high ground, so cuts fall at chokepoints
    g = cv2.GaussianBlur(cv2.cvtColor(a, cv2.COLOR_BGR2GRAY), (0, 0), 3)
    opn = cv2.morphologyEx((g > 38).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    dist = cv2.distanceTransform(opn, cv2.DIST_L2, 5)
    el = dist.max() - dist
    el[opn == 0] += dist.max()

    s = 2  # flood at half size
    mk = cv2.resize(mk.astype(np.uint8), (w // s, h // s), interpolation=cv2.INTER_NEAREST).astype(np.int32)
    el = cv2.resize(el.astype(np.float32), (w // s, h // s), interpolation=cv2.INTER_AREA)
    hh, ww = mk.shape
    lab = mk.copy()
    heap = [(0.0, int(y), int(x)) for y, x in zip(*np.nonzero(mk))]
    heapq.heapify(heap)
    while heap:
        e, y, x = heapq.heappop(heap)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < hh and 0 <= nx < ww and lab[ny, nx] == 0:
                lab[ny, nx] = lab[y, x]
                heapq.heappush(heap, (max(e, float(el[ny, nx])), ny, nx))
    return cv2.resize(lab.astype(np.uint8), (w, h), interpolation=cv2.INTER_NEAREST)


def soft_weights(lab):
    ws = []
    for i in range(1, len(NAMES) + 1):
        ws.append(cv2.GaussianBlur((lab == i).astype(np.float32), (0, 0), FEATHER))
    return ws


def pick(rng, taken):
    """One layout: room -> 0 black / 1 A / 2 B, exit -> 0 black / 1 filled."""
    while True:
        k = rng.randint(3, 6)
        e = rng.randint(1, 3)
        rooms = [0] * 7
        for i in rng.sample(range(7), k):
            rooms[i] = rng.choice((1, 2))
        exits = [0] * 4
        for i in rng.sample(range(4), e):
            exits[i] = 1
        cfg = tuple(rooms + exits)
        if all(sum(x != y for x, y in zip(cfg, t)) >= MIN_APART for t in taken):
            return cfg


def render(cfg, a, b, ws):
    out = np.zeros(a.shape, np.float32)
    for i, state in enumerate(cfg):
        if state == 0:
            continue
        src = b if state == 2 else a   # exits are the same in both maps: use A
        out += ws[i][..., None] * src.astype(np.float32)
    return np.clip(out, 0, 255).astype(np.uint8)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--seed', type=int, default=1)
    ap.add_argument('--count', type=int, default=30)
    ap.add_argument('--out', default=str(BATTLE / 'Random subterranean generation'))
    ap.add_argument('--overlay', help='write a segment-cut preview png here')
    args = ap.parse_args()

    a, b = cv2.imread(str(SRC_A)), cv2.imread(str(SRC_B))
    if a is None or b is None or a.shape != b.shape:
        sys.exit('source maps missing or different sizes')
    lab = build_labels(a, b)
    if args.overlay:
        col = np.random.RandomState(3).randint(40, 255, (len(NAMES) + 1, 3)).astype(np.uint8)
        ov = cv2.addWeighted(a, 0.55, col[lab], 0.45, 0)
        ov[cv2.Canny(lab, 0, 1) > 0] = (255, 255, 255)
        cv2.imwrite(args.overlay, ov)
    ws = soft_weights(lab)

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    rng = random.Random(args.seed)
    taken, rows = [], []
    for n in range(1, args.count + 1):
        cfg = pick(rng, taken)
        taken.append(cfg)
        name = f'subterranean_{n:02d}.png'
        cv2.imwrite(str(out / name), render(cfg, a, b, ws))
        cells = ['-', 'A', 'B']
        rows.append(f'| {name} | ' + ' | '.join(cells[c] for c in cfg[:7]) + ' | '
                    + ' | '.join('x' if c else '-' for c in cfg[7:]) + ' |')
        print(name)
    head = ('A = Untitled.jpg, B = image_63d5d1e6.jpeg, - = black, x = exit filled. '
            f'Seed {args.seed}.\n\n| file | ' + ' | '.join(NAMES[:7]) + ' | '
            + ' | '.join(NAMES[7:]) + ' |\n|' + '---|' * 12 + '\n')
    (out / 'manifest.md').write_text(head + '\n'.join(rows) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
