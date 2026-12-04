#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Скачивает реальную геометрию Кызылорды с официального OSM API.

Город: центр 44.8427, 65.5036. Бокс: 44.815..44.875 x 65.470..65.545.
Бокс режется на 3x3 секторов (лимит API ~50k нод на запрос).
Результат: geo/kyzylorda_full.json
"""
import json
import os
import time
import urllib.request
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "kyzylorda_full.json")

S, W, N, E = 44.815, 65.470, 44.875, 65.545
GRID = 3
UA = {"User-Agent": "KyzylordaOS-hackathon/1.0 (educational demo; local)"}


def fetch_bbox(w1, s1, e1, n1, retry=3):
    url = (f"https://api.openstreetmap.org/api/0.6/map?bbox="
           f"{w1:.5f},{s1:.5f},{e1:.5f},{n1:.5f}")
    for attempt in range(retry):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read()
        except Exception as e:
            code = getattr(e, "code", None)
            print(f"    retry {attempt+1}: {e}")
            if code == 413:
                raise
            time.sleep(3 * (attempt + 1))
    raise RuntimeError("fetch failed")


def main():
    nodes = {}     # id -> (lat, lng)
    ways = {}      # id -> {"tags": {...}, "nds": [ids]}
    order = []

    dh, dw = (N - S) / GRID, (E - W) / GRID
    for gy in range(GRID):
        for gx in range(GRID):
            w1 = W + gx * dw
            s1 = S + (GRID - 1 - gy) * dh
            e1 = w1 + dw
            n1 = s1 + dh
            print(f"chunk ({gx},{gy}) {w1:.4f},{s1:.4f},{e1:.4f},{n1:.4f} ... ", end="", flush=True)
            try:
                xml = fetch_bbox(w1, s1, e1, n1)
            except Exception as e:
                print(f"FAIL {e} — пропускаю")
                continue
            root = ET.fromstring(xml)
            n_n = n_w = 0
            for nd in root.iter("node"):
                nodes[nd.get("id")] = (float(nd.get("lat")), float(nd.get("lon")))
                n_n += 1
            for w in root.iter("way"):
                tags = {t.get("k"): t.get("v") for t in w.iter("tag")}
                nds = [x.get("ref") for x in w.iter("nd")]
                if not nds:
                    continue
                if w.get("id") in ways:
                    # дозагрузка отсутствующих нод (way пересекает чанк)
                    continue
                ways[w.get("id")] = {"tags": tags, "nds": nds}
                n_w += 1
            print(f"ok ({len(xml)//1024} КБ, +{n_n} нод, +{n_w} ways)")
            time.sleep(1.5)

    # сборка геометрии
    out_ways, out_water, out_amen = [], [], []
    for wid, w in ways.items():
        tags = w["tags"]
        geom = []
        ok = True
        for nid in w["nds"]:
            if nid in nodes:
                geom.append(nodes[nid])
            else:
                ok = False
                break
        if not ok or len(geom) < 2:
            continue
        rec = {"id": wid, "tags": tags, "geometry": [[round(a, 6), round(b, 6)] for a, b in geom]}
        if "highway" in tags:
            out_ways.append(rec)
        elif "waterway" in tags:
            out_water.append(rec)
        elif "landuse" in tags:
            pass
    for nd_el in []:  # amenity nodes не собираем (limit), будем геккодить отдельным запросом
        pass

    result = {"fetched_at": time.strftime("%Y-%m-%d %H:%M %Z"),
              "bbox": [S, W, N, E],
              "ways": out_ways, "waterways": out_water}
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False)

    named = [w for w in out_ways if w["tags"].get("name")]
    print(f"\nготово: {len(out_ways)} дорог ({len(named)} с именами), {len(out_water)} водных")
    print("примеры имён:", sorted(set(w["tags"]["name"] for w in named))[:30])
    print("реки/арыки:", [w["tags"].get("name") for w in out_water if w["tags"].get("name")][:10])


if __name__ == "__main__":
    main()
