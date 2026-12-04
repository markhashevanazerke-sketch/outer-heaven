#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Проверка events_part1.jsonl: JSON-валидность, ссылки, major_incidents, ts."""

import csv
import json
import os
from collections import Counter
from datetime import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.dirname(HERE)
F = os.path.join(DATA, "events_part1.jsonl")

def load_csv(name):
    with open(os.path.join(DATA, name), newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))

obj_ids = {r["id"] for r in load_csv("objects.csv")}
cam_ids = {r["id"] for r in load_csv("cameras.csv")}
veh_ids = {r["id"] for r in load_csv("vehicles.csv")}

lines = open(F, encoding="utf-8").read().splitlines()
ok = 0
evs = []
for i, ln in enumerate(lines, 1):
    try:
        ev = json.loads(ln)
        ok += 1
        evs.append(ev)
    except Exception as e:
        print(f"BAD JSON line {i}: {e}")
print(f"lines={len(lines)}  valid JSON: {ok}")

print("by type:", dict(Counter(e["type"] for e in evs).most_common()))
print("by severity:", dict(Counter(e["severity"] for e in evs).most_common()))

# ------------------------------------------------------------- ссылки
bad = []
AGENTS = {"AGENT-DIAG", "AGENT-FUSION", "AGENT-DISP", "AGENT-PRED", "AGENT-CTRL",
          "AGENT-ECON", "AGENT-AUDIT", "CITIZEN", "102", "103", "112"}
for e in evs:
    if e["object_id"] not in (None, "") and e["object_id"] not in obj_ids:
        bad.append((e["id"], "object_id", e["object_id"]))
    if e["vehicle_id"] not in (None, "") and e["vehicle_id"] not in veh_ids:
        bad.append((e["id"], "vehicle_id", e["vehicle_id"]))
    s = e["source"]
    if s.startswith("CAM-") and s not in cam_ids:
        bad.append((e["id"], "source", s))
    if s.startswith("VH-") and s not in veh_ids:
        bad.append((e["id"], "source", s))
    if s.startswith("WATER-") and s not in {f"WATER-0{i}" for i in range(1, 7)}:
        bad.append((e["id"], "source", s))
    if not (s in AGENTS or s.startswith(("CAM-", "VH-", "WATER-"))
            or s in {v["callsign"] for v in load_csv("vehicles.csv")}):
        bad.append((e["id"], "source_unknown", s))
    if e["lat"] is not None and not (44.5 <= e["lat"] <= 45.1 and 65.4 <= e["lng"] <= 66.0):
        bad.append((e["id"], "coords", (e["lat"], e["lng"])))
print("refs OK" if not bad else f"BROKEN: {bad[:20]}")

# ------------------------------------------------------------- ts-порядок
ts = [e["ts"] for e in evs]
strict = all(a < b for a, b in zip(ts, ts[1:]))
inwin = all("2026-10-13T00:00:00+05:00" <= t <= "2026-10-26T23:59:59+05:00" for t in ts)
tz = all(t.endswith("+05:00") for t in ts)
print(f"ts strictly ascending: {strict} | in window: {inwin} | all +05:00: {tz}")
dts = [datetime.fromisoformat(t) for t in ts]
gaps = [(dts[i + 1] - dts[i]).total_seconds() for i in range(len(dts) - 1)]
print(f"max gap: {max(gaps) / 3600:.1f} h, min gap: {min(gaps)} s")

# ------------------------------------------------------------- major incidents
maj = json.load(open(os.path.join(DATA, "calendar.json"), encoding="utf-8"))["major_incidents"]
maj = [m for m in maj if "2026-10-13" <= m["ts"][:10] <= "2026-10-26"]
by_inc = {}
for e in evs:
    if e["incident_id"]:
        by_inc.setdefault(e["incident_id"], []).append(e)
print(f"\nincidents total: {len(by_inc)} (chains: {[len(v) for k, v in sorted(by_inc.items()) if len(v) >= 10]})")
for m in maj:
    trig = [e for e in evs if e["ts"] == m["ts"] and e["object_id"] == m["object_id"]
            and e["incident_id"]]
    inc = trig[0]["incident_id"] if trig else None
    n = len(by_inc.get(inc, []))
    types = [e["type"] for e in by_inc.get(inc, [])]
    status = "OK " if (trig and n >= 10 and "audit" in types) else "MISS"
    print(f"{status} {m['ts']} {m['object_id']} {m['kind']:<9} -> {inc} steps={n} "
          f"chain={'→'.join(dict.fromkeys(types))}")

# ------------------------------------------------------------- примеры
print()
seen = set()
for e in evs:
    if e["type"] not in seen:
        seen.add(e["type"])
        if e["type"] in {"detect", "decide", "dispatch", "move", "verify", "report"}:
            print(json.dumps(e, ensure_ascii=False))
    if len(seen & {"detect", "decide", "dispatch", "move", "verify", "report"}) == 6:
        break
