"""Build the offline line comparison from the registered four-view report.

Run python3 scripts/vehicle_lines.py from the project root. Requires Pillow.
The inputs already share one frame. Never align individual features.
"""
import base64
import io
import csv
import json
import math
import statistics
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / 'docs'
SPAN = 248  # normalized long dimension, also allows 8-bit packed plot data
VIEWS = ('正视', '侧视', '俯视', '后视')


def dataset(name):
    html = (DOCS / name).read_text()
    return json.loads(html.split('id="dataset" type="application/json">')[1].split('</script>')[0])


def decoded(data):
    im = Image.open(io.BytesIO(base64.b64decode(data))).convert('RGBA')
    ratio = SPAN / max(im.size)
    return im.resize(tuple(round(v*ratio) for v in im.size), Image.Resampling.LANCZOS)


def robust(values):
    ordered = sorted(values)
    return .75*statistics.mean(ordered) + .25*ordered[int(.9*(len(ordered)-1))]


def direction(dy, dx):
    return math.degrees(math.atan2(dy, dx))


def contour(alpha):
    """Sample both ends of horizontal and vertical scanlines at two scales."""
    points = []
    for swap, mask in enumerate((alpha, alpha.transpose(Image.Transpose.TRANSPOSE))):
        w, h = mask.size
        buf = mask.tobytes()
        rows = [buf[j:j+w] for j in range(0, len(buf), w)]
        for sign in (1, -1):
            edge = [r.find(255) if sign == 1 else r.rfind(255) for r in rows]
            sm = [statistics.median(edge[max(0,k-1):k+2]) for k in range(h)]
            for k in range(3, h-3):
                if min(sm[k-3:k+4]) < 0:
                    continue
                a, b = max(0, k-7), min(h-1, k+7)
                if sm[a] < 0 or sm[b] < 0:
                    continue
                # Steep sections are represented by the perpendicular scan.
                if abs(sm[k+3]-sm[k-3]) > 8:
                    continue
                x, y = (k, sm[k]) if swap else (sm[k], k)
                slope = direction(sm[k+3]-sm[k-3], 6)
                bend = direction(sm[b]-sm[k], b-k)-direction(sm[k]-sm[a], k-a)
                points.append((x, y, slope if swap else 90-slope, bend*sign, 4*swap+sign))
    return points


def structural_edges(im, mask, side):
    """Thin persistent gradients. Ignore alpha transitions, wheel centres and short texture."""
    w, h = im.size
    interior = mask.filter(ImageFilter.MinFilter(7)).tobytes()
    # Reject gradients caused by transparent cutout pixels. Blur suppresses decals and noise.
    lum = im.convert('L').filter(ImageFilter.GaussianBlur(1)).tobytes()
    rgb = im.convert('RGB').filter(ImageFilter.GaussianBlur(1)).tobytes()
    edges = {}
    for i, valid in enumerate(interior):
        if not valid:
            continue
        y, x = divmod(i, w)
        if x < 3 or y < 3 or x >= w-3 or y >= h-3:
            continue
        if side and y > .71*h and (x < .36*w or x > .65*w):
            continue
        dx = lum[i+2]-lum[i-2]
        dy = lum[i+2*w]-lum[i-2*w]
        # Retain e.g. red paint meeting tinted glass of similar luminance.
        if abs(dx)+abs(dy) < 18:
            k = 3*i
            dx, dy = rgb[k+6]-rgb[k-6], rgb[k+6*w]-rgb[k-6*w]
        mag = math.hypot(dx, dy)
        if mag >= 14:
            edges[i] = (mag, dx/mag, dy/mag)
    tiles = {}
    for i, (mag, nx, ny) in edges.items():
        step = round(nx)+w*round(ny)
        if mag < edges.get(i+step, (0,))[0] or mag <= edges.get(i-step, (0,))[0]:
            continue
        # Require support along the tangent, allowing one pixel of curvature.
        along = -round(3*ny)+w*round(3*nx)
        if not all(any(abs(nx*u+ny*v) > .86 for j in (i+d, i+d-step, i+d+step)
                       for _, u, v in [edges.get(j, (0, 0, 0))]) for d in (along, -along)):
            continue
        y, x = divmod(i, w)
        tile = x//4, y//4
        if tile not in tiles or mag > tiles[tile][0]:
            tiles[tile] = (mag, x, y, direction(nx, -ny))
    return [(x, y, angle) for _, x, y, angle in tiles.values()]


def angle_error(a, b):
    return abs((a-b+90) % 180-90)


def outer_metrics(a, b):
    gaps, slopes, bends = [], [], []
    for source, target in ((a, b), (b, a)):
        lookup = {}
        for x, y, theta, bend, face in target:
            lookup.setdefault(face, []).append((x,y,theta,bend))
        for x, y, theta, bend, face in source:
            candidates = lookup.get(face, [])
            if not candidates:
                gaps.append(10)
                slopes.append(90)
                bends.append(90)
                continue
            dist, u, v = min(((x-i)**2+(y-j)**2, angle_error(theta,t), abs(bend-c))
                             for i,j,t,c in candidates)
            gaps.append(100*math.sqrt(dist)/SPAN)
            slopes.append(u)
            bends.append(v)
    return [robust(m) for m in (gaps, slopes, bends)]


def line_costs(source, target):
    """Symmetric matching is obtained by evaluating this in both directions."""
    buckets = {}
    for x, y, theta in target:
        buckets.setdefault((x//10, y//10), []).append((x,y,theta))
    for x, y, theta in source:
        cost = 1.
        for i in range(x//10-1, x//10+2):
            for j in range(y//10-1, y//10+2):
                for u, v, phi in buckets.get((i,j), ()):
                    # A perpendicular edge in the right place is still the wrong line.
                    d2 = ((x-u)**2+(y-v)**2)/100 + (angle_error(theta,phi)/45)**2
                    cost = min(cost, d2)
        yield math.sqrt(cost)


def zone(x, y, w, h, side):
    if not side:
        return 0 if x < w/3 else 2 if x >= 2*w/3 else 1
    if .30*w < x < .76*w and y < .385*h:
        return 0
    if .315*w < x < .685*w and y < .79*h:
        return 1
    if .075*w < x < .315*w and .31*h < y < .71*h:
        return 2
    if .685*w < x < .925*w and .31*h < y < .71*h:
        return 3
    return 4


def pack(points, costs):
    return base64.b64encode(bytes(n for (x,y,angle,*_), c in zip(points, costs)
                                  for n in (int(x),int(y),round(angle % 180),round(c*255)))).decode()


def evaluate(ref, model, side):
    assert ref.size == model.size
    w, h = ref.size
    masks = [im.getchannel('A').point(lambda v: 255 if v >= 128 else 0) for im in (ref,model)]
    outlines = [contour(mask) for mask in masks]
    if min(map(len, outlines)) < 40:
        return None
    gap, slope, bend = outer_metrics(*outlines)
    lines = [structural_edges(im, mask, side) for im, mask in zip((ref,model), masks)]
    costs = [list(line_costs(lines[i], lines[1-i])) for i in (0,1)]
    groups = [[[] for _ in range(5 if side else 3)] for _ in range(2)]
    for i in (0,1):
        for (x,y,_), cost in zip(lines[i], costs[i]):
            groups[i][zone(x,y,w,h,side)].append(cost)
    regions = [round(50*(statistics.mean(a)+statistics.mean(b)),1) if min(len(a),len(b)) >= 5 else None
               for a,b in zip(*groups)]
    valid = [r for r in regions if r is not None]
    inside = round(statistics.mean(valid), 1) if len(valid) >= 2 and min(map(len, lines)) >= 24 else None
    return dict(dim=[w,h], shape=[round(gap,3),round(slope,2),round(bend,2),inside],
                regions=regions, samples=list(map(len,lines)),
                outer=[pack(p, [0]*len(p)) for p in outlines],
                inner=[pack(p,c) for p,c in zip(lines,costs)])


# Similarity, not a physical tolerance. Each geometric scale sets the error at
# which a component receives half credit. Line matching already has a bounded loss.
WEIGHTS = (20, 10, 15, 15, 10, 30)
VIEW_WEIGHTS = (25, 40, 10, 25)
DIMENSIONS = ('面积重合', '整体比例', '外线位置', '线条方向', '弯曲变化', '内部线条')


def similarity(view):
    gap, tangent, bend, internal = view['shape']
    # Use the actual area intersection over union. Bound other penalties smoothly.
    errors = (view['proportion'], gap, tangent, bend)
    parts = [100-view['area']] + [100/(1+d/k) for d,k in zip(errors, (10,1.5,20,30))]
    parts.append(None if internal is None else 100-internal)
    return parts


def weighted(values, weights):
    return sum(x*w for x,w in zip(values,weights))/sum(weights)


def summarize(car):
    direct = []
    for j,v in enumerate(car['views']):
        if 'shape' not in v:
            continue
        if '资料' in v['label']:
            v['proxy'] = True
        v['parts'] = [round(a,3) if a is not None else None for a in similarity(v)]
        if None in v['parts']:
            continue
        v['points'] = round(weighted(v['parts'], WEIGHTS), 3)
        if not v['proxy']:
            direct.append(j)
    if not direct:
        car.update(pool='资料不足', count=0)
        return
    weights = [VIEW_WEIGHTS[j] for j in direct]
    components = [weighted([car['views'][j]['parts'][i] for j in direct], weights) for i in range(6)]
    worst = min(direct, key=lambda j: car['views'][j]['points'])
    car.update(pool='原型参考' if car['kind']=='原型参考' else '车型参考', count=len(direct),
               total=round(weighted(components, WEIGHTS),3),
               parts=[round(v,3) for v in components], worst=worst)


def publish(rows):
    for car in rows:
        summarize(car)
    rows.sort(key=lambda c: c.get('total',101))
    with (DOCS/'vehicle-similarity.csv').open('w',encoding='utf-8-sig',newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['排名','车型','ID','参考类别','相似度','有效视角数',*VIEWS,*DIMENSIONS,
                         '最低分视角','最低单项','参考对象','共享条目','排除原因'])
        for index,c in enumerate(rows,1):
            rated = 'total' in c
            writer.writerow([index if rated else '',c['names'][0][1],c['id'],c['pool'],
                             round(c['total'],2) if rated else '',c['count'],
                             *[round(v['points'],2) if 'points' in v and not v['proxy'] else '' for v in c['views']],
                             *([round(x,2) for x in c['parts']] if rated else ['']*6),
                             VIEWS[c['worst']] if rated else '',
                             DIMENSIONS[c['parts'].index(min(c['parts']))] if rated else '',
                             c['subject'],' / '.join(n for _,n in c['names']),
                             ' / '.join(VIEWS[j]+' '+(v.get('reason') or (v['label']+' · 间接参考' if v['proxy'] else '样本不足'))
                                        for j,v in enumerate(c['views']) if 'points' not in v or v['proxy'])])
    table = []
    for c in rows:
        views = [v.get('points') if not v.get('proxy') else None for v in c['views']]
        values = [c.get('total'), c['count'], *views, *c.get('parts',[None]*6)]
        focus = (VIEWS[c['worst']]+' · '+DIMENSIONS[c['parts'].index(min(c['parts']))]
                 if c['count'] else '缺少合格参考')
        table.append(dict(id=c['id'], names=c['names'], pool=c['pool'], subject=c['subject'],
                          value=values, focus=focus))
    for name, entries in [('vehicle-lines.html',rows), ('vehicle-ranking.html',table)]:
        data = json.dumps(entries, ensure_ascii=False, separators=(',',':')).replace('</','<\\/')
        template = Path(__file__).with_name(name).read_text()
        (DOCS/name).write_text(template.replace('@@DATA@@',data))


def aspect(im):
    x,y,r,b = im.getchannel('A').point(lambda a: 255 if a>=128 else 0).getbbox()
    return (r-x)/(b-y)


def proportion(images):
    a,b = [aspect(Image.open(io.BytesIO(base64.b64decode(src))).convert('RGBA')) for src in images]
    return round(100*abs(math.log(a/b)),3)


def build():
    skip = {key: reason for key,_,reason in dataset('vehicle-side-review.html')['skip']}
    rows = []
    for car in dataset('vehicle-overlays.html'):
        key = car['id']
        views = []
        for j,p in enumerate(car['pics']):
            reason = skip.get(key) if j == 1 else None
            if p.get('score') is None or not p.get('r') or reason:
                views.append(dict(reason=reason or p.get('why') or p.get('label') or '无有效参考'))
                continue
            info = evaluate(decoded(p['r']), decoded(p['m']), j == 1)
            if not info:
                views.append(dict(reason='外轮廓证据不足'))
                continue
            label = p.get('label','')
            proxy = any(t in label for t in ('同系','模型','设计图')) or car['kind'] in (
                '同系参考','改装模型参考','同类参考','虚拟车型','概念车资料','涂装参考')
            views.append(dict(**info, area=p['score'], images=[p['r'],p['m']], label=label or VIEWS[j],
                              proportion=proportion([p['r'],p['m']]),
                              proxy=proxy, url=p.get('url','')))
        rows.append(dict(id=key, names=car['vehicles'], kind=car['kind'], subject=car['subject'], views=views))
        if len(rows)%20 == 0:
            print(len(rows), flush=True)
    return rows


if __name__ == '__main__':
    publish(build())
