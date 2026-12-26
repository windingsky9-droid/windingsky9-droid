#!/usr/bin/env python3
"""Turn Natural Earth (public domain) into the game map: about 1,250 provinces, the seas between them, and a relief picture.

    pip install shapely pyshp numpy pillow
    python data/build_map.py <folder with the unzipped Natural Earth layers>            writes map.json
    python data/build_map.py <folder with the unzipped Natural Earth layers> --relief   writes relief.webp

Layers: ne_10m_admin_1_states_provinces, ne_10m_populated_places_simple, ne_10m_geography_regions_polys,
ne_10m_geography_marine_polys, ne_50m_admin_0_countries, ne_50m_land, NE2_50M_SR_W, GRAY_50M_SR_OB.

Small districts are merged and huge ones are split around their cities, so a province is about the same amount of
work to hold everywhere. Neighbours share their border line exactly: each line is stored once.
"""
import base64
import collections
import heapq
import json
import math
import os
import sys

import numpy as np
import shapefile
import shapely
from PIL import Image, ImageDraw
from shapely.geometry import MultiPolygon, Point, Polygon, shape
from shapely.ops import unary_union
from shapely.strtree import STRtree

SRC = sys.argv[1] if len(sys.argv) > 1 else "."
HERE = os.path.dirname(os.path.abspath(__file__))
KM = 111.32
RNG = np.random.default_rng(12)


def read(name):
    return shapefile.Reader(os.path.join(SRC, name, name + ".shp"), encoding="utf-8")


def km2(g):
    return g.area * KM * KM * math.cos(math.radians(g.centroid.y)) if not g.is_empty else 0.0


# ---------- how big a province should be, in square kilometres ----------
def target(lon, lat, c):
    if c == "RUS":
        if lon < 46 or (lon < 62 and lat < 57):
            return 78e3 if lat < 62 else 230e3
        return (300e3 if lat < 57 else 620e3) if lon > 0 else 500e3
    if c in ("BEL", "NLD", "LUX", "CHE", "SVN", "ALB", "MKD", "MNE", "KOS", "CYP", "CYN"):
        return 15e3
    if c in ("GBR", "IRL", "DEU", "ITA", "AUT", "CZE", "SVK", "HRV", "BIH", "DNK", "PRT"):
        return 23e3
    if -12 < lon < 41 and 35 < lat < 72 and c not in ("TUR", "SYR", "GEO", "TUN", "DZA", "MAR"):
        return 32e3 if lat < 60.5 else 80e3
    fixed = {"TUR": 38e3, "GEO": 30e3, "ARM": 30e3, "AZE": 38e3, "ISR": 22e3, "LBN": 12e3, "PSX": 7e3, "SYR": 34e3, "JOR": 45e3, "IRQ": 52e3, "IRN": 78e3,
             "YEM": 85e3, "OMN": 110e3, "SAU": 190e3, "ARE": 60e3, "AFG": 62e3, "PAK": 78e3, "BGD": 36e3, "NPL": 48e3, "BTN": 45e3, "LKA": 32e3, "MMR": 72e3,
             "THA": 52e3, "LAO": 60e3, "KHM": 60e3, "VNM": 48e3, "MYS": 55e3, "PHL": 34e3, "KOR": 25e3, "PRK": 30e3, "JPN": 26e3, "TWN": 36e3, "MNG": 200e3,
             "KAZ": 235e3, "UZB": 75e3, "TKM": 120e3, "KGZ": 70e3, "TJK": 70e3, "ETH": 105e3, "ERI": 60e3, "SOM": 110e3, "SOL": 90e3, "KEN": 90e3, "UGA": 75e3,
             "RWA": 26e3, "BDI": 28e3, "TZA": 120e3, "MDG": 110e3, "ZAF": 140e3, "MEX": 78e3, "GRL": 620e3, "NZL": 46e3, "PNG": 115e3}
    if c in fixed:
        return fixed[c]
    if c == "IND":
        return 60e3 if lat < 31 else 90e3
    if c == "IDN":
        return 32e3 if 105 < lon < 116 and lat < -5.8 else 95e3
    if c == "CHN":
        if lon < 101 or (lon < 104 and lat < 36) or (lat > 40.5 and lon < 118):
            return 260e3
        return 66e3 if lat < 41 else 115e3
    if c == "USA":
        return 480e3 if lat > 50 else 92e3 if lon > -96 else 185e3
    if c == "CAN":
        return 230e3 if lat < 52.5 else 950e3
    if c == "BRA":
        return 430e3 if lon < -50 and lat > -12.5 else 135e3
    if c == "AUS":
        return 150e3 if lon > 141 and lat < -28 else 460e3
    if c in ("ARG", "CHL"):
        return 130e3 if lat > -40 else 240e3
    if lon < -30 and lat < 14:
        return 110e3
    if lon < -30:
        return 36e3
    if 12 < lat < 38 and -18 < lon < 38:                     # north Africa: thick by the sea, thin in the sand
        return 48e3 if lat > 32.5 else 110e3 if c == "EGY" else 330e3 if lat > 16.5 else 125e3
    if lat <= 12 and -18 < lon < 16:
        return 82e3
    return 170e3 if lon < 60 else 60e3


KEEP_SMALL = {"SGP", "MLT", "BHR", "MDV", "BRB", "GRD", "LCA", "VCT", "ATG", "DMA", "KNA", "SYC", "TON", "KIR", "FSM", "MHL", "PLW", "HKG"}
FOLD_INTO = {"SMR": "ITA", "VAT": "ITA", "MCO": "FRA", "LIE": "AUT", "AND": "ESP", "MAC": "CHN", "ALD": "FIN", "IMN": "GBR", "JEY": "GBR", "GGY": "GBR",
             "KAB": "KAZ", "USG": "CUB", "CNM": "CYP", "WSB": "CYP", "ESB": "CYP", "GIB": "ESP"}


def load_atoms():
    r = read("ne_10m_admin_1_states_provinces")
    atoms = []
    for sr in r.iterShapeRecords():
        c = sr.record["adm0_a3"]
        if c == "ATA" or c.startswith("ATC"):
            continue
        g = shape(sr.shape.__geo_interface__)
        if not g.is_valid:
            g = shapely.make_valid(g)
            g = unary_union([p for p in getattr(g, "geoms", [g]) if p.geom_type in ("Polygon", "MultiPolygon")])
        atoms.append({"c": FOLD_INTO.get(c, c), "g": g, "name": sr.record["name_en"] or sr.record["name"] or sr.record["admin"], "region": sr.record["region"] or ""})
    total = collections.Counter()
    for a in atoms:
        a["km2"] = km2(a["g"])
        total[a["c"]] += a["km2"]
    dep = {rec["ADM0_A3"] for rec in read("ne_50m_admin_0_countries").iterRecords() if rec["TYPE"] in ("Dependency", "Indeterminate", "Lease")}
    return [a for a in atoms if a["c"] in KEEP_SMALL or total[a["c"]] > (2500 if a["c"] in dep else 250)]


# ---------- splitting the huge ones ----------
def noise(x, y, seed):
    """Smooth repeatable wiggle, so a split line looks like a frontier and not like a ruler."""
    s = 0.0
    for k, amp in ((2.1, 0.5), (5.3, 0.3), (11.7, 0.16)):
        s += amp * math.sin(k * x + seed * 1.7 + 2.0 * math.sin(k * 0.6 * y + seed)) * math.cos(k * 0.9 * y - seed * 0.9)
    return s


def split(a, k, cities):
    g = a["g"]
    inside = sorted((c for c in cities if g.contains(Point(c["lon"], c["lat"]))), key=lambda c: -c["pop"])
    gap = math.sqrt(a["km2"] / k) / KM * 0.62
    seeds = []
    for c in inside:
        if len(seeds) < k and all(math.hypot((c["lon"] - s[0]) * math.cos(math.radians(c["lat"])), c["lat"] - s[1]) > gap for s in seeds):
            seeds.append((c["lon"], c["lat"]))
    x0, y0, x1, y1 = g.bounds
    pool = [(x, y) for x, y in zip(RNG.uniform(x0, x1, 900), RNG.uniform(y0, y1, 900)) if g.contains(Point(x, y))]
    while len(seeds) < k and pool:
        seeds.append(max(pool, key=lambda p: min([math.hypot((p[0] - s[0]) * math.cos(math.radians(p[1])), p[1] - s[1]) for s in seeds] or [1])))
    if len(seeds) < 2:
        return [a]
    cells = shapely.voronoi_polygons(shapely.MultiPoint(seeds), extend_to=g).geoms
    size = math.sqrt(a["km2"]) / KM
    out = []
    for cell in cells:
        ring = np.array(shapely.segmentize(cell, max(0.12, size / 40)).exterior.coords)
        amp = min(0.55, size * 0.055)
        ring = np.column_stack([ring[:, 0] + [amp * noise(x, y, 1.0) for x, y in ring], ring[:, 1] + [amp * noise(y, x, 2.0) for x, y in ring]])
        wob = Polygon(ring)
        out.append(wob if wob.is_valid else wob.buffer(0))
    parts, rest = [], g
    for w in out[:-1]:                                          # cut one after another, so nothing is lost or doubled
        p, rest = rest.intersection(w), rest.difference(w)
        parts.append(p)
    parts.append(rest)
    res = []
    for p in parts:
        polys = [q for q in getattr(p, "geoms", [p]) if q.geom_type == "Polygon" and q.area > 1e-6]
        if polys:
            q = unary_union(polys)
            res.append({**a, "g": q, "km2": km2(q)})
    return res


# ---------- merging the tiny ones ----------
def edges(g):
    for p in getattr(g, "geoms", [g]):
        for ring in (p.exterior, *p.interiors):
            c = np.round(np.array(ring.coords)[:, :2], 7)
            for u, v in zip(map(tuple, c[:-1]), map(tuple, c[1:])):
                if u != v:
                    yield (u, v) if u < v else (v, u)


def merge(atoms):
    owner, shared = {}, [collections.Counter() for _ in atoms]
    for i, a in enumerate(atoms):
        for e in edges(a["g"]):
            j = owner.setdefault(e, i)
            if j != i and atoms[j]["c"] == a["c"]:
                L = math.dist(*e)
                shared[i][j] += L
                shared[j][i] += L
    alive = [True] * len(atoms)
    members = [[i] for i in range(len(atoms))]
    cen = [(a["g"].centroid.x, a["g"].centroid.y) for a in atoms]
    size = [a["km2"] for a in atoms]
    goal = [target(*cen[i], atoms[i]["c"]) for i in range(len(atoms))]
    heap = [(size[i] / goal[i], i) for i in range(len(atoms))]
    heapq.heapify(heap)
    by_c = collections.defaultdict(list)
    for i, a in enumerate(atoms):
        by_c[a["c"]].append(i)
    while heap:
        ratio, i = heapq.heappop(heap)
        if not alive[i] or abs(ratio - size[i] / goal[i]) > 1e-9 or ratio > 0.62:
            continue
        near = [(j, L) for j, L in shared[i].items() if alive[j]]
        if near:
            tot = sum(L for _, L in near)
            j = max(near, key=lambda t: t[1] / tot - 0.9 * (size[t[0]] + size[i]) / goal[i] + (0.5 if atoms[t[0]]["region"] and atoms[t[0]]["region"] == atoms[i]["region"] else 0))[0]
            if (size[i] + size[j]) / goal[i] > 1.9 and ratio > 0.3:
                continue
        else:                                                   # an island: join the nearest piece of the same country
            opts = [(math.hypot((cen[i][0] - cen[j][0]) * math.cos(math.radians(cen[i][1])), cen[i][1] - cen[j][1]), j) for j in by_c[atoms[i]["c"]] if alive[j] and j != i]
            if not opts or min(opts)[0] > (6.0 if atoms[i]["c"] in ("KIR", "FSM", "MHL", "MDV", "SYC", "TON", "BHS", "FJI", "VUT", "SLB") else 3.2 if size[i] < 3000 else 1.6):
                continue
            j = min(opts)[1]
        alive[i] = False
        w = size[i] / (size[i] + size[j])
        cen[j] = (cen[j][0] * (1 - w) + cen[i][0] * w, cen[j][1] * (1 - w) + cen[i][1] * w)
        size[j] += size[i]
        members[j] += members[i]
        goal[j] = target(*cen[j], atoms[j]["c"])
        for k, L in shared[i].items():
            if k != j:
                shared[j][k] += L
                shared[k][j] += L
            shared[k].pop(i, None)
        heapq.heappush(heap, (size[j] / goal[j], j))
    out = []
    for i in range(len(atoms)):
        if alive[i]:
            big = max(members[i], key=lambda m: atoms[m]["km2"])
            g = unary_union([atoms[m]["g"] for m in members[i]])
            out.append({"c": atoms[i]["c"], "g": g, "name": atoms[big]["name"], "region": atoms[big]["region"], "km2": km2(g)})
    return out


def tidy(g, floor):
    """Drop specks of islands and pinholes."""
    parts = sorted(getattr(g, "geoms", [g]), key=lambda p: -p.area)
    keep = [Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > 0.05]) for i, p in enumerate(parts) if i == 0 or p.area > floor][:14]
    return MultiPolygon(keep)


# ---------- shared border lines ----------
Q = 100                                                         # a hundredth of a degree


def topology(geoms):
    """Rings as signed arc numbers, and every arc stored once."""
    rings = []                                                  # (province, points)
    for i, g in enumerate(geoms):
        for p in g.geoms:
            for ring in (p.exterior, *p.interiors):
                pts = [tuple(v) for v in np.round(np.array(ring.coords)[:, :2] * Q).astype(int)]
                pts = [v for k, v in enumerate(pts) if k == 0 or v != pts[k - 1]]
                if len(pts) >= 4:
                    rings.append((i, pts[:-1] if pts[0] == pts[-1] else pts))
    use = collections.defaultdict(set)
    deg = collections.defaultdict(set)
    for i, pts in rings:
        for u, v in zip(pts, pts[1:] + pts[:1]):
            use[(u, v) if u < v else (v, u)].add(i)
            deg[u].add(v)
            deg[v].add(u)
    side = {}
    for e, s in use.items():
        side[e] = tuple(sorted(s))
    arcs, index, out = [], {}, []
    for i, pts in rings:
        n = len(pts)
        s = [side[(pts[k], pts[(k + 1) % n]) if pts[k] < pts[(k + 1) % n] else (pts[(k + 1) % n], pts[k])] for k in range(n)]
        cuts = [k for k in range(n) if s[k] != s[k - 1] or len(deg[pts[k]]) > 2]
        if not cuts:                                            # one closed line: start at its smallest corner, for both sides
            cuts = [min(range(n), key=lambda k: pts[k])]
        refs = []
        for a, b in zip(cuts, cuts[1:] + [cuts[0] + n]):
            line = tuple(pts[k % n] for k in range(a, b + 1))
            back = line[::-1]
            if line in index:
                refs.append(index[line])
            elif back in index:
                refs.append(~index[back])
            else:
                index[line] = len(arcs)
                refs.append(len(arcs))
                arcs.append((line, s[a]))
        out.append((i, refs))
    return arcs, out


def varint(values):
    """Zig-zag, seven bits at a time."""
    b = bytearray()
    for v in values:
        v = (int(v) << 1) ^ (int(v) >> 63)
        while v > 127:
            b.append((v & 127) | 128)
            v >>= 7
        b.append(v)
    return bytes(b)


def pack(values):
    return base64.b64encode(varint(values)).decode()


# ---------- land: what it is like ----------
TERRAIN = ["plains", "farmland", "hills", "mountains", "forest", "jungle", "steppe", "desert", "tundra", "marsh"]


def terrains(provs):
    r = read("ne_10m_geography_regions_polys")
    kinds = collections.defaultdict(list)
    for sr in r.iterShapeRecords():
        f = sr.record["FEATURECLA"]
        k = {"Range/mtn": "m", "Foothills": "h", "Plateau": "h", "Desert": "d", "Tundra": "t", "Wetlands": "w", "Delta": "f", "Valley": "f"}.get(f)
        if k:
            g = shape(sr.shape.__geo_interface__)
            kinds[k].append(g if g.is_valid else g.buffer(0))
    kinds = {k: unary_union(v) for k, v in kinds.items()}
    for p in provs:
        g, a = p["g"], p["g"].area
        lon, lat = p["g"].centroid.x, p["g"].centroid.y
        sh = {k: g.intersection(v).area / a for k, v in kinds.items()}
        jungle = (-80 < lon < -48 and -13 < lat < 7) or (8 < lon < 31 and -6 < lat < 5.5) or (94 < lon < 156 and -11 < lat < 9.5) or (-14 < lon < 8 and 4 < lat < 7.5) or (-92 < lon < -77 and 8 < lat < 17.5)
        rich = (76 < lon < 90 and 22 < lat < 30.5) or (110 < lon < 122 and 29 < lat < 39) or (43 < lon < 48.5 and 30 < lat < 34) or (29.5 < lon < 33 and 24 < lat < 31.7) or \
               (7 < lon < 12.5 and 44.4 < lat < 46.2) or (-1.5 < lon < 6 and 47 < lat < 51.3) or (24 < lon < 38 and 46 < lat < 51) or (17 < lon < 22 and 45.5 < lat < 48.2) or \
               (-97 < lon < -81 and 38 < lat < 44.5) or (-64 < lon < -57 and -38 < lat < -30) or (102 < lon < 107.5 and 28.5 < lat < 32) or (104 < lon < 107 and 8.5 < lat < 11.5) or (99 < lon < 101.5 and 13.5 < lat < 17)
        if sh.get("m", 0) > 0.42:
            t = "mountains"
        elif sh.get("d", 0) > 0.45 or p["c"] in ("SAH", "ARE", "QAT", "KWT"):
            t = "desert"
        elif lat > 65.5 or sh.get("t", 0) > 0.4 or p["c"] == "GRL":
            t = "tundra"
        elif sh.get("w", 0) > 0.3:
            t = "marsh"
        elif jungle:
            t = "jungle"
        elif sh.get("m", 0) > 0.17 or sh.get("h", 0) > 0.55:
            t = "hills"
        elif rich or sh.get("f", 0) > 0.25:
            t = "farmland"
        elif 44 < lon < 118 and 39 < lat < 53 or (30 < lon < 52 and 44.5 < lat < 51) or (-105 < lon < -97 and 30 < lat < 53) or (-17 < lon < 38 and 11.5 < lat < 17):
            t = "steppe"
        elif 52 < lat <= 65.5 or (lat > 44 and (lon < -50 or lon > 118)) or (-92 < lon < -70 and 31 < lat < 38):
            t = "forest"
        else:
            t = "plains"
        p["terrain"] = TERRAIN.index(t)


# ---------- seas ----------
def seas(provs, W=1440, H=720):
    """Water cells grouped into zones by sailing distance, and which provinces each zone touches."""
    big = Image.new("I", (W * 2, H * 2), -1)
    d = ImageDraw.Draw(big)
    for i, p in enumerate(provs):
        for q in p["g"].geoms:
            d.polygon([((x + 180) * W * 2 / 360, (90 - y) * H * 2 / 180) for x, y in q.exterior.coords], fill=i)
    fine = np.array(big)
    land = (fine.reshape(H, 2, W, 2) >= 0).sum(axis=(1, 3)) >= 3
    ids = fine[::2, ::2]
    lat = 90 - (np.arange(H) + 0.5) * 180 / H
    land[lat < -72] = True

    def cells(lon0, lat0, lon1, lat1):
        n = 40
        return {(int((90 - (lat0 + (lat1 - lat0) * t / n)) * H / 180), int((lon0 + (lon1 - lon0) * t / n + 180) * W / 360) % W) for t in range(n + 1)}
    for s in ((-6.6, 35.95, -4.9, 35.95), (25.9, 40.0, 26.8, 40.45), (26.8, 40.5, 28.9, 40.85), (28.95, 40.85, 29.2, 41.5), (10.9, 54.6, 10.9, 56.6), (12.7, 55.4, 12.6, 56.4),
              (43.2, 12.4, 43.5, 12.7), (55.8, 26.4, 56.9, 26.3), (100.2, 3.0, 104.4, 1.2), (15.55, 38.3, 15.5, 37.8), (1.2, 50.8, 2.0, 51.2), (36.5, 45.2, 36.6, 45.5), (105.6, -6.2, 105.9, -5.8),
              (130.9, 33.95, 131.8, 33.9), (142.0, 45.8, 142.0, 45.8), (-5.6, 54.9, -5.4, 55.4), (102.5, 1.6, 103.6, 1.1)):
        for y, x in cells(*s):
            land[y, x] = False
    def seed_gap(la, lo):
        if -12 < lo < 42 and 30 < la < 66:
            return 4.6
        if (95 < lo < 150 and -12 < la < 42) or (30 < lo < 75 and 8 < la < 31) or (-98 < lo < -58 and 8 < la < 32):
            return 7.5
        return 17.0
    ys, xs = np.nonzero(~land)
    order = RNG.permutation(len(ys))
    pad = np.pad(~land, 3, mode="wrap")
    score = sum(np.roll(np.roll(pad, dy, 0), dx, 1) for dy in range(-3, 4) for dx in range(-3, 4))[3:-3, 3:-3]
    seeds = []
    for rank in (40, 25, 6):                                    # first well offshore, then narrower waters
        for k in order:
            y, x = ys[k], xs[k]
            if score[y, x] < rank:
                continue
            la, lo = lat[y], (x + 0.5) * 360 / W - 180
            if la > 74 or la < -58:
                continue
            g = seed_gap(la, lo) * (1.0 if rank == 40 else 0.85 if rank == 25 else 0.75)
            c = math.cos(math.radians(la))
            if all(abs(la - s[0]) > g or math.hypot(la - s[0], min(abs(lo - s[1]), 360 - abs(lo - s[1])) * c) > g for s in seeds):
                seeds.append((la, lo, y, x))
    zone = np.full((H, W), -1, int)
    heap = [(0.0, k, s[2], s[3]) for k, s in enumerate(seeds)]
    heapq.heapify(heap)
    cosl = np.maximum(np.cos(np.radians(lat)), 0.05)
    while heap:
        dist, k, y, x = heapq.heappop(heap)
        if zone[y, x] >= 0:
            continue
        zone[y, x] = k
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            yy, xx = y + dy, (x + dx) % W
            if 0 <= yy < H and not land[yy, xx] and zone[yy, xx] < 0:
                heapq.heappush(heap, (dist + math.hypot(dy, dx * cosl[y]), k, yy, xx))
    adj = collections.Counter()
    for a, b in ((zone[:, :], np.roll(zone, -1, 1)), (zone[:-1], zone[1:])):
        m = (a != b) & (a >= 0) & (b >= 0)
        for u, v in zip(a[m], b[m]):
            adj[(min(u, v), max(u, v))] += 1
    coast = collections.Counter()
    for dy in range(-1, 2):
        for dx in range(-1, 2):
            n = np.roll(np.roll(ids, dy, 0), dx, 1)
            m = (zone >= 0) & (n >= 0)
            for z, p in zip(zone[m], n[m]):
                coast[(int(p), int(z))] += 1
    size = collections.Counter(zone[zone >= 0].tolist())
    touched = {z for _, z in coast} | {z for e in adj for z in e}
    keep = [k for k in range(len(seeds)) if size[k] > 6 and k in touched]
    new = {k: i for i, k in enumerate(keep)}
    marine = []
    for sr in read("ne_10m_geography_marine_polys").iterShapeRecords():
        g = shape(sr.shape.__geo_interface__)
        marine.append((g if g.is_valid else g.buffer(0), (sr.record["name"] or "Open sea").title().replace("'S", "'s").replace(" Of ", " of ").replace(" The ", " the ")))
    marine.sort(key=lambda t: t[0].area)
    out = []
    for k in keep:
        la, lo = seeds[k][0], seeds[k][1]
        name = next((n for g, n in marine if g.contains(Point(lo, la))), "Open sea")
        out.append({"name": name, "lon": round(float(lo), 2), "lat": round(float(la), 2)})
    group = collections.defaultdict(list)
    for z in out:
        group[z["name"]].append(z)
    for name, zs in group.items():                              # several zones in one sea: say which part each one is
        if len(zs) > 1:
            cy, cx = np.mean([z["lat"] for z in zs]), np.mean([z["lon"] for z in zs])
            for z in zs:
                ns = "north" if z["lat"] > cy + 2 else "south" if z["lat"] < cy - 2 else ""
                ew = "east" if z["lon"] > cx + 2 else "west" if z["lon"] < cx - 2 else ""
                z["name"] = f"{name} ({'-'.join(w for w in (ns, ew) if w) or 'middle'})"
    links = sorted((new[a], new[b]) for (a, b), n in adj.items() if a in new and b in new and n >= 1)
    shore = collections.defaultdict(list)
    for (p, z), n in coast.items():
        if z in new and n >= 2:
            shore[p].append((n, new[z]))
    for i, p in enumerate(provs):
        p["sea"] = [z for _, z in sorted(shore.get(i, []), reverse=True)[:5]]
    return out, links


# ---------- goods ----------
GOODS = ["grain", "rice", "livestock", "fish", "wine", "timber", "fur", "wool", "cotton", "silk", "spices", "sugar", "coffee", "tea", "tobacco",
         "ivory", "salt", "iron", "copper", "gold", "silver", "gems", "coal", "oil", "horses", "marble", "incense", "dyes"]


def goods(p, k):
    lon, lat, t = p["lon"], p["lat"], TERRAIN[p["terrain"]]
    w = collections.Counter()

    def box(a, b, c, d):
        return a <= lon <= c and b <= lat <= d
    base = {"plains": {"grain": 5, "livestock": 3}, "farmland": {"grain": 8, "livestock": 1}, "hills": {"livestock": 2, "wool": 2, "iron": 2, "copper": 1, "marble": 1},
            "mountains": {"iron": 3, "copper": 3, "silver": 2, "gems": 1, "marble": 1, "salt": 1}, "forest": {"timber": 5, "fur": 3, "livestock": 1}, "jungle": {"timber": 3, "dyes": 2, "gems": 1},
            "steppe": {"horses": 5, "livestock": 3, "wool": 2}, "desert": {"salt": 4, "incense": 1, "livestock": 1}, "tundra": {"fur": 6, "fish": 2}, "marsh": {"fish": 3, "salt": 2, "grain": 2}}[t]
    w.update(base)
    if p["sea"]:
        w["fish"] += 2.2
    if box(92, 8, 146, 36) and t not in ("mountains", "desert") or box(80, 8, 92, 26):
        w["rice"] += 7
    if box(-9, 36, 20, 49) or box(20, 35, 29, 42) or box(43, 39, 48, 43):
        w["wine"] += 8
    if box(-11, 50, 0, 59) or box(-8, 37, 0, 43):
        w["wool"] += 5
    if box(68, 14, 82, 28) or box(-98, 28, -78, 36) or box(29, 23, 33, 31.5) or box(58, 36, 72, 43):
        w["cotton"] += 8
    if box(104, 27, 123, 36) or box(34, 33, 37, 37) or box(48, 35, 55, 39) or box(130, 32, 141, 37):
        w["silk"] += 8
    if box(72, 6, 81, 14) or box(114, -9, 132, 3) or box(95, -6, 107, 6):
        w["spices"] += 7
    if box(-85, 9, -58, 24) or box(-50, -24, -34, -4):
        w["sugar"] += 10
    if box(36, 4, 45, 15) or box(-77, 1, -70, 9) or box(42, 13, 46, 17) or box(-49, -24, -41, -15):
        w["coffee"] += 8
    if box(100, 22, 121, 31) or box(88, 24, 97, 28):
        w["tea"] += 8
    if box(-84, 34, -75, 40) or box(-84, 19, -74, 23.5) or box(23, 40, 30, 42.5):
        w["tobacco"] += 8
    if box(8, -20, 42, 12):
        w["ivory"] += 3.5
    if box(-12, 7, -1, 14) or box(26, -30, 32, -16) or box(-79, 3, -73, 8) or box(-124, 36, -118, 42) or box(115, -34, 123, -26) or box(140, -39, 149, -34) or box(85, 48, 120, 60):
        w["gold"] += 7
    if box(-108, 19, -98, 28) or box(-70, -23, -64, -15) or box(10, 47, 18, 51.5):
        w["silver"] += 4
    if box(76, 14, 82, 20) or box(79, 6, 82, 10) or box(94, 21, 98, 26) or box(17, -30, 26, -22) or box(-76, 4, -72, 7):
        w["gems"] += 3.5
    if box(47, 24, 52, 32) or box(44, 29, 50, 37) or box(48, 38, 51, 42) or box(-103, 27, -93, 36) or box(-73, 8, -61, 11) or box(3, 56, 10, 61) or box(60, 57, 80, 67) or box(3, 3.5, 9, 7) or box(14, 25, 25, 32):
        w["oil"] += 8
    if box(-5, 51, 9, 56) or box(17, 49, 40, 51.5) or box(-83, 36, -76, 42) or box(108, 34, 119, 41) or box(80, 20, 88, 25) or box(147, -34, 153, -21):
        w["coal"] += 7
    if box(43, 12, 58, 19) or box(41, 5, 52, 12):
        w["incense"] += 6
    if box(35, 28, 48, 36) or box(-8, 31, 4, 37):
        w["horses"] += 2
    if box(10, 58, 31, 69) or box(-90, 44, -78, 49):
        w["iron"] += 2.5
        w["copper"] += 1.5
    names = [g for g in GOODS if w[g] > 0]
    pr = np.array([w[g] for g in names], float)
    return GOODS.index(names[int(np.searchsorted(np.cumsum(pr / pr.sum()), RNG.random()))])


def relief(W=4096, H=2048, quality=52):
    """One picture for the whole planet: Natural Earth land colours over its grey ocean floor, tinted sea blue."""
    Image.MAX_IMAGE_PIXELS = None
    tif = lambda name: Image.open(next(os.path.join(d, f) for d, _, fs in os.walk(os.path.join(SRC, name)) for f in fs if f == name + ".tif"))
    land = tif("NE2_50M_SR_W").convert("RGB").resize((W, H), Image.LANCZOS)
    deep = tif("GRAY_50M_SR_OB").convert("L").resize((W, H), Image.LANCZOS)
    mask = Image.new("L", (W * 2, H * 2), 0)
    d = ImageDraw.Draw(mask)
    for sr in read("ne_50m_land").iterShapeRecords():
        for q in getattr(shape(sr.shape.__geo_interface__), "geoms", [shape(sr.shape.__geo_interface__)]):
            d.polygon([((x + 180) * W * 2 / 360, (90 - y) * H * 2 / 180) for x, y in q.exterior.coords], fill=255)
    m = np.asarray(mask.resize((W, H), Image.LANCZOS), float)[..., None] / 255
    a, g = np.asarray(land, float), np.asarray(deep, float)[..., None]
    lo, hi = np.percentile(g[m[..., 0] < 0.1], [2, 99])
    t = np.clip((g - lo) / (hi - lo), 0, 1)
    sea = np.array([14, 34, 66]) * (1 - t) + np.array([66, 122, 150]) * t
    path = os.path.join(HERE, "relief.webp")
    Image.fromarray(np.clip(a * m + sea * (1 - m), 0, 255).astype(np.uint8)).save(path, quality=quality, method=6)
    print({"relief.webp": f"{os.path.getsize(path) / 1e6:.2f} MB", "size": (W, H)})


SPELL = {"Poitier": "Poitiers", "Shenyeng": "Shenyang", "Mudangiang": "Mudanjiang", "Oostanay": "Kostanay", "Nur-Sultan": "Astana", "Khmelnytskyy": "Khmelnytskyi",
         "Washington, D.C.": "Washington", "Archangel": "Arkhangelsk", "Velikiy Novgorod": "Novgorod", "Velikiy Ustyug": "Ustyug", "St. Petersburg": "Saint Petersburg",
         "Southend-on-Sea": "Norwich", "Vaduz": "Innsbruck", "Yuzhno Sakhalinsk": "Sakhalin", "Balochistan": "Kalat", "Quiemo": "Qiemo", "Shache": "Yarkand", "Tibet": "Nagqu",
         "Bandjarmasin": "Banjarmasin", "St. John's": "Saint John's", "Kirovohrad": "Kropyvnytskyi", "Mykolayiv": "Mykolaiv", "Zaporizhzhya": "Zaporizhzhia", "Rodos": "Rhodes",
         "Iraklio": "Heraklion", "Colombia": "Yopal", "Mitilini": "Lesbos", "Ōsaka": "Osaka", "Nikolayevsk na Amure": "Nikolayevsk"}
# rocks with nobody on them, and places too small to fight over
DROP = {"Paracel Islands", "Lord Howe Island", "Macquarie Island", "Antipodes Islands", "Auckland Islands", "Raoul Island Station", "Bouvet Island", "Atafu", "Sint Eustatius", "Hatohobei",
        "Coralline Seychelles", "Agaléga", "Rodrigues", "Kiribati", "San Andrés", "Archipelago of Saint Andréws", "Annobón", "Venezuela"}
DROP_COUNTRY = {"ATF", "SGS", "FLK"}


HABIT = [1.0, 1.7, 0.75, 0.3, 0.45, 0.35, 0.3, 0.05, 0.02, 0.6]


def main():
    print("reading")
    cities = [{"name": r["name"], "lon": r["longitude"], "lat": r["latitude"], "pop": max(r["pop_max"] or 0, 0), "cap": r["adm0cap"] == 1, "c": r["adm0_a3"]}
              for r in read("ne_10m_populated_places_simple").iterRecords()]
    atoms = load_atoms()
    print("districts", len(atoms))
    ctree = STRtree([Point(c["lon"], c["lat"]) for c in cities])
    cut = []
    for a in atoms:
        c = a["g"].centroid
        k = round(a["km2"] / target(c.x, c.y, a["c"]))
        cut += split(a, k, [cities[i] for i in ctree.query(a["g"])]) if k >= 2 else [a]
    provs = merge(cut)
    print("provinces", len(provs))
    provs.sort(key=lambda p: (p["c"], -p["g"].centroid.y, p["g"].centroid.x))
    raw = shapely.coverage_simplify([p["g"] for p in provs], 0.055, simplify_boundary=True)
    for p, g in zip(provs, raw):
        p["full"] = p["g"]
        g = g if g.is_valid else g.buffer(0)
        p["g"] = tidy(g, 0.03 if p["km2"] > 20000 else 0.004)
    terrains(provs)

    ptree = STRtree([p["full"] for p in provs])
    inside = collections.defaultdict(list)
    for c in cities:                                            # ports often sit a hair outside the coastline: give them the nearest province
        c["name"] = " ".join("".join(ch for ch in c["name"] if ch.isprintable()).split())
        for i in ptree.query_nearest(Point(c["lon"], c["lat"]), max_distance=0.2)[:1]:
            inside[i].append(c)
    seen = collections.Counter()
    for i, p in enumerate(provs):
        best = max(inside[i], key=lambda c: c["pop"] * (6 if c["cap"] else 1), default=None)
        spot = p["g"].geoms[0].representative_point()
        p["lon"], p["lat"] = (best["lon"], best["lat"]) if best else (spot.x, spot.y)
        p["name"] = best["name"] if best else p["name"]
        p["cap"] = bool(best and best["cap"])
        p["town"] = sum(c["pop"] for c in inside[i])
        seen[p["name"]] += 1
    for p in provs:
        p["name"] = SPELL.get(p["name"], p["name"])
    gone = {i for i, p in enumerate(provs) if p["c"] in DROP_COUNTRY or p["name"] in DROP or p["c"] == "COL" and p["lon"] < -79.5}
    inside = {k: inside[i] for k, i in enumerate(i for i in range(len(provs)) if i not in gone)}
    provs = [p for i, p in enumerate(provs) if i not in gone]
    seen = collections.Counter(p["name"] for p in provs)
    big = lambda i: max((c["pop"] for c in inside[i]), default=0)
    for i in sorted(range(len(provs)), key=big):                # two towns with one name: the lesser one takes the name of its next town
        p = provs[i]
        if seen[p["name"]] > 1 and not p["cap"]:
            alt = next((c["name"] for c in sorted(inside[i], key=lambda c: -c["pop"]) if seen[c["name"]] == 0), None)
            if alt:
                seen[p["name"]] -= 1
                p["name"] = alt
                seen[alt] += 1

    info = {r["ADM0_A3"]: r for r in read("ne_50m_admin_0_countries").iterRecords()}
    for c in sorted({p["c"] for p in provs}):
        mine = [p for p in provs if p["c"] == c]
        hab = sum(p["km2"] * HABIT[p["terrain"]] for p in mine) or 1
        town = sum(p["town"] for p in mine) or 1
        pop = float(info[c]["POP_EST"]) if c in info and info[c]["POP_EST"] and info[c]["POP_EST"] > 0 else hab * 20
        for p in mine:
            p["pop"] = pop * (0.6 * p["town"] / town + 0.4 * p["km2"] * HABIT[p["terrain"]] / hab)

    print("seas")
    zones, links = seas(provs)
    for k, p in enumerate(provs):
        p["good"] = goods(p, k)

    print("border lines")
    arcs, rings = topology([p["g"] for p in provs])
    near = [collections.Counter() for _ in provs]
    for line, s in arcs:
        if len(s) == 2:
            L = sum(math.hypot((b[0] - a[0]) * math.cos(math.radians(a[1] / Q)), b[1] - a[1]) for a, b in zip(line, line[1:])) / Q * KM
            near[s[0]][s[1]] += L
            near[s[1]][s[0]] += L
    # short hops over water count as neighbours too: ferries, straits, island chains
    pts = [np.array([v for q in p["g"].geoms for v in q.exterior.coords]) for p in provs]
    boxes = STRtree([p["g"] for p in provs])
    hops = []
    for i, p in enumerate(provs):
        if not p["sea"]:
            continue
        for j in boxes.query(p["g"].buffer(0.9)):
            if j <= i or j in near[i] or not provs[j]["sea"]:
                continue
            d = p["g"].distance(provs[j]["g"])
            if d < 0.75 and not any(k in near[j] for k in near[i]):
                hops.append((i, int(j)))
    alone = [i for i in range(len(provs)) if not near[i] and not any(i in h for h in hops)]
    for i in alone:                                             # specks in the ocean that no sea zone touches: the two nearest seas will do
        if not provs[i]["sea"]:
            far = [math.hypot((z["lon"] - provs[i]["lon"]) * math.cos(math.radians(provs[i]["lat"])), z["lat"] - provs[i]["lat"]) for z in zones]
            provs[i]["sea"] = [int(k) for k in np.argsort(far)[:2]]

    cc = sorted({p["c"] for p in provs})
    head = {
        "about": "Provinces made from Natural Earth (public domain, naturalearthdata.com). See build_map.py.",
        "q": Q, "terrain": TERRAIN, "goods": GOODS,
        "countries": [[c, info[c]["NAME_LONG"] if c in info else c, info[c]["SUBREGION"] if c in info else "", int(info[c]["GDP_MD"]) if c in info else 0,
                       info[c]["ADMIN"] if c in info else c] for c in cc],
        "provinces": [[p["name"], cc.index(p["c"]), round(p["lon"] * Q), round(p["lat"] * Q), round(p["km2"]), round(p["pop"] / 1000), p["terrain"], p["good"], 1 if p["cap"] else 0] for p in provs],
        "shore": [p["sea"] for p in provs],
        "hops": hops,
        "seas": [[z["name"], round(z["lon"] * Q), round(z["lat"] * Q)] for z in zones], "sealinks": links,
    }
    flat = []
    for line, s in arcs:
        flat.append(len(line))
        flat += [s[0], s[1] if len(s) > 1 else -1]
        x = y = 0
        for a, b in line:
            flat += [a - x, b - y]
            x, y = a, b
    head["arcs"] = [len(arcs), pack(flat)]
    flat = []
    for i, refs in rings:
        flat += [i, len(refs)] + refs
    head["rings"] = [len(rings), pack(flat)]
    path = os.path.join(HERE, "map.json")
    json.dump(head, open(path, "w"), ensure_ascii=False, separators=(",", ":"))
    print({"provinces": len(provs), "countries": len(cc), "arcs": len(arcs), "points": sum(len(a[0]) for a in arcs), "seas": len(zones), "sealinks": len(links),
           "hops": len(hops), "only_by_sea": len(alone), "map.json": f"{os.path.getsize(path) / 1e6:.2f} MB"})


if __name__ == "__main__":
    if "--relief" in sys.argv:
        relief()
    else:
        main()
