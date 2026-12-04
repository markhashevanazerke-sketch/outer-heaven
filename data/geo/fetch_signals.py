#!/usr/bin/env python3
"""Fetch mapped traffic lights and pedestrian crossings in central Kyzylorda."""
import json
import os
import subprocess
import time
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "street_furniture.geojson")
S, W, N, E = 44.813, 65.462, 44.884, 65.548
GRID = 4


def fetch(w, s, e, n):
    url = f"https://api.openstreetmap.org/api/0.6/map?bbox={w:.6f},{s:.6f},{e:.6f},{n:.6f}"
    for attempt in range(4):
        try:
            response = subprocess.run(
                ["curl", "-fLsS", "--max-time", "90", "-A", "OuterHeaven-Kyzylorda/1.0", url],
                capture_output=True, check=True,
            )
            return ET.fromstring(response.stdout)
        except Exception as error:
            print(f"retry {attempt + 1}: {error}", flush=True)
            if attempt == 3:
                raise
            time.sleep(2 * (attempt + 1))


def main():
    features = {}
    dy, dx = (N - S) / GRID, (E - W) / GRID
    for row in range(GRID):
        for col in range(GRID):
            s, n = S + row * dy, S + (row + 1) * dy
            w, e = W + col * dx, W + (col + 1) * dx
            print(f"sector {row + 1}/{GRID}, {col + 1}/{GRID}", flush=True)
            root = fetch(w, s, e, n)
            for node in root.iter("node"):
                tags = {tag.attrib["k"]: tag.attrib["v"] for tag in node.iter("tag")}
                kind = tags.get("highway")
                if kind not in ("traffic_signals", "crossing"):
                    continue
                osm_id = int(node.attrib["id"])
                features[osm_id] = {
                    "type": "Feature", "id": osm_id,
                    "properties": {"kind": kind, "crossing": tags.get("crossing", ""), "name": tags.get("name", "")},
                    "geometry": {"type": "Point", "coordinates": [float(node.attrib["lon"]), float(node.attrib["lat"])]},
                }
            time.sleep(0.5)
    result = {"type": "FeatureCollection", "attribution": "© OpenStreetMap contributors, ODbL", "features": list(features.values())}
    with open(OUT, "w", encoding="utf-8") as file:
        json.dump(result, file, ensure_ascii=False, separators=(",", ":"))
    print(f"Saved {sum(f['properties']['kind']=='traffic_signals' for f in features.values())} signals and "
          f"{sum(f['properties']['kind']=='crossing' for f in features.values())} crossings", flush=True)


if __name__ == "__main__":
    main()
