#!/usr/bin/env python3
"""Convert the saved OSM street snapshot to map-ready GeoJSON."""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.join(HERE, "kyzylorda_full.json")
OUT = os.path.join(HERE, "streets.geojson")


def main():
    data = json.load(open(SOURCE, encoding="utf-8"))
    features = []
    for way in data["ways"]:
        tags = way["tags"]
        kind = tags.get("highway", "")
        if kind in ("footway", "steps", "pedestrian", "path", "cycleway"):
            continue
        geometry = [[lng, lat] for lat, lng in way["geometry"]]
        if len(geometry) < 2:
            continue
        features.append({
            "type": "Feature",
            "properties": {
                "osm_id": int(way["id"]),
                "class": kind,
                "name": tags.get("name", ""),
                "surface": tags.get("surface", ""),
                "lanes": tags.get("lanes", ""),
                "bridge": tags.get("bridge", "") == "yes",
            },
            "geometry": {"type": "LineString", "coordinates": geometry},
        })
    with open(OUT, "w", encoding="utf-8") as file:
        json.dump({"type": "FeatureCollection", "features": features,
                   "attribution": "© OpenStreetMap contributors, ODbL"},
                  file, ensure_ascii=False, separators=(",", ":"))
    print(f"Saved {len(features)} streets, {os.path.getsize(OUT)} bytes")


if __name__ == "__main__":
    main()
