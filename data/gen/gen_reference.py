#!/usr/bin/env python3
"""
KyzylordaOS — генератор справочных (референсных) данных для хакатон-прототипа.

Один запуск генерирует все файлы в каталоге data/:
  districts.csv, streets.csv, objects.csv, cameras.csv, vehicles.csv,
  services.csv, weather.csv, calendar.json

Детерминированность: random.Random(42), фиксированные словари и порядок
вызовов генератора. Только стандартная библиотека Python 3.
"""

import csv
import json
import math
import os
import random
from datetime import datetime, timedelta, timezone

# ---------------------------------------------------------------------------
# Константы
# ---------------------------------------------------------------------------
DATA_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RNG = random.Random(42)

TZ = timezone(timedelta(hours=5))  # Asia/Almaty, UTC+5
PERIOD_START = datetime(2026, 10, 13, 0, 0, 0, tzinfo=TZ)
PERIOD_END = datetime(2026, 11, 12, 12, 0, 0, tzinfo=TZ)

LAT_MIN, LAT_MAX = 44.775, 44.835
LNG_MIN, LNG_MAX = 65.650, 65.720


def r6(v):
    return round(v, 6)


def clamp_lat(v):
    return r6(min(max(v, LAT_MIN + 0.001), LAT_MAX - 0.001))


def clamp_lng(v):
    return r6(min(max(v, LNG_MIN + 0.001), LNG_MAX - 0.001))


def fmt_ts(dt):
    return dt.isoformat(timespec="seconds")


def write_csv(name, header, rows):
    path = os.path.join(DATA_DIR, name)
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)
    return path, len(rows)


# ---------------------------------------------------------------------------
# 1) Районы (8) — центроиды внутри бокса, распределены по городу
# ---------------------------------------------------------------------------
DISTRICTS = [
    ("D01", "Bäiterек", 44.8155, 65.6605),
    ("D02", "Қазыбек би", 44.8218, 65.6800),
    ("D03", "Жәнібек", 44.8038, 65.6845),
    ("D04", "Ақмешіт", 44.7872, 65.6635),
    ("D05", "Тәуелсіздік", 44.8225, 65.7035),
    ("D06", "Жаркент", 44.7962, 65.7065),
    ("D07", "Бейбітшілік", 44.8118, 65.6955),
    ("D08", "Жетісу", 44.7808, 65.6905),
]
DISTRICT_IDS = [d[0] for d in DISTRICTS]
DISTRICT_CENTROIDS = {d[0]: (d[2], d[3]) for d in DISTRICTS}


def district_point(did, sig_lat=0.0065, sig_lng=0.0085):
    lat0, lng0 = DISTRICT_CENTROIDS[did]
    return clamp_lat(lat0 + RNG.gauss(0, sig_lat)), clamp_lng(lng0 + RNG.gauss(0, sig_lng))


# ---------------------------------------------------------------------------
# 2) Улицы (120): 24 main, 56 secondary, 40 alley
# ---------------------------------------------------------------------------
# (name, district) для магистральных улиц, 24 шт.
MAIN_STREETS = [
    ("Абай", "D01"), ("Досмұхамед Яхаубаев", "D01"), ("Сырдария", "D01"),
    ("Тәуелсіздік", "D02"), ("Жібек жолы", "D02"), ("Қонаев", "D02"),
    ("Алау", "D03"), ("Мәңгілік Ел", "D03"), ("Пушкин", "D03"), ("Гоголь", "D03"),
    ("8 Қыркүйек", "D04"), ("Фрунзе", "D04"),
    ("Бейбітшілік", "D05"), ("Мира", "D05"), ("Қазақстан", "D05"),
    ("Жаркент", "D06"), ("Достық", "D06"),
    ("Шығыс", "D07"), ("Айтмұбетов", "D07"), ("Шағымбетов", "D07"), ("Төрекүлі", "D07"),
    ("Қазыбек би даңғылы", "D08"), ("Тәуел Қожа", "D08"), ("Лермонтов", "D08"),
]
SECONDARY_REAL = [
    "Қазіргі", "Тәңір", "Шарықтас", "Бағдат", "Шоқан", "Қабанбай",
    "Құттымұхамбетов", "Ақкүлек", "Қарағай", "Балқаш", "Каскелен", "Ақсу",
    "Түрген", "Үстірт", "Жайық", "Қайрат", "Асан", "Түркістан",
    "Шымкент", "Тараз", "Өскемен", "Семей", "Қоқыстау", "Ақмола",
]
PROYEZD_1_32 = ["%d-ші проезд" % n for n in range(1, 33)]   # secondary
PROYEZD_33_44 = ["%d-ші проезд" % n for n in range(33, 45)]  # alley
KOSH = [
    "Тұрпан көше", "Бұлақ көше", "Гүлдар көше", "Қарақұм көше",
    "Ақжігіт көше", "Жұмақай көше", "Дала көше", "Бота көше",
    "Сарыарқа көше", "Көктөбе көше", "Тұлпар көше", "Бақ көше",
    "Шаран көше", "Алмабарақ көше", "Қарақас көше", "Дөңге көше",
    "Тасқай көше", "Мұңқай көше", "Коян көше", "Сазақ көше",
    "Үлкен Алатау көше", "Кіші Алатау көше", "Арнавай көше", "Шілдема көше",
    "Ақжайық көше", "Бұзулық көше", "Қызыларман көше", "Теміртау көше",
]
assert len(KOSH) == 28
# 24 real + 32 proezd = 56 secondary; 12 proezd + 28 kosh = 40 alley


def build_streets():
    streets = []  # dict: id, name, district_id, lat, lng, length_m, type
    items = []  # (name, district, type)
    for name, did in MAIN_STREETS:
        items.append((name, did, "main"))
    for name in SECONDARY_REAL:
        items.append((name, None, "secondary"))
    for name in PROYEZD_1_32:
        items.append((name, None, "secondary"))
    for name in PROYEZD_33_44:
        items.append((name, None, "alley"))
    for name in KOSH:
        items.append((name, None, "alley"))
    assert len(items) == 120, len(items)

    # доп. улицы распределяем по 12 на район в фиксированном циклическом порядке
    for i, (name, did, stype) in enumerate(items):
        if did is None:
            did = DISTRICT_IDS[i % 8]
        lat, lng = district_point(did)
        if stype == "main":
            length = int(RNG.uniform(1500, 4000))
        elif stype == "secondary":
            length = int(RNG.uniform(600, 2500))
        else:
            length = int(RNG.uniform(200, 900))
        streets.append({
            "id": "S%03d" % (i + 1),
            "name": name,
            "district_id": did,
            "lat": lat,
            "lng": lng,
            "length_m": length,
            "type": stype,
        })
    return streets


STREETS = build_streets()
STREET_BY_ID = {s["id"]: s for s in STREETS}
STREETS_BY_DISTRICT = {}
for _s in STREETS:
    STREETS_BY_DISTRICT.setdefault(_s["district_id"], []).append(_s)
MAIN_STREET_IDS = [s["id"] for s in STREETS if s["type"] == "main"]
SECONDARY_STREET_IDS = [s["id"] for s in STREETS if s["type"] == "secondary"]
ALLEY_STREET_IDS = [s["id"] for s in STREETS if s["type"] == "alley"]


def street_point(sid, sig_lat=0.0018, sig_lng=0.0022):
    s = STREET_BY_ID[sid]
    return clamp_lat(s["lat"] + RNG.gauss(0, sig_lat)), clamp_lng(s["lng"] + RNG.gauss(0, sig_lng))


def pick_street(district_id=None, stypes=None):
    if district_id:
        pool = [s for s in STREETS_BY_DISTRICT.get(district_id, [])
                if stypes is None or s["type"] in stypes]
    else:
        pool = [s for s in STREETS if stypes is None or s["type"] in stypes]
    return RNG.choice(pool)["id"]


# ---------------------------------------------------------------------------
# 3) Объекты городского хозяйства (500)
# ---------------------------------------------------------------------------
OBJ_TYPE_COUNTS = [
    ("canal", 40), ("park", 40), ("square", 25), ("substation", 90),
    ("school", 60), ("market", 30), ("fountain", 20), ("drainage", 45),
    ("road_section", 80), ("riverbank", 55), ("green_zone", 15),
]
assert sum(c for _, c in OBJ_TYPE_COUNTS) == 500

MKR_NAMES = ["1-мкр", "3-мкр", "7-мкр", "9-мкр", "11-мкр", "12-мкр",
             "14-мкр", "15-мкр", "17-мкр", "19-мкр", "21-мкр", "24-мкр"]


def zone_for(otype, did, lat, lng):
    if otype == "riverbank" or lng < 65.6585:
        return "riverside"
    if did in ("D06", "D08"):
        return "industrial"
    if did == "D03":
        return "core"
    if did == "D07" and otype in ("square", "fountain", "market", "park", "substation"):
        return "core"
    return "residential"


def build_objects():
    objs = []

    def add(name, otype, did, sid, lat, lng):
        objs.append({
            "id": "OBJ-%04d" % (len(objs) + 1),
            "name": name,
            "type": otype,
            "district_id": did,
            "street_id": sid,
            "lat": lat,
            "lng": lng,
            "zone": zone_for(otype, did, lat, lng),
        })
        return objs[-1]

    # --- canals (40) ---
    west_dids = ["D01", "D04", "D02", "D01", "D04", "D02"]
    for i in range(40):
        did = west_dids[i % len(west_dids)]
        if i == 0:
            name = "Арық · 7-мкр"
        elif i < 20:
            name = "Арық №%d · 7-мкр" % (i)
        else:
            mkr = MKR_NAMES[(i - 20) % len(MKR_NAMES)]
            name = "Арық №%d · %s" % (i + 1, mkr)
        sid = pick_street(did, ("alley", "secondary"))
        lat, lng = street_point(sid, 0.0025, 0.003)
        add(name, "canal", did, sid, lat, lng)

    # --- parks (40) ---
    park_named = ["Қарағай парк", "Балқаш парк", "Жібек жолы парк",
                  "Тәңір парк", "Шығыс саябағы"]
    for i in range(40):
        did = RNG.choice(DISTRICT_IDS)
        sid = pick_street(did, ("main", "secondary"))
        lat, lng = street_point(sid, 0.002, 0.0025)
        name = park_named[i] if i < len(park_named) else "Саябақ · %s" % STREET_BY_ID[sid]["name"]
        add(name, "park", did, sid, lat, lng)

    # --- squares (25) ---
    square_named = ["Шығыс алаңы", "Қазақстан алаңы", "Бейбітшілік алаңы"]
    core_dids = ["D03", "D07", "D05", "D02"]
    for i in range(25):
        did = core_dids[i % len(core_dids)]
        sid = pick_street(did, ("main",))
        lat, lng = street_point(sid, 0.0015, 0.002)
        name = square_named[i] if i < len(square_named) else "Алаң · %s" % STREET_BY_ID[sid]["name"]
        add(name, "square", did, sid, lat, lng)

    # --- substations (90) ---
    for i in range(90):
        did = RNG.choice(DISTRICT_IDS)
        sid = pick_street(did)
        lat, lng = street_point(sid, 0.002, 0.0025)
        add("ТП-%d" % (i + 1), "substation", did, sid, lat, lng)

    # --- schools (60) ---
    for i in range(60):
        did = RNG.choice(DISTRICT_IDS)
        sid = pick_street(did, ("main", "secondary"))
        lat, lng = street_point(sid, 0.002, 0.0025)
        add("Мектеп №%d · %s" % (i + 1, STREET_BY_ID[sid]["name"]), "school", did, sid, lat, lng)

    # --- markets (30) ---
    market_names = ["Базар №2", "Қарағай базары", "Достық базары", "Ақөмір базары"]
    market_names += ["Базар №%d" % n for n in [1] + list(range(3, 28))]
    assert len(market_names) == 30
    for i, name in enumerate(market_names):
        did = RNG.choice(DISTRICT_IDS)
        sid = pick_street(did, ("main", "secondary"))
        lat, lng = street_point(sid, 0.0015, 0.002)
        add(name, "market", did, sid, lat, lng)

    # --- fountains (20) ---
    for i in range(20):
        did = RNG.choice(["D03", "D07", "D05", "D02"])
        sid = pick_street(did, ("main",))
        lat, lng = street_point(sid, 0.0012, 0.0015)
        add("Фонтан · %s" % STREET_BY_ID[sid]["name"], "fountain", did, sid, lat, lng)

    # --- drainage (45) ---
    for i in range(45):
        did = RNG.choice(DISTRICT_IDS)
        sid = pick_street(did)
        lat, lng = street_point(sid, 0.002, 0.0025)
        add("Ливнёвка №%d" % (i + 1), "drainage", did, sid, lat, lng)

    # --- road_section (80) ---
    for i in range(80):
        did = RNG.choice(DISTRICT_IDS)
        sid = pick_street(did, ("main", "secondary"))
        s = STREET_BY_ID[sid]
        lat, lng = street_point(sid, 0.003, 0.004)
        add("Дорожный участок · %s" % s["name"], "road_section", did, sid, lat, lng)

    # --- riverbank (55) — полоса вдоль Сырдарьи на западе, street_id null ---
    for i in range(55):
        lat = clamp_lat(RNG.uniform(44.780, 44.830))
        lng = clamp_lng(RNG.uniform(65.6505, 65.6575))
        did = "D01" if lat > 44.805 else "D04"
        add("Сырдария берегі · %d-км" % (i + 1), "riverbank", did, None, lat, lng)

    # --- green_zone (15) ---
    for i in range(15):
        did = RNG.choice(DISTRICT_IDS)
        sid = pick_street(did, ("secondary", "alley"))
        lat, lng = street_point(sid, 0.002, 0.0025)
        add("Жасыл аймақ · %s" % STREET_BY_ID[sid]["name"], "green_zone", did, sid, lat, lng)

    return objs


OBJECTS = build_objects()
OBJECT_BY_ID = {o["id"]: o for o in OBJECTS}


# ---------------------------------------------------------------------------
# 4) Камеры видеонаблюдения (80)
# ---------------------------------------------------------------------------
def build_cameras():
    cams = []
    offline = set(RNG.sample(range(80), 8))

    def add(name, ctype, lat, lng):
        idx = len(cams)
        cams.append({
            "id": "CAM-%02d" % (idx + 1),
            "name": name,
            "type": ctype,
            "street_id": None,  # заполним ниже
            "lat": lat,
            "lng": lng,
            "status": "offline" if idx in offline else "active",
        })

    # traffic — на магистральных (24) + 4 второстепенные, всего 28
    traffic_ids = MAIN_STREET_IDS + RNG.sample(SECONDARY_STREET_IDS, 4)
    for sid in traffic_ids:
        s = STREET_BY_ID[sid]
        partners = [x for x in STREETS_BY_DISTRICT[s["district_id"]] if x["id"] != sid]
        p = RNG.choice(partners)
        lat = clamp_lat((s["lat"] + p["lat"]) / 2 + RNG.gauss(0, 0.0006))
        lng = clamp_lng((s["lng"] + p["lng"]) / 2 + RNG.gauss(0, 0.0008))
        add("Камера · пересечение %s/%s" % (s["name"], p["name"]), "traffic", lat, lng)
        cams[-1]["street_id"] = sid

    # safety — на второстепенных (40)
    for sid in RNG.sample(SECONDARY_STREET_IDS, 40):
        s = STREET_BY_ID[sid]
        lat, lng = street_point(sid, 0.0008, 0.001)
        add("Камера · ул. %s" % s["name"], "safety", lat, lng)
        cams[-1]["street_id"] = sid

    # ecology — у арыков / парков / базаров (12)
    eco_obj_ids = [o["id"] for o in OBJECTS if o["type"] in ("canal", "park", "market")
                   and o["street_id"]]
    for oid in RNG.sample(eco_obj_ids, 12):
        o = OBJECT_BY_ID[oid]
        lat, lng = street_point(o["street_id"], 0.0008, 0.001)
        add("Эко-камера · %s" % o["name"], "ecology", lat, lng)
        cams[-1]["street_id"] = o["street_id"]

    return cams


CAMERAS = build_cameras()


# ---------------------------------------------------------------------------
# 5) Техника и экипажи (24)
# ---------------------------------------------------------------------------
VEHICLE_SPECS = [
    # (type, callsign, district)
    ("sweeper", "СВИП-01", "D01"), ("sweeper", "СВИП-02", "D03"),
    ("sweeper", "СВИП-03", "D05"), ("sweeper", "СВИП-04", "D07"),
    ("garbage_truck", "МАЗ-5550", "D02"), ("garbage_truck", "МАЗ-5631", "D04"),
    ("garbage_truck", "МАЗ-6303", "D06"), ("garbage_truck", "МАЗ-6312", "D08"),
    ("police_102", "102-014", "D03"), ("police_102", "102-021", "D01"),
    ("police_102", "102-007", "D05"), ("police_102", "102-033", "D07"),
    ("police_102", "102-018", "D02"),
    ("ambulance_103", "103-001", "D03"), ("ambulance_103", "103-007", "D01"),
    ("ambulance_103", "103-012", "D06"), ("ambulance_103", "103-019", "D04"),
    ("electrician", "ЭЛ-01", "D02"), ("electrician", "ЭЛ-02", "D05"),
    ("electrician", "ЭЛ-03", "D08"),
    ("pump", "ПОМПА-1", "D01"), ("pump", "ПОМПА-2", "D04"),
    ("road_crew", "ОБХ-1", "D03"), ("road_crew", "ОБХ-2", "D06"),
]
assert len(VEHICLE_SPECS) == 24
ENROUTE_IDS = set(RNG.sample(range(24), 4))


def build_vehicles():
    rows = []
    for i, (vtype, callsign, did) in enumerate(VEHICLE_SPECS):
        lat, lng = district_point(did, 0.003, 0.004)
        rows.append([
            "VH-%02d" % (i + 1), callsign, vtype, did,
            lat, lng, int(RNG.uniform(30, 70)),
            "enroute" if i in ENROUTE_IDS else "idle",
        ])
    return rows


VEHICLES = build_vehicles()


# ---------------------------------------------------------------------------
# 6) Службы (8)
# ---------------------------------------------------------------------------
SERVICES = [
    ["SVC-102", "102 — полиция / ЧС", "102", 15, "#ff3b5c"],
    ["SVC-103", "103 — скорая помощь", "103", 10, "#ffb020"],
    ["SVC-112", "112 — единая диспетчерская", "112", 5, "#4df3ff"],
    ["SVC-WATER", "Водоканал", "WATER", 40, "#4df3ff"],
    ["SVC-GREEN", "Жасыл қор / озеленение", "GREEN", 120, "#00f5a0"],
    ["SVC-ENERGY", "Энергетика", "ENRG", 30, "#ffb020"],
    ["SVC-ROADS", "Дорожное хозяйство", "ROAD", 90, "#8a93a6"],
    ["SVC-CAM", "Мониторинг камер", "CAM", 20, "#4df3ff"],
]


# ---------------------------------------------------------------------------
# 7) Погода почасово, 2026-10-13 00:00 → 2026-11-12 12:00 (UTC+5)
# ---------------------------------------------------------------------------
# date -> (start_hour, rain_hours, total_mm)
RAIN_DAYS = {
    "2026-10-18": (9, 5, 12.4),
    "2026-10-21": (16, 3, 6.2),
    "2026-10-27": (6, 8, 27.8),
    "2026-11-03": (13, 6, 18.3),
    "2026-11-06": (20, 3, 7.5),
    "2026-11-09": (21, 3, 34.6),
}


def build_weather():
    hours = int((PERIOD_END - PERIOD_START).total_seconds() // 3600) + 1
    # базовая температура по дням (медленный спад октября → ноября)
    n_days = hours // 24 + 1
    day_base = []
    for d in range(n_days):
        base = 11.2 - 0.17 * d + RNG.gauss(0, 0.7)
        amp = 4.3 - 0.04 * d
        day_base.append((base, amp))

    # осадки: веса по часам каждого дождливого дня
    rain_mm = {}  # (day_index, hour) -> mm
    for date_str, (start_h, dur, total) in RAIN_DAYS.items():
        d0 = datetime.fromisoformat(date_str).replace(tzinfo=TZ)
        day_index = (d0 - PERIOD_START).days
        weights = [RNG.random() + 0.35 for _ in range(dur)]
        sw = sum(weights)
        for j in range(dur):
            rain_mm[(day_index, (start_h + j) % 24)] = round(total * weights[j] / sw, 1)

    rows = []
    for h in range(hours):
        dt = PERIOD_START + timedelta(hours=h)
        day_index = (dt - PERIOD_START).days
        hour = dt.hour
        base, amp = day_base[day_index]
        temp = base + amp * math.cos(2 * math.pi * (hour - 14.5) / 24) + RNG.gauss(0, 0.5)
        temp = round(max(temp, -2.0), 1)
        mm = rain_mm.get((day_index, hour), 0.0)
        if mm > 0:
            mm = max(mm, 0.1)
            condition = "rain"
        else:
            if dt.strftime("%Y-%m-%d") in RAIN_DAYS:
                condition = "cloudy" if RNG.random() < 0.7 else "clear"
            else:
                condition = "clear" if RNG.random() < 0.62 else "cloudy"
        wind = round(RNG.uniform(2, 9), 1)
        rows.append([fmt_ts(dt), temp, mm, wind, condition])
    return rows


WEATHER = build_weather()


# ---------------------------------------------------------------------------
# 8) Сценарный календарь (использует реальные ID из objects)
# ---------------------------------------------------------------------------
def find_obj(pred):
    for o in OBJECTS:
        if pred(o):
            return o
    raise RuntimeError("object not found")


MARKET_BAZAR2 = find_obj(lambda o: o["type"] == "market" and o["name"] == "Базар №2")
MARKET_QARAGHAI = find_obj(lambda o: o["type"] == "market" and o["name"] == "Қарағай базары")
CANAL_7 = find_obj(lambda o: o["type"] == "canal" and o["name"] == "Арық · 7-мкр")
CANALS = [o for o in OBJECTS if o["type"] == "canal"]
CANAL_ALT1, CANAL_ALT2 = CANALS[20], CANALS[30]
SUBSTATIONS = [o for o in OBJECTS if o["type"] == "substation"]
SUBSTATION_FIRE = SUBSTATIONS[10]
DRAINAGES = [o for o in OBJECTS if o["type"] == "drainage"]
DRAINAGE_LEAK1, DRAINAGE_LEAK2 = DRAINAGES[0], DRAINAGES[1]
ROADS = [o for o in OBJECTS if o["type"] == "road_section"]
ROAD_JAM1, ROAD_JAM2 = ROADS[0], ROADS[5]


def rain_overflow_ts(date_str):
    d0 = datetime.fromisoformat(date_str).replace(tzinfo=TZ)
    start_h = RAIN_DAYS[date_str][0]
    return fmt_ts(d0 + timedelta(hours=start_h + 3))


BAZAR2_DUMP_DATES = ["2026-10-14", "2026-10-19", "2026-10-26", "2026-11-02"]
BAZAR2_DUMP_TIMES = {
    "2026-10-14": "10:15", "2026-10-19": "16:40",
    "2026-10-26": "09:05", "2026-11-02": "11:50",
}
BAZAR2_DUMP_SEV = {
    "2026-10-14": "warn", "2026-10-19": "crit",
    "2026-10-26": "warn", "2026-11-02": "crit",
}


def build_calendar():
    incidents = []

    # 4 свалки на Базаре №2
    for d in BAZAR2_DUMP_DATES:
        incidents.append({
            "ts": "%sT%s:00+05:00" % (d, BAZAR2_DUMP_TIMES[d]),
            "object_id": MARKET_BAZAR2["id"],
            "kind": "dump",
            "severity": BAZAR2_DUMP_SEV[d],
            "vehicle_type": "garbage_truck",
        })

    # 4 перелива арыка (rain day + 3h после начала дождя)
    overflow_plan = [
        ("2026-10-18", CANAL_7, "warn"),
        ("2026-10-27", CANAL_ALT1, "crit"),
        ("2026-11-03", CANAL_7, "warn"),
        ("2026-11-09", CANAL_ALT2, "warn"),
    ]
    for d, canal, sev in overflow_plan:
        incidents.append({
            "ts": rain_overflow_ts(d),
            "object_id": canal["id"],
            "kind": "overflow",
            "severity": sev,
            "vehicle_type": "pump",
        })

    # пожар на подстанции
    incidents.append({
        "ts": "2026-11-05T11:32:00+05:00",
        "object_id": SUBSTATION_FIRE["id"],
        "kind": "fire",
        "severity": "crit",
        "vehicle_type": "electrician",
    })

    # 2 протечки ливнёвки
    for ts, dr in (("2026-10-24T14:20:00+05:00", DRAINAGE_LEAK1),
                   ("2026-11-06T20:10:00+05:00", DRAINAGE_LEAK2)):
        incidents.append({
            "ts": ts, "object_id": dr["id"], "kind": "leak",
            "severity": "warn", "vehicle_type": "pump",
        })

    # 2 затора
    for ts, rd in (("2026-10-21T18:30:00+05:00", ROAD_JAM1),
                   ("2026-11-10T08:45:00+05:00", ROAD_JAM2)):
        incidents.append({
            "ts": ts, "object_id": rd["id"], "kind": "jam",
            "severity": "warn", "vehicle_type": "police_102",
        })

    # толпа у базара
    incidents.append({
        "ts": "2026-11-07T12:30:00+05:00",
        "object_id": MARKET_QARAGHAI["id"],
        "kind": "crowd",
        "severity": "warn",
        "vehicle_type": "police_102",
    })

    incidents.sort(key=lambda x: x["ts"])
    assert 12 <= len(incidents) <= 15, len(incidents)

    return {
        "period": {
            "start": fmt_ts(PERIOD_START),
            "end": fmt_ts(PERIOD_END),
            "timezone": "Asia/Almaty (UTC+5)",
        },
        "rain_days": ["2026-10-18", "2026-10-27", "2026-11-03", "2026-11-09"],
        "hotspots": [
            {
                "object_id": MARKET_BAZAR2["id"],
                "name": MARKET_BAZAR2["name"],
                "type": "market",
                "reason": "повторные свалки, 4-й раз",
                "dump_dates": BAZAR2_DUMP_DATES,
            },
            {
                "object_id": CANAL_7["id"],
                "name": CANAL_7["name"],
                "type": "canal",
                "reason": "перелив после дождя",
                "trigger": "rain+3h",
            },
        ],
        "major_incidents": incidents,
    }


CALENDAR = build_calendar()


# ---------------------------------------------------------------------------
# Запись файлов + самопроверка
# ---------------------------------------------------------------------------
def main():
    created = []
    created.append(write_csv("districts.csv", ["id", "name", "lat", "lng"],
                             [[d[0], d[1], d[2], d[3]] for d in DISTRICTS]))
    created.append(write_csv("streets.csv",
                             ["id", "name", "district_id", "lat", "lng", "length_m", "type"],
                             [[s["id"], s["name"], s["district_id"], s["lat"], s["lng"],
                               s["length_m"], s["type"]] for s in STREETS]))
    created.append(write_csv("objects.csv",
                             ["id", "name", "type", "district_id", "street_id", "lat", "lng", "zone"],
                             [[o["id"], o["name"], o["type"], o["district_id"], o["street_id"],
                               o["lat"], o["lng"], o["zone"]] for o in OBJECTS]))
    created.append(write_csv("cameras.csv",
                             ["id", "name", "type", "street_id", "lat", "lng", "status"],
                             [[c["id"], c["name"], c["type"], c["street_id"],
                               c["lat"], c["lng"], c["status"]] for c in CAMERAS]))
    created.append(write_csv("vehicles.csv",
                             ["id", "callsign", "type", "district_id",
                              "home_lat", "home_lng", "speed_kmh", "status"],
                             VEHICLES))
    created.append(write_csv("services.csv",
                             ["id", "name", "code", "norm_response_min", "color"],
                             SERVICES))
    created.append(write_csv("weather.csv",
                             ["ts", "temp_c", "precip_mm", "wind_mps", "condition"],
                             WEATHER))

    cal_path = os.path.join(DATA_DIR, "calendar.json")
    with open(cal_path, "w", encoding="utf-8") as f:
        json.dump(CALENDAR, f, ensure_ascii=False, indent=2)
        f.write("\n")

    # ------------------------- самопроверка --------------------------------
    print("=== KyzylordaOS reference data — OK ===")
    for name, n in created:
        print("%-15s rows=%-5d (%s)" % (name, n, os.path.join(DATA_DIR, name)))
    print("calendar.json       incidents=%d" % len(CALENDAR["major_incidents"]))

    # распределение объектов по типам
    from collections import Counter
    dist = Counter(o["type"] for o in OBJECTS)
    print("objects by type:", dict(dist))

    # целостность ссылок
    d_ids = set(DISTRICT_IDS)
    s_ids = set(STREET_BY_ID)
    o_ids = set(OBJECT_BY_ID)
    bad = []
    for o in OBJECTS:
        if o["district_id"] not in d_ids:
            bad.append(("objects.district_id", o["id"]))
        if o["street_id"] is not None and o["street_id"] not in s_ids:
            bad.append(("objects.street_id", o["id"]))
    for c in CAMERAS:
        if c["street_id"] not in s_ids:
            bad.append(("cameras.street_id", c["id"]))
    for v in VEHICLES:
        if v[3] not in d_ids:
            bad.append(("vehicles.district_id", v[0]))
    for s in STREETS:
        if s["district_id"] not in d_ids:
            bad.append(("streets.district_id", s["id"]))
    for inc in CALENDAR["major_incidents"]:
        if inc["object_id"] not in o_ids:
            bad.append(("calendar.major_incidents.object_id", inc["ts"]))
    for h in CALENDAR["hotspots"]:
        if h["object_id"] not in o_ids:
            bad.append(("calendar.hotspots.object_id", h["name"]))
    print("referential integrity:", "OK (all FK valid)" if not bad else "BAD: %s" % bad)

    # погода: мин/макс, дождливые дни
    temps = [float(r[1]) for r in WEATHER]
    rain_dates = sorted({r[0][:10] for r in WEATHER if float(r[2]) > 0})
    print("weather: rows=%d temp_min=%.1f temp_max=%.1f rain_days=%s"
          % (len(WEATHER), min(temps), max(temps), rain_dates))
    assert set(RAIN_DAYS) >= {"2026-10-18", "2026-10-27", "2026-11-03", "2026-11-09"}

    # координаты внутри бокса
    for coll, la, lo in ((STREETS, "lat", "lng"), (OBJECTS, "lat", "lng"), (CAMERAS, "lat", "lng")):
        for it in coll:
            assert LAT_MIN < it[la] < LAT_MAX and LNG_MIN < it[lo] < LNG_MAX, it["id"]
    print("bounding box: OK (all lat/lng inside 44.775-44.835 / 65.650-65.720)")

    # статусы камер
    stat = Counter(c["status"] for c in CAMERAS)
    print("cameras status:", dict(stat))
    vstat = Counter(v[7] for v in VEHICLES)
    print("vehicles status:", dict(vstat))


if __name__ == "__main__":
    main()
