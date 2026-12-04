#!/usr/bin/env python3
"""Add local building typology and compact roof placements to OSM footprints.

Geometry and OSM tagged heights stay authoritative. Untagged heights, colours,
and roof forms are visual estimates based on Kyzylorda's prevailing housing type.
"""
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
BUILDINGS = os.path.join(HERE, "buildings.geojson")
ROOFS = os.path.join(HERE, "roofs.json")
C_LAT, C_LNG = 44.847, 65.505
MX = 111320 * math.cos(math.radians(C_LAT))
MY = 111320


def roof_shape(ring):
    points = [((x - C_LNG) * MX, (y - C_LAT) * MY) for x, y in ring[:-1]]
    if len(points) < 4:
        return None
    best = max(((points[(i + 1) % len(points)][0] - p[0],
                 points[(i + 1) % len(points)][1] - p[1]) for i, p in enumerate(points)),
               key=lambda d: d[0] * d[0] + d[1] * d[1])
    angle = math.atan2(best[1], best[0])
    ux, uy = math.cos(angle), math.sin(angle)
    vx, vy = -uy, ux
    u = [x * ux + y * uy for x, y in points]
    v = [x * vx + y * vy for x, y in points]
    length, width = max(u) - min(u), max(v) - min(v)
    if length < 6 or width < 4 or length > 45 or width > 30:
        return None
    area = abs(sum(points[i][0] * points[(i + 1) % len(points)][1] -
                   points[(i + 1) % len(points)][0] * points[i][1]
                   for i in range(len(points))) / 2)
    if area / (length * width) < 0.68:
        return None
    cu, cv = (max(u) + min(u)) / 2, (max(v) + min(v)) / 2
    x, y = cu * ux + cv * vx, cu * uy + cv * vy
    return {"lng": round(C_LNG + x / MX, 7), "lat": round(C_LAT + y / MY, 7),
            "angle": round(angle, 4), "length": round(length, 1),
            "width": round(width, 1), "area": area}


def main():
    data = json.load(open(BUILDINGS, encoding="utf-8"))
    roofs = []
    for feature in data["features"]:
        prop = feature["properties"]
        kind = prop["type"]
        osm_height = prop["height_source"] == "OSM"
        shape = roof_shape(feature["geometry"]["coordinates"][0])
        area = shape["area"] if shape else 0
        seed = int(prop["osm_id"]) % 101
        if kind in ("apartments", "dormitory"):
            facade = "brick" if seed % 3 == 0 else "concrete"
            if not osm_height:
                prop["height"] = 16.0
        elif kind in ("office", "retail", "commercial", "school", "hospital", "university"):
            facade = "sand" if seed % 3 == 0 else "plaster"
            if not osm_height:
                prop["height"] = 9.6
        elif area > 550:
            facade = "concrete" if seed % 2 == 0 else "sand"
            if not osm_height:
                prop["height"] = 6.2
        else:
            facade = ("plaster", "sand", "brick", "plaster", "cream")[seed % 5]
            if not osm_height:
                prop["height"] = 3.5 if area < 260 else 4.2
        prop["facade"] = facade
        prop["roof_tone"] = ("slate", "rust", "green", "slate", "blue")[seed % 5]
        prop["height_method"] = "mapped" if osm_height else "typology estimate"
        has_gable = bool(shape and not osm_height and kind not in
                         ("apartments", "dormitory", "office", "retail", "commercial", "school", "hospital", "university")
                         and area < 370)
        prop["roof_model"] = "gable" if has_gable else "flat"
        if has_gable:
            roofs.append({
                "c": [shape["lng"], shape["lat"]],
                "a": shape["angle"], "l": shape["length"], "w": shape["width"],
                "z": prop["height"], "h": round(min(2.0, max(0.8, shape["width"] * 0.18)), 2),
                "tone": prop["roof_tone"],
            })
    with open(BUILDINGS, "w", encoding="utf-8") as file:
        json.dump(data, file, ensure_ascii=False, separators=(",", ":"))
    with open(ROOFS, "w", encoding="utf-8") as file:
        json.dump({"attribution": "Footprints © OpenStreetMap contributors; roof form and colour estimated",
                   "roofs": roofs}, file, ensure_ascii=False, separators=(",", ":"))
    print(f"Refined {len(data['features'])} buildings, generated {len(roofs)} roof placements")


if __name__ == "__main__":
    main()
