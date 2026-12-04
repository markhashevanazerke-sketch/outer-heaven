#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""KyzylordaOS · synthetic event stream, PART 2.

Window: 2026-10-27T00:00:00+05:00 .. 2026-11-12T12:00:00+05:00 (16.5 days, UTC+5).
Pure stdlib, deterministic: random.seed(202).

Same schema/style as gen_events_p1.py (prefixes EVT-2 / INC-2).
Adds: kind=crowd, rich smoke-cam fire 11-05 (OBJ-0116), sensors WATER-07..10
(«новые датчики» commissioned in Oct), rain days from weather.csv.

Reads from data/: objects.csv, cameras.csv, vehicles.csv, weather.csv,
districts.csv, calendar.json. Writes: data/events_part2.jsonl.
"""

import csv
import json
import math
import os
import random
from datetime import date, datetime, timedelta, timezone

random.seed(202)

HERE = os.path.dirname(os.path.abspath(__file__))   # .../data/gen
DATA = os.path.dirname(HERE)                        # .../data
OUT = os.path.join(DATA, "events_part2.jsonl")

TZ = timezone(timedelta(hours=5))
WIN_START = datetime(2026, 10, 27, 0, 0, 0, tzinfo=TZ)
WIN_END = datetime(2026, 11, 12, 12, 0, 0, tzinfo=TZ)

# ---------------------------------------------------------------- references

def load_csv(name):
    with open(os.path.join(DATA, name), newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))

def load_json(name):
    with open(os.path.join(DATA, name), encoding="utf-8") as f:
        return json.load(f)

objects = {}
for r in load_csv("objects.csv"):
    objects[r["id"]] = {
        "id": r["id"], "name": r["name"], "type": r["type"],
        "district_id": r["district_id"], "street_id": r["street_id"],
        "lat": float(r["lat"]), "lng": float(r["lng"]), "zone": r["zone"],
    }
obj_list = list(objects.values())
obj_by_type = {}
for o in obj_list:
    obj_by_type.setdefault(o["type"], []).append(o)

cameras = [r for r in load_csv("cameras.csv") if r["status"] == "active"]
for c in cameras:
    c["lat"] = float(c["lat"])
    c["lng"] = float(c["lng"])

vehicles = {}
for r in load_csv("vehicles.csv"):
    v = {
        "id": r["id"], "callsign": r["callsign"], "type": r["type"],
        "district_id": r["district_id"],
        "home_lat": float(r["home_lat"]), "home_lng": float(r["home_lng"]),
        "speed_kmh": int(r["speed_kmh"]),
    }
    v["lat"], v["lng"] = v["home_lat"], v["home_lng"]
    vehicles[r["id"]] = v
veh_list = list(vehicles.values())

districts = {r["id"]: r["name"] for r in load_csv("districts.csv")}

calendar = load_json("calendar.json")
MAJORS = [m for m in calendar["major_incidents"]
          if WIN_START <= datetime.fromisoformat(m["ts"]) <= WIN_END]
MAJORS.sort(key=lambda m: m["ts"])

# rain days actually present in weather.csv inside the window
RAIN_DAYS = set()
with open(os.path.join(DATA, "weather.csv"), newline="", encoding="utf-8") as f:
    for r in csv.DictReader(f):
        if WIN_START <= datetime.fromisoformat(r["ts"]) <= WIN_END and float(r["precip_mm"]) > 0:
            RAIN_DAYS.add(r["ts"][:10])

# major water events: (sensor, object_id, datetime)
MAJOR_WATER = {
    "OBJ-0021": ("WATER-07", datetime(2026, 10, 27, 9, 0, tzinfo=TZ)),   # overflow crit
    "OBJ-0001": ("WATER-01", datetime(2026, 11, 3, 16, 0, tzinfo=TZ)),   # overflow warn
    "OBJ-0307": ("WATER-08", datetime(2026, 11, 6, 20, 10, tzinfo=TZ)),  # leak warn
    "OBJ-0031": ("WATER-09", datetime(2026, 11, 10, 0, 0, tzinfo=TZ)),   # overflow warn
}

# sensor fleet: p1 mapping kept + 4 «new» sensors (WATER-07..10)
WATER_MAP = {
    "WATER-01": "OBJ-0001",
    "WATER-02": "OBJ-0002",
    "WATER-03": "OBJ-0003",
    "WATER-04": "OBJ-0004",
    "WATER-05": "OBJ-0005",
    "WATER-06": "OBJ-0306",
    "WATER-07": "OBJ-0021",
    "WATER-08": "OBJ-0307",
    "WATER-09": "OBJ-0031",
    "WATER-10": "OBJ-0012",
}
WATER_INV = {v: k for k, v in WATER_MAP.items()}

# ------------------------------------------------------------------ helpers

def hav_km(a, b):
    R = 6371.0
    p1, p2 = math.radians(a["lat"]), math.radians(b["lat"])
    dp = math.radians(b["lat"] - a["lat"])
    dl = math.radians(b["lng"] - a["lng"])
    x = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(x))

def km1(x):
    return f"{x:.1f}".replace(".", ",")

def rnd_t(base, h1, h2, jsec=True):
    """random time inside [base+h1, base+h2), clamped to WIN_END"""
    sec = random.randint(0, int((h2 - h1) * 3600) - 1)
    t = base + timedelta(hours=h1, seconds=sec)
    if jsec:
        t = t.replace(second=0) + timedelta(seconds=random.randint(0, 59))
    return min(t, WIN_END - timedelta(minutes=2))

def pick_nearest(vtype, target, exclude=()):
    cands = [v for v in veh_list if v["type"] == vtype and v["id"] not in exclude]
    return min(cands, key=lambda v: hav_km(v, target))

def nearest_cam(target, cam_type=None):
    pool = [c for c in cameras if cam_type is None or c["type"] == cam_type]
    return min(pool, key=lambda c: hav_km(c, target))

# ------------------------------------------------------------------- events

events = []          # (dt, payload_dict)
_seq = [0]
_inc = [0]

def new_inc():
    _inc[0] += 1
    return f"INC-2{_inc[0]:03d}"

def add(dt, inc_id, source, etype, obj_id, veh_id, lat, lng, sev, summary, payload=None):
    dt = dt.replace(microsecond=0)
    _seq[0] += 1
    events.append((dt, _seq[0], {
        "ts": dt.astimezone(TZ).isoformat(timespec="seconds"),
        "id": None,
        "incident_id": inc_id,
        "source": source,
        "type": etype,
        "object_id": obj_id,
        "vehicle_id": veh_id,
        "lat": round(lat, 6) if lat is not None else None,
        "lng": round(lng, 6) if lng is not None else None,
        "severity": sev,
        "summary": summary,
        "payload": payload or {},
    }))

def dispatch_evt(inc_id, veh, target, dt):
    d = hav_km(veh, target)
    eta = max(3, round(d / (veh["speed_kmh"] / 60.0)))
    add(dt, inc_id, "AGENT-DISP", "dispatch", target["id"], veh["id"],
        target["lat"], target["lng"], "info",
        f"{veh['callsign']} → {km1(d)} км · ETA {eta} мин",
        {"vehicle_id": veh["id"], "distance_km": round(d, 2), "eta_min": eta})
    return eta

def move_chain(inc_id, veh, target, t0, n):
    """n telemetry pings, 1–3 min apart, home -> target, distance decreasing."""
    a = {"lat": veh["home_lat"], "lng": veh["home_lng"]}
    t = t0
    for i in range(1, n + 1):
        f = i / n
        t += timedelta(minutes=random.uniform(1.0, 3.0))
        pos = {"lat": a["lat"] + (target["lat"] - a["lat"]) * f,
               "lng": a["lng"] + (target["lng"] - a["lng"]) * f}
        remain = hav_km(pos, target)
        add(t, inc_id, veh["callsign"], "move", target["id"], veh["id"],
            pos["lat"], pos["lng"], "info",
            f"{veh['callsign']}: {km1(remain)} км · {veh['speed_kmh']} км/с",
            {"distance_km": round(remain, 2), "speed_kmh": veh["speed_kmh"],
             "progress": round(f, 2)})
    return t

def report_evt(inc_id, target, t, t0, tonnage=None, saved=None, extra=""):
    resp = max(1, int((t - t0).total_seconds() // 60))
    saved = saved or random.choice([4200, 7800, 9600, 12400, 15300, 18900])
    if tonnage:
        s = f"жауап {resp} мин · {km1(tonnage)} т · үнем ₮{saved}"
        pl = {"response_min": resp, "tonnage_t": tonnage, "saved_kzt": saved}
    else:
        s = f"жауап {resp} мин{extra} · үнем ₮{saved}"
        pl = {"response_min": resp, "saved_kzt": saved}
    add(t, inc_id, "AGENT-ECON", "report", target["id"], None,
        target["lat"], target["lng"], "info", s, pl)
    return resp

def audit_evt(inc_id, target, t, steps, reason):
    add(t, inc_id, "AGENT-AUDIT", "audit", target["id"], None,
        target["lat"], target["lng"], "info",
        f"{inc_id} · step {steps} · неге: {reason}",
        {"incident_id": inc_id, "steps": steps, "reason": reason})

# ------------------------------------------------------------ incident chains

def build_chain(spec):
    """spec: ts, kind, severity, target, major(bool), extra. Builds 6–23 events."""
    inc = new_inc()
    t0, target, kind, sev = spec["ts"], spec["target"], spec["kind"], spec["severity"]
    n_evt = 0

    def T(*a, **kw):
        nonlocal n_evt
        add(*a, **kw)
        n_evt += 1

    # 1) trigger -------------------------------------------------------------
    if kind == "dump":
        cam = nearest_cam(target)
        label = "ірі жинақ" if sev == "crit" else "таралған"
        T(t0, inc, cam["id"], "detect", target["id"], None, cam["lat"], cam["lng"], sev,
          f"cam-{cam['id'][4:]}: қоқыс анықталды · {label}",
          {"label": "trash", "conf": round(random.uniform(0.82, 0.97), 2)})
        diag_s = ("қоқыс · ірі · қайталау 4-ші → crit" if sev == "crit"
                  else "қоқыс · ірі · базар аймағы → high")
        vt = "garbage_truck"
    elif kind == "overflow":
        wat = WATER_INV[target["id"]]
        T(t0, inc, wat, "sensor", target["id"], None, target["lat"], target["lng"], sev,
          "деңгей 91% · артық · арна",
          {"level_pct": 91, "trend": "rising"})
        diag_s = "деңгей 91% · артық · арна → high"
        vt = "pump"
    elif kind == "leak":
        wat = WATER_INV[target["id"]]
        T(t0, inc, wat, "sensor", target["id"], None, target["lat"], target["lng"], sev,
          "қысым −22% · сізінді · құбыр",
          {"pressure_drop_pct": 22, "trend": "falling"})
        diag_s = "сізінді · қысым −22% → high"
        vt = "pump"
    elif kind == "jam":
        cam = nearest_cam(target, "traffic")
        T(t0, inc, cam["id"], "detect", target["id"], None, cam["lat"], cam["lng"], sev,
          f"cam-{cam['id'][4:]}: толқу · 1,4 км · 2 жолақ",
          {"label": "queue", "queue_km": 1.4, "conf": round(random.uniform(0.8, 0.95), 2)})
        diag_s = "толқу · 1,4 км · сағат шың → warn"
        vt = "police_102"
    elif kind == "crowd":
        cam = nearest_cam(target, "safety")
        T(t0, inc, cam["id"], "detect", target["id"], None, cam["lat"], cam["lng"], sev,
          f"cam-{cam['id'][4:]}: толпа · 40 адам · базар",
          {"label": "crowd", "people": 40, "conf": round(random.uniform(0.8, 0.94), 2)})
        diag_s = "толпа · 40 адам · базар → warn"
        vt = "police_102"
    elif kind == "order102":
        T(t0, inc, "102", "call_102", target["id"], None, target["lat"], target["lng"], sev,
          f"102: {spec['reason']} · көшеде",
          {"channel": "102", "reason": spec["reason"]})
        diag_s = "тәртіп · көше → warn"
        vt = "police_102"
    elif kind == "med103":
        T(t0, inc, "103", "call_103", target["id"], None, target["lat"], target["lng"], sev,
          f"103: жараланы · {spec['reason']}",
          {"channel": "103", "reason": spec["reason"]})
        diag_s = "жараланы · 103 → crit" if sev == "crit" else "жараланы · 103 → high"
        vt = "ambulance_103"
    elif kind == "fire":
        if spec.get("smoke_cam"):
            cam = nearest_cam(target, "safety")
            T(t0, inc, cam["id"], "detect", target["id"], None, cam["lat"], cam["lng"], "crit",
              f"cam-{cam['id'][4:]}: түтін · ТП · анық",
              {"label": "smoke", "conf": round(random.uniform(0.9, 0.98), 2)})
        else:
            T(t0, inc, "102", "call_102", target["id"], None, target["lat"], target["lng"], "crit",
              "102: өрт · ТП · түтін",
              {"channel": "102", "reason": "өрт · ТП"})
        diag_s = "өрт · ТП → crit"
        vt = "police_102"
    elif kind == "citizen":
        T(t0, inc, "CITIZEN", "citizen", target["id"], None, target["lat"], target["lng"], sev,
          spec["text"],
          {"channel": "whatsapp", "reason": spec["reason"]})
        diag_s = f"халық хабары · {spec['reason']} → high"
        vt = spec["vtype"]
    else:
        raise ValueError(kind)

    # 2) decide --------------------------------------------------------------
    t_diag = t0 + timedelta(seconds=random.randint(30, 90))
    T(t_diag, inc, "AGENT-DIAG", "decide", target["id"], None,
      target["lat"], target["lng"], "warn" if sev != "crit" else "crit",
      diag_s, {"class": kind, "priority": sev if sev == "crit" else "high"})

    # 3) dispatch ------------------------------------------------------------
    t_disp = t_diag + timedelta(seconds=random.randint(10, 40))
    if kind == "fire":
        vp = pick_nearest("police_102", target)
        dispatch_evt(inc, vp, target, t_disp)
        n_evt += 1
        ve = pick_nearest("electrician", target, exclude=(vp["id"],))
        dispatch_evt(inc, ve, target, t_disp + timedelta(seconds=15))
        n_evt += 1
        fleet = [vp, ve]
    else:
        veh = pick_nearest(vt, target)
        dispatch_evt(inc, veh, target, t_disp)
        n_evt += 1
        fleet = [veh]

    # 4) move telemetry -------------------------------------------------------
    n_move = 8 if spec.get("rich") else (
        random.randint(6, 8) if spec.get("major") else (3 if kind == "fire" else 2))
    t_arr = None
    for veh in fleet:
        t_arr = move_chain(inc, veh, target, t_disp, n_move)
        n_evt += n_move

    # 5) verify ---------------------------------------------------------------
    t_ver = t_arr + timedelta(seconds=random.randint(60, 180))
    verify_map = {
        "dump": ("соңы: таза ✓ · {} т", True),
        "overflow": ("деңгей қалыпқа келді · 64%", False),
        "leak": ("құбыр бекітілді · қысым нормада", False),
        "jam": ("ағын қалпына келді · 42 мин", False),
        "crowd": ("толпа таратылды · тәртіп бар", False),
        "order102": ("зона тексерілді · тәртіп бар", False),
        "med103": ("көмек көрсетілді · ауруханаға", False),
        "fire": ("зона бекітілді · өрт сөндірілді", False),
        "citizen": ("мәселе шешілді · қайта тексеру", False),
    }
    vsum, has_t = verify_map[kind]
    tonnage = None
    if has_t:
        tonnage = round(random.choice([0.6, 0.8, 1.1, 1.4]) if sev != "crit"
                        else random.choice([2.1, 2.4, 2.8]), 1)
        vsum = vsum.format(km1(tonnage))
    T(t_ver, inc, "AGENT-CTRL", "verify", target["id"], None,
      target["lat"], target["lng"], "info", vsum,
      ({"clean": True, "tonnage_t": tonnage} if has_t
       else {"resolved": True}))

    # 6) report ----------------------------------------------------------------
    t_rep = t_ver + timedelta(seconds=60)
    if kind == "dump":
        saved = spec.get("saved") or int(tonnage * 15000)
    else:
        saved = spec.get("saved") or {
            "overflow": 18000, "leak": 22000, "jam": 9000, "crowd": 6000,
            "fire": 25000}.get(kind)
    extra = " · 140 үй қамтылмады" if (kind == "fire" and spec.get("rich")) else ""
    report_evt(inc, target, t_rep, t0, tonnage=tonnage, saved=saved, extra=extra)
    n_evt += 1

    # 7) audit — только major_incidents ----------------------------------------
    if spec.get("major"):
        t_aud = t_rep + timedelta(seconds=random.randint(40, 70))
        reason = {
            "dump": "large_pile, near_market, repeat_4",
            "overflow": "rain_3h, canal_full",
            "leak": "pressure_drop_22pct",
            "jam": "peak_hour, queue_1km4",
            "crowd": "event_day, 40_people",
            "fire": "smoke_detection, substation_142, near_houses",
        }[kind]
        audit_evt(inc, target, t_aud, n_evt + 1, reason)
        n_evt += 1
    return inc

# ------------------------------------------------------------------- specs

specs = []
for m in MAJORS:
    s = {
        "ts": datetime.fromisoformat(m["ts"]),
        "kind": m["kind"],
        "severity": m["severity"],
        "target": objects[m["object_id"]],
        "major": True,
    }
    if m["kind"] == "fire":
        s.update({"smoke_cam": True, "rich": True, "saved": 180000})
    specs.append(s)

FIRE_DAYS = {("2026", 10, 29), ("2026", 10, 31), ("2026", 11, 6), ("2026", 11, 8)}
ORDER_REASONS = ["бесіктеу", "дауысты дауыс", "кедергі жолда", "бұрыс тұру", "түнгі дауыс"]
CIT_REASONS = [
    ("қоқыс базар жанында", "қоқыс", "garbage_truck", ("market", "park")),
    ("су толып тұр", "су", "pump", ("canal", "drainage")),
    ("фонарь сөнбейді", "жарық", "electrician", ("substation",)),
    ("асфальт сынық", "жол", "road_crew", ("road_section",)),
]
FIRE_OBJ = objects["OBJ-0116"]

days = [(2026, 10, d) for d in range(27, 32)] + [(2026, 11, d) for d in range(1, 13)]
for (y, mo, d) in days:
    day = datetime(y, mo, d, tzinfo=TZ)
    last_day = (y, mo, d) == (2026, 11, 12)
    h1, h2 = (7, 10) if last_day else (7, 23)
    day_specs = []
    for _ in range(7):  # 102 routine (order)
        target = random.choice(obj_by_type["road_section"] + obj_by_type["park"]
                               + obj_by_type["square"] + obj_by_type["market"])
        day_specs.append({
            "ts": rnd_t(day, h1, h2), "kind": "order102", "severity": "warn",
            "target": target, "reason": random.choice(ORDER_REASONS),
        })
    if (y, mo, d) in FIRE_DAYS:
        pool = [o for o in obj_by_type["substation"] if o["id"] != FIRE_OBJ["id"]]
        day_specs.append({
            "ts": rnd_t(day, 8, 21), "kind": "fire", "severity": "crit",
            "target": random.choice(pool),
        })
    for _ in range(7):  # 103 routine
        target = random.choice(obj_by_type["school"] + obj_by_type["park"]
                               + obj_by_type["square"] + obj_by_type["market"])
        day_specs.append({
            "ts": rnd_t(day, h1, h2), "kind": "med103",
            "severity": "crit" if random.random() < 0.3 else "warn",
            "target": target,
            "reason": random.choice(["жаңару", "жарақат", "әлсіздік", "күйік"]),
        })
    for _ in range(random.choice([1, 2])):  # citizen
        text, reason, vt, otypes = random.choice(CIT_REASONS)
        target = random.choice([o for t in otypes for o in obj_by_type[t]])
        day_specs.append({
            "ts": rnd_t(day, 8, h2), "kind": "citizen", "severity": "warn",
            "target": target, "text": f"азамат хабар: {text}",
            "reason": reason, "vtype": vt,
        })
    specs.extend(day_specs)

specs.sort(key=lambda s: s["ts"])
for s in specs:
    build_chain(s)

# ------------------------------------------------------------- background: sensors

SKIP_SENSOR = {
    ("WATER-01", "2026-11-03", 16),
    ("WATER-08", "2026-11-06", 20),
    ("WATER-09", "2026-11-10", 0),
}  # 10-27 09:00 не совпадает с чётными часами — фоновый датчик в 08:00 покажет подъём

def water_level(dstr, wat, hour):
    lvl = random.uniform(35, 58)
    oid = WATER_MAP[wat]
    mw = MAJOR_WATER.get(oid)
    if mw and dstr == mw[1].strftime("%Y-%m-%d"):
        T = mw[1].hour
        h = hour
        t0h = T - 4
        if t0h <= h < T:
            lvl = 40 + (h - t0h) * 13
        elif T <= h < T + 3:
            lvl = 90 - (h - T) * 11
        elif dstr in RAIN_DAYS:
            lvl += random.uniform(6, 18)
    elif dstr in RAIN_DAYS and 9 <= hour <= 16:
        lvl += random.uniform(8, 24)
    return int(min(97, max(20, lvl)))

for (y, mo, d) in days:
    dstr = f"{y:04d}-{mo:02d}-{d:02d}"
    for wat, oid in WATER_MAP.items():
        o = objects[oid]
        for h in range(0, 24, 2):
            if (y, mo, d) == (2026, 11, 12) and h > 12:
                continue
            if (wat, dstr, h) in SKIP_SENSOR:
                continue
            ts = datetime(y, mo, d, h, 0, 0, tzinfo=TZ) + timedelta(minutes=random.randint(0, 25))
            lvl = water_level(dstr, wat, h)
            sev = "warn" if lvl >= 80 else "info"
            add(ts, None, wat, "sensor", oid, None, o["lat"], o["lng"], sev,
                f"деңгей {lvl}% · {'артық' if sev == 'warn' else 'норма'}",
                {"level_pct": lvl})

# ---------------------------------------------------------------- background: patrol

def route_pos(route, s):
    segs = [hav_km(route[i], route[i + 1]) for i in range(len(route) - 1)]
    total = sum(segs)
    s = min(s, total)
    for i, L in enumerate(segs):
        if s <= L or i == len(segs) - 1:
            f = 0.0 if L == 0 else min(1.0, s / L)
            a, b = route[i], route[i + 1]
            return {"lat": a["lat"] + (b["lat"] - a["lat"]) * f,
                    "lng": a["lng"] + (b["lng"] - a["lng"]) * f}
        s -= L

for (y, mo, d) in days:
    day = datetime(y, mo, d, tzinfo=TZ)
    h1, h2 = (6, 11) if (y, mo, d) == (2026, 11, 12) else (6, 19)
    for v in veh_list:
        n_pat = random.choices([2, 3], weights=[7, 3])[0]
        dname = districts[v["district_id"]]
        start = rnd_t(day, h1, h2, jsec=False)
        t = start
        for p in range(n_pat):
            pool = [o for o in obj_list if o["district_id"] == v["district_id"]] or obj_list
            w1, w2 = random.sample(pool, 2)
            route = [{"lat": v["home_lat"], "lng": v["home_lng"]}, w1, w2]
            L = hav_km(route[0], route[1]) + hav_km(route[1], route[2])
            for frac in (0.3, 0.65, 1.0):
                t += timedelta(minutes=random.uniform(2.0, 6.0))
                if t > WIN_END:
                    break
                pos = route_pos(route, L * frac)
                add(t, None, v["callsign"], "move", None, v["id"],
                    pos["lat"], pos["lng"], "info", f"патруль: {dname}",
                    {"route": [w1["id"], w2["id"]]})
            t += timedelta(minutes=random.uniform(40, 150))

# ------------------------------------------------------------- background: detect

CAM_THEMES = {
    "traffic": ["traffic: қалыпты · ағын баяу", "traffic: аялдама бос · қалыпты",
                "көлік: 14 · қалыпты ағын", "traffic: жолақ ашық · қалыпты"],
    "safety": ["адам: 3 · базар алдында", "адам: 5 · скверде · бейтарап",
               "адам: 2 · алаң · қалыпты", "адам: 7 · дүкен алдында"],
    "ecology": ["экология: таза · қоқыс жоқ", "экология: жасыл зона · қалыпты",
                "экология: су беті таза"],
}
for (y, mo, d) in days:
    day = datetime(y, mo, d, tzinfo=TZ)
    h2 = 12 if (y, mo, d) == (2026, 11, 12) else 23
    n_det = 18 if (y, mo, d) == (2026, 11, 12) else random.randint(17, 20)
    for _ in range(n_det):
        cam = random.choice(cameras)
        t = rnd_t(day, 7, h2)
        add(t, None, cam["id"], "detect", None, None, cam["lat"], cam["lng"], "info",
            random.choice(CAM_THEMES[cam["type"]]),
            {"label": cam["type"], "conf": round(random.uniform(0.75, 0.96), 2)})

# ----------------------------------------------------- background: weather alerts

WEATHER_ALERTS = [
    # (ts, object, summary) — перед каждым major overflow: эскалация прогноза
    (datetime(2026, 10, 27, 7, 30, tzinfo=TZ), "OBJ-0021",
     "жаңбыр 06:00 басталды · 12 мм · арна толу қаупі"),
    (datetime(2026, 10, 27, 8, 15, tzinfo=TZ), "OBJ-0021",
     "жаңбыр жалғасуда · арна +14 см · 7-мкр"),
    (datetime(2026, 10, 27, 8, 45, tzinfo=TZ), "OBJ-0021",
     "алға алу: арна толу · 7-мкр · ПОМПА дайын"),
    (datetime(2026, 11, 3, 14, 30, tzinfo=TZ), "OBJ-0001",
     "жаңбыр 13:00 · 8 мм · арна толу қаупі · 7-мкр"),
    (datetime(2026, 11, 3, 15, 15, tzinfo=TZ), "OBJ-0001",
     "деңгей +9 см · 7-мкр · бақылауды жиіліктеу"),
    (datetime(2026, 11, 3, 15, 45, tzinfo=TZ), "OBJ-0001",
     "алға алу: арна толу · ПОМПА дайын"),
    (datetime(2026, 11, 6, 18, 30, tzinfo=TZ), "OBJ-0307",
     "қысым төмендеуде · құбыр · 4-мкр · бақылау"),
    (datetime(2026, 11, 9, 22, 30, tzinfo=TZ), "OBJ-0031",
     "жаңбыр 21:00 · 22 мм · арна толу қаупі"),
    (datetime(2026, 11, 9, 23, 15, tzinfo=TZ), "OBJ-0031",
     "деңгей +11 см · алға алу: ПОМПА дайын"),
]
for ts, oid, s in WEATHER_ALERTS:
    o = objects[oid]
    add(ts, None, "AGENT-PRED", "weather_alert", oid, None, o["lat"], o["lng"],
        "warn", s, {"window_h": 3, "risk": "canal_full"})

# ---------------------------------------------------------------- finalize

events.sort(key=lambda e: (e[0], e[1]))
kept = []
prev = None
for i, (dt, _seq_id, ev) in enumerate(events):
    if dt > WIN_END:
        continue  # не закрываем окно — город «живёт дальше», но журнал обрывается ровно в 12:00
    if prev is not None and dt <= prev:
        dt = prev + timedelta(seconds=1)
        if dt > WIN_END:
            break
    prev = dt
    ev["ts"] = dt.astimezone(TZ).isoformat(timespec="seconds")
    ev["id"] = f"EVT-2{i + 1:06d}"
    kept.append((dt, _seq_id, ev))
events = kept

with open(OUT, "w", encoding="utf-8") as f:
    for _dt, _seq_id, ev in events:
        f.write(json.dumps(ev, ensure_ascii=False) + "\n")
from collections import Counter
cnt = Counter(ev["type"] for _d, _s, ev in events)
print(f"written: {OUT}  lines={len(events)}  incidents={_inc[0]}")
print("by type:", dict(cnt.most_common()))
print("by severity:", dict(Counter(ev["severity"] for _d, _s, ev in events).most_common()))
