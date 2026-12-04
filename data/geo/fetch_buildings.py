#!/usr/bin/env python3
"""Fetch OSM building footprints for the first Outer Heaven 3D area.

The local GeoJSON keeps the map usable without live Overpass requests. OSM
geometry is real; fallback heights are illustrative when OSM has no height tag.
"""
import json
import os
import time
import urllib.request
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "buildings.geojson")
S, W, N, E = 44.813, 65.462, 44.884, 65.548
GRID = 4
UA = {"User-Agent": "OuterHeaven-Kyzylorda/1.0 (local map prototype)"}


def fetch(w, s, e, n):
    url = f"https://api.openstreetmap.org/api/0.6/map?bbox={w:.6f},{s:.6f},{e:.6f},{n:.6f}"
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as response:
                return response.read()
        except Exception as error:
            print(f"  retry {attempt + 1}: {error}", flush=True)
            if attempt == 3:
                raise
            time.sleep(2 * (attempt + 1))


def meters(value):
    if not value:
        return None
    try:
        return float(value.lower().replace("meters", "").replace("meter", "").replace("m", "").strip())
    except ValueError:
        return None


def main():
    nodes, ways = {}, {}
    dy, dx = (N - S) / GRID, (E - W) / GRID
    for row in range(GRID):
        for col in range(GRID):
            s, n = S + row * dy, S + (row + 1) * dy
            w, e = W + col * dx, W + (col + 1) * dx
            print(f"sector {row + 1}/{GRID}, {col + 1}/{GRID}", flush=True)
            root = ET.fromstring(fetch(w, s, e, n))
            for node in root.iter("node"):
                nodes[node.attrib["id"]] = (round(float(node.attrib["lon"]), 7), round(float(node.attrib["lat"]), 7))
            for way in root.iter("way"):
                tags = {tag.attrib["k"]: tag.attrib["v"] for tag in way.iter("tag")}
                if "building" in tags and way.attrib["id"] not in ways:
                    ways[way.attrib["id"]] = (tags, [node.attrib["ref"] for node in way.iter("nd")])
            time.sleep(0.5)

    features = []
    known_heights = 0
    for osm_id, (tags, refs) in ways.items():
        if len(refs) < 4 or refs[0] != refs[-1] or any(ref not in nodes for ref in refs):
            continue
        ring = [nodes[ref] for ref in refs]
        if len(set(ring)) < 3:
            continue
        height = meters(tags.get("height"))
        levels = meters(tags.get("building:levels"))
        if height is None and levels is not None:
            height = levels * 3.2
        if height is not None:
            known_heights += 1
        else:
            height = 6.4 if tags.get("building") in ("house", "detached", "residential", "yes") else 9.6
        min_height = meters(tags.get("min_height")) or 0
        features.append({
            "type": "Feature",
            "id": int(osm_id),
            "properties": {
                "osm_id": int(osm_id),
                "type": tags.get("building"),
                "name": tags.get("name", ""),
                "height": round(max(2.5, min(height, 120)), 2),
                "min_height": round(max(0, min(min_height, height - 1)), 2),
                "height_source": "OSM" if "height" in tags or "building:levels" in tags else "estimate",
            },
            "geometry": {"type": "Polygon", "coordinates": [ring]},
        })
    result = {
        "type": "FeatureCollection",
        "attribution": "© OpenStreetMap contributors, ODbL",
        "bbox": [W, S, E, N],
        "features": features,
    }
    with open(OUT, "w", encoding="utf-8") as file:
        json.dump(result, file, ensure_ascii=False, separators=(",", ":"))
    print(f"Saved {len(features)} buildings ({known_heights} with mapped heights), {os.path.getsize(OUT)} bytes", flush=True)


if __name__ == "__main__":
    main()
