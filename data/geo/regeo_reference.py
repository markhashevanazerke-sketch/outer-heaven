#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Re-geo: переносит все справочники KyzylordaOS на РЕАЛЬНУЮ уличную сеть
Кызылорды (geo/kyzylorda_full.json, скачано с OSM).

Важно: ID и имена объектов НЕ меняются (от них зависит calendar.json и
генераторы событий) — меняются только координаты и привязки.

Обновляет: districts.csv, streets.csv, objects.csv, cameras.csv, vehicles.csv.
Не трогает: weather.csv, services.csv, calendar.json, events*.jsonl.
"""
import csv
import json
import math
import os
import random
from datetime import datetime, timedelta

random.seed(777)

HERE = os.path.dirname(os.path.abspath(__file__))   # .../data/geo
DATA = os.path.dirname(HERE)                        # .../data

osm = json.load(open(os.path.join(HERE, "kyzylorda_full.json"), encoding="utf-8"))
WAYS = osm["ways"]
WATER = osm["waterways"]


def seg_km(a, b):
    R = 6371
    x = (math.sin((b[0] - a[0]) * math.pi / 360) ** 2 +
         math.cos(a[0] * math.pi / 180) * math.cos(b[0] * math.pi / 180) *
         math.sin((b[1] - a[1]) * math.pi / 360) ** 2)
    return 2 * R * math.asin(math.sqrt(x))


def way_km(w):
    g = w["geometry"]
    return sum(seg_km(g[i], g[i + 1]) for i in range(len(g) - 1))


def point_along(w, frac):
    g = w["geometry"]
    lens = [seg_km(g[i], g[i + 1]) for i in range(len(g) - 1)]
    total = sum(lens)
    target = total * frac
    acc = 0
    for i, L in enumerate(lens):
        if acc + L >= target or i == len(lens) - 1:
            f = 0.0 if L == 0 else min(1.0, (target - acc) / L)
            a, b = g[i], g[i + 1]
            return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
        acc += L
    return g[-1]


def jitter(p, meters, ang=None):
    """смещение в метрах (перпендикуляр если ang=None)"""
    if ang is None:
        ang = random.uniform(0, 2 * math.pi)
    dlat = math.cos(ang) * meters / 111320
    dlng = math.sin(ang) * meters / (111320 * math.cos(p[0] * math.pi / 180))
    return [p[0] + dlat, p[1] + dlng]


def perp_jitter(p, prev, nextp, meters):
    dx = nextp[0] - prev[0]
    dy = nextp[1] - prev[1]
    n = math.hypot(dx, dy) or 1
    px, py = -dy / n, dx / n
    s = random.choice([-1, 1]) * meters
    return [p[0] + px * s / 111320, p[1] + py * s / (111320 * math.cos(p[0] * math.pi / 180))]


# ------------------------------------------------------------------ сеть дорог

HW_CLASS = {"motorway": 0, "trunk": 1, "primary": 2, "secondary": 3,
            "tertiary": 4, "residential": 5, "unclassified": 6}
roads = []          # (cls, name, way, [sample points])
for w in WAYS:
    h = w["tags"].get("highway")
    if h not in HW_CLASS or len(w["geometry"]) < 2:
        continue
    pts = []
    for i in range(len(w["geometry"]) - 1):
        a, b = w["geometry"][i], w["geometry"][i + 1]
        L = seg_km(a, b)
        n = max(1, int(L / 0.03))
        for k in range(n + 1):
            f = k / n
            pts.append([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f])
    roads.append({"cls": HW_CLASS[h], "name": w["tags"].get("name"),
                  "way": w, "points": pts})

river = [w for w in WATER if w["tags"].get("name") == "Сырдария"]
canals = [w for w in WATER if w["tags"].get("waterway") == "canal" and way_km(w) > 0.1]
drains = [w for w in WATER if w["tags"].get("waterway") == "drain"]
all_water_ways = canals + drains


def sample_water(w):
    pts = []
    for i in range(len(w["geometry"]) - 1):
        a, b = w["geometry"][i], w["geometry"][i + 1]
        L = seg_km(a, b)
        n = max(1, int(L / 0.05))
        for k in range(n + 1):
            f = k / n
            pts.append([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f])
    return pts

river_pts = [p for w in river for p in sample_water(w)]
river_pts = [p for p in river_pts if 44.80 < p[0] < 44.885 and 65.44 < p[1] < 65.57]  # только в границах города
canal_pts = [p for w in canals for p in sample_water(w)]
drain_pts = [p for w in drains for p in sample_water(w)]

placed = []         # занятые точки (мин. дистанция)

def take(point, min_dist=0.12, tries=50):
    for _ in range(tries):
        cand = jitter(point, random.uniform(15, 70))
        if all(seg_km(cand, q) >= min_dist for q in placed[-400:]):
            placed.append(cand)
            return cand
    placed.append(point)
    return point


def pick_road(cls_max, cls_min, exclude_near=None, min_dist=0.25):
    pool = [r for r in roads if cls_min <= r["cls"] <= cls_max and r["points"]]
    if not pool:
        pool = roads
    for _ in range(60):
        r = random.choice(pool)
        p = random.choice(r["points"])
        if exclude_near and seg_km(p, exclude_near) < min_dist:
            continue
        return r, p
    r = pool[0]
    return r, random.choice(r["points"])


# ------------------------------------------------------------------ районы

DIST_CENTERS = {
    "D01": [44.862, 65.480],  # северо-запад (Хон Бен До, Әл Фараби)
    "D02": [44.855, 65.500],  # центр-север (Сүлейменов, Қараманов)
    "D03": [44.848, 65.515],  # центр-восток
    "D04": [44.862, 65.525],  # северо-восток
    "D05": [44.840, 65.532],  # восток (Қорқыт Ата, Жаппасбай)
    "D06": [44.840, 65.488],  # центр-запад
    "D07": [44.828, 65.510],  # юг (Назарбаев д., Абай д.)
    "D08": [44.845, 65.472],  # запад (у реки)
}
DIST_NAMES = {
    "D01": "Байтерек", "D02": "Қазыбек би", "D03": "Жәнібек", "D04": "Ақмешіт",
    "D05": "Тәуелсіздік", "D06": "Жаркент", "D07": "Бейбітшілік", "D08": "Жаңа қала",
}
def district_of(p):
    return min(DIST_CENTERS, key=lambda d: seg_km(p, DIST_CENTERS[d]))

# ------------------------------------------------------------------ streets.csv

named = sorted([r for r in roads if r["name"]],
               key=lambda r: (r["cls"], -way_km(r["way"])))
unnamed = [r for r in roads if not r["name"]]
streets_rows = []
for i, r in enumerate(named[:100]):
    g = r["way"]["geometry"]
    mid = point_along(r["way"], 0.5)
    streets_rows.append({
        "id": f"S{i+1:03d}", "name": r["name"],
        "district_id": district_of(mid), "lat": f"{mid[0]:.6f}", "lng": f"{mid[1]:.6f}",
        "length_m": int(way_km(r["way"]) * 1000),
        "type": "main" if r["cls"] <= 2 else ("secondary" if r["cls"] <= 3 else "alley"),
    })
j = 101
for r in random.sample(unnamed, min(20, len(unnamed))):
    g = r["way"]["geometry"]
    mid = point_along(r["way"], 0.5)
    streets_rows.append({
        "id": f"S{j:03d}", "name": f"{random.choice(['Проезд','Шоғыр'])} {j-100}",
        "district_id": district_of(mid), "lat": f"{mid[0]:.6f}", "lng": f"{mid[1]:.6f}",
        "length_m": int(way_km(r["way"]) * 1000), "type": "alley",
    })
    j += 1

# ------------------------------------------------------------------ objects.csv

def read_old(name):
    with open(os.path.join(DATA, name), newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))

old_objs = read_old("objects.csv")
old_cams = read_old("cameras.csv")
old_vehs = read_old("vehicles.csv")

def find_road_near(name_contains, cls_max=3):
    cands = [r for r in roads if r["name"] and name_contains.lower() in r["name"].lower()
             and r["cls"] <= cls_max]
    return max(cands, key=lambda r: way_km(r["way"])) if cands else None

def place_on_road(name_contains, frac, meters_jitter=60):
    r = find_road_near(name_contains)
    if not r:
        r, p = pick_road(3, 5)
    else:
        p = point_along(r["way"], frac)
    return r, take(jitter(p, meters_jitter))

def place_on_water(pts, frac, meters_jitter=40):
    p = pts[int(frac * (len(pts) - 1))]
    return take(jitter(p, meters_jitter))

# якоря (важные ID из calendar.json и gen_events_p2.py)
ANCHORS = {}
r_elp, p_elp = place_on_road("Әл Фараби", 0.5)
ANCHORS["OBJ-0356"] = p_elp                       # road_section, затор (норд)
r_kort, p_kort = place_on_road("Қорқыт Ата", 0.35)
ANCHORS["OBJ-0351"] = p_kort                      # road_section, затор (восток)
r_bait, p_bait = place_on_road("Байтұрсынов", 0.5)
ANCHORS["OBJ-0116"] = take(jitter(p_bait, 80))    # ТП-142, центр
r_abay, p_abay = place_on_road("Абай", 0.4)
ANCHORS["OBJ-0003"] = take(jitter(p_abay, 60))    # арык юг (drain-сеть рядом)
ANCHORS["OBJ-0256"] = place_on_road("Сүлейменов", 0.5)[1]   # Базар №2 (центр)
ANCHORS["OBJ-0257"] = place_on_road("Қараманов", 0.6)[1]    # Қарағай базары (запад)
ANCHORS["OBJ-0001"] = place_on_water(canals[0]["geometry"] if canals else river_pts, 0.25)  # Арық · 7-мкр
for i, oid in enumerate(["OBJ-0002", "OBJ-0004", "OBJ-0005", "OBJ-0012"]):
    src = canals[i % max(1, len(canals))]["geometry"] if canals else river_pts
    p = src[int((0.15 + 0.2 * i) * (len(src) - 1))]
    ANCHORS[oid] = take(jitter(p, 40))
ANCHORS["OBJ-0021"] = take(jitter(drain_pts[len(drain_pts)//3] if drain_pts else p_abay, 40))
ANCHORS["OBJ-0031"] = take(jitter(drain_pts[len(drain_pts)*2//3] if drain_pts else p_abay, 40))
ANCHORS["OBJ-0306"] = take(jitter(p_bait, 150))
ANCHORS["OBJ-0307"] = take(jitter(p_kort, 150))

# остальные объекты — по типам
TYPE_PREF = {   # type -> (cls_min, cls_max)
    "substation": (4, 6), "school": (4, 6), "clinic": (3, 5),
    "drainage": (5, 6), "fountain": (3, 5), "park": (3, 5),
    "square": (2, 4), "green_zone": (4, 6), "road_section": (2, 3),
    "market": (2, 4),
}
objs_rows = []
by_type_count = {}
for o in old_objs:
    t = o["type"]
    if o["id"] in ANCHORS:
        p = ANCHORS[o["id"]]
    elif t == "riverbank":
        p = place_on_water(river_pts, random.random(), 60)
    elif t == "canal":
        src = canals[random.randrange(max(1, len(canals)))]["geometry"] if canals else drain_pts
        p = take(jitter(src[random.randrange(len(src))], 40))
    else:
        cmin, cmax = TYPE_PREF.get(t, (3, 6))
        r, rp = pick_road(cmax, cmin)
        p = take(jitter(rp, random.uniform(20, 90)))
    by_type_count[t] = by_type_count.get(t, 0) + 1
    objs_rows.append({
        "id": o["id"], "name": o["name"], "type": t,
        "district_id": district_of(p),
        "street_id": "",   # заполним ниже
        "lat": f"{p[0]:.6f}", "lng": f"{p[1]:.6f}",
        "zone": "riverside" if t == "riverbank" else
                ("core" if district_of(p) in ("D02", "D03", "D06", "D07") else "residential"),
    })

# street_id — ближайшая улица из streets_rows
def nearest_street_id(p):
    best, bd = "", 1e9
    for s in streets_rows:
        d = seg_km(p, [float(s["lat"]), float(s["lng"])])
        if d < bd:
            bd, best = d, s["id"]
    return best
for row in objs_rows:
    p = [float(row["lat"]), float(row["lng"])]
    row["street_id"] = nearest_street_id(p)

# ------------------------------------------------------------------ cameras.csv

cams_rows = []
for i, c in enumerate(old_cams):
    ctype = c["type"]
    if ctype == "ecology":
        src = canal_pts or river_pts
        p = take(jitter(src[random.randrange(len(src))], 50), min_dist=0.10)
        rname = "арна"
    else:
        cmin, cmax = (0, 3) if ctype == "traffic" else (2, 5)
        r, rp = pick_road(cmax, cmin)
        p = take(jitter(rp, random.uniform(10, 50)), min_dist=0.10)
        rname = r["name"] or f"көше-{i+1}"
    cams_rows.append({
        "id": c["id"], "name": f"Камера · {rname}",
        "type": ctype, "street_id": nearest_street_id(p),
        "lat": f"{p[0]:.6f}", "lng": f"{p[1]:.6f}",
        "status": c["status"],
    })

# ------------------------------------------------------------------ vehicles.csv

GARAGES = [[44.845, 65.480], [44.840, 65.507], [44.852, 65.530]]  # запад, центр, восток
def snap_to_road(p):
    best, bd = p, 1e9
    for r in roads:
        for q in r["points"][::8]:
            d = seg_km(p, q)
            if d < bd:
                bd, best = d, q
    return best

vehs_rows = []
for i, v in enumerate(old_vehs):
    g = snap_to_road(GARAGES[i % 3])
    vehs_rows.append({
        "id": v["id"], "callsign": v["callsign"], "type": v["type"],
        "district_id": district_of(g),
        "home_lat": f"{g[0]:.6f}", "home_lng": f"{g[1]:.6f}",
        "speed_kmh": v["speed_kmh"], "status": v["status"],
    })

# ------------------------------------------------------------------ districts.csv

with open(os.path.join(DATA, "districts.csv"), newline="", encoding="utf-8") as f:
    old_dist = list(csv.DictReader(f))
dist_rows = []
for d in old_dist:
    c = DIST_CENTERS[d["id"]]
    dist_rows.append({"id": d["id"], "name": DIST_NAMES[d["id"]],
                      "lat": f"{c[0]:.5f}", "lng": f"{c[1]:.5f}"})

# ------------------------------------------------------------------ запись

def write_csv(name, rows):
    with open(os.path.join(DATA, name), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)

write_csv("districts.csv", dist_rows)
write_csv("streets.csv", streets_rows)
write_csv("objects.csv", objs_rows)
write_csv("cameras.csv", cams_rows)
write_csv("vehicles.csv", vehs_rows)

# ------------------------------------------------------------------ отчёт

lats = [float(r["lat"]) for r in objs_rows]
lngs = [float(r["lng"]) for r in objs_rows]
print(f"objects: {len(objs_rows)} (types: {by_type_count})")
print(f"bbox объектов: {min(lats):.4f}..{max(lats):.4f} x {min(lngs):.4f}..{max(lngs):.4f}")
print(f"streets: {len(streets_rows)} (реальных имён: {sum(1 for s in streets_rows if 'Проезд' not in s['name'] and 'Шоғыр' not in s['name'])})")
print(f"cameras: {len(cams_rows)} | vehicles: {len(vehs_rows)} | districts: {len(dist_rows)}")
print("якоря:")
for k in ["OBJ-0001", "OBJ-0116", "OBJ-0256", "OBJ-0257", "OBJ-0351", "OBJ-0356"]:
    r = next(x for x in objs_rows if x["id"] == k)
    print(f"  {k} {r['name']:22} {r['lat']},{r['lng']} ({r['district_id']})")

# целостность: все ID calendar.json на месте
cal = json.load(open(os.path.join(DATA, "calendar.json"), encoding="utf-8"))
ids = {r["id"] for r in objs_rows}
miss = [m["object_id"] for m in cal["major_incidents"] if m["object_id"] not in ids]
miss += [h["object_id"] for h in cal.get("hotspots", []) if h["object_id"] not in ids]
print("calendar refs:", "OK" if not miss else f"MISSING {miss}")
