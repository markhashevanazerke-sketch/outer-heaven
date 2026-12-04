/* Outer Heaven · цифровая платформа города
   светлая официальная тема: карта + ядро DeJa Vu + KPI + память города + real-time */

"use strict";

/* ───────────────────────── constants ───────────────────────── */

const CENTER = [44.847, 65.505];
const BOUNDS = [[44.813, 65.462], [44.884, 65.548]];
const H = 3600e3;

/* ───────────────────────── эмблема: солнце, купол, золото-синее поле ───────────────────────── */
function logoSvg(id) {
  return `<svg viewBox="0 0 96 64" xmlns="http://www.w3.org/2000/svg">
  <circle cx="48" cy="32" r="29" fill="#ffffff" stroke="#f2a50c" stroke-width="3"/>
  <circle cx="48" cy="32" r="23.5" fill="#0a63b5"/>
  <g stroke="#f7b520" stroke-width="1.8" stroke-linecap="round">
    <line x1="48" y1="17.5" x2="48" y2="14.5"/>
    <line x1="52.3" y1="19.6" x2="53.8" y2="17"/>
    <line x1="43.7" y1="19.6" x2="42.2" y2="17"/>
    <line x1="55.4" y1="22.8" x2="58" y2="21.2"/>
    <line x1="40.6" y1="22.8" x2="38" y2="21.2"/>
  </g>
  <circle cx="48" cy="26.5" r="5.5" fill="#f7b520"/>
  <path d="M37 45 L37 40.8 A11 7.5 0 0 1 59 40.8 L59 45 Z" fill="#e8f2fb"/>
  <circle cx="48" cy="32.6" r="1.2" fill="#f7b520"/>
  <rect x="34.5" y="45" width="27" height="3.2" rx="1" fill="#e8f2fb"/>
</svg>`;
}

/* ───────────────────────── DeJa Vu: одно ядро, шесть функций ───────────────────────── */
/* Один ИИ-агент (ядро — оператор). ДИГНОЗ/ДИСПЕТЧЕР/... — не агенты, а его функции:   */
/* горят, пока он работает. «DeJa Vu» = «уже видел»: ядро помнит всю историю города.  */

const CORE = {
  key: "DEJA-VU",
  name: "DEJA VU",
  title: "ядро · оператор города",
  color: "#0a63b5",
  face: null, // logoSvg("core") — ставится ниже, после объявления функции
};
const CAPS = {
  "AGENT-DIAG":  { name: "ДИАГНОЗ",   role: "көр · жікте · басымдық",     color: "#0e8fd8" },
  "AGENT-DISP":  { name: "ДИСПЕТЧЕР", role: "жақын техника · ETA",       color: "#5b7bd5" },
  "AGENT-CTRL":  { name: "КОНТРОЛЬ",  role: "нәтижені тексер · жабу",    color: "#1f9d55" },
  "AGENT-ECON":  { name: "ЭКОНОМИЯ",  role: "уақыт · үнем ₮",            color: "#e09a08" },
  "AGENT-AUDIT": { name: "АУДИТ",     role: "соңғы: неге осылай шешілді", color: "#7048c9" },
  "AGENT-PRED":  { name: "ПРОГНОЗ",   role: "жад: хотспот · болжам",     color: "#d6437f" },
};
const AGENT_TEAM = CAPS; // compat: source → функция ядра
const AGENT_NAMES = Object.fromEntries(Object.entries(CAPS).map(([k, v]) => [k, v.name]));
const COND_KK = { clear: "ашық", cloudy: "бұлт", rain: "жаңбыр" };

/* ───────────────────────── иконки событий и функций ───────────────────────── */

const ICONS = {
  flame:   '<path d="M6 1.2c.5 1.6-.4 2.4.7 3.5 1 1 1.7 2 1.7 3.2a2.4 2.4 0 1 1-4.8 0c0-1 .5-1.7 1-2.3.5-.7.5-1.3.6-2 .4.3.6.8.5 1.4C6.2 3.9 5.7 2.6 6 1.2z" fill="currentColor" stroke="none"/>',
  cross:   '<path d="M5 2.2h2v2.8h2.8v2H7V9.8H5V7H2.2V5H5z" fill="currentColor" stroke="none"/>',
  trash:   '<path d="M3.2 3.4h5.6M5.2 3.4V2.2h1.6v1.2M4 3.4l.4 6.2h3.2l.4-6.2M5.4 5.2v2.8M6.6 5.2v2.8"/>',
  drop:    '<path d="M6 1.6c1.4 2 2.3 3.3 2.3 4.6a2.3 2.3 0 1 1-4.6 0c0-1.3.9-2.6 2.3-4.6z"/>',
  wind:    '<path d="M1.6 4.2h5.9a1.5 1.5 0 1 0-1.5-1.5"/><path d="M1.6 6.8h8.2a1.5 1.5 0 1 1-1.5 1.5"/><path d="M1.6 9.4h4.3a1.3 1.3 0 1 1-1.3 1.3"/>',
  cam:     '<rect x="1.6" y="3.6" width="8.8" height="5.2" rx="1.2"/><circle cx="6" cy="6.2" r="1.5"/><path d="M4.4 3.6l.8-1.2h1.6l.8 1.2"/>',
  user:    '<circle cx="6" cy="3.9" r="1.9"/><path d="M2.7 10.4c.5-2.1 1.8-3.1 3.3-3.1s2.8 1 3.3 3.1"/>',
  weather: '<path d="M4.2 6.8a2 2 0 1 1 .3-4 2.6 2.6 0 0 1 5.1.7 1.7 1.7 0 0 1-.6 3.3H4.2z"/><path d="M4.6 8.4l-.5 1.6M6.6 8.4l-.5 1.6M8.6 8.4l-.5 1.6"/>',
  warn:    '<path d="M6 1.8l4.6 8.4H1.4z"/><path d="M6 5.4v2M6 9v.4"/>',
  price:   '<path d="M3.4 2.4h5.2M3.4 4.6h5.2M3.4 6.8l2.6 3 2.6-3"/>',
  eye:     '<path d="M1.4 6s1.9-3.1 4.6-3.1S10.6 6 10.6 6s-1.9 3.1-4.6 3.1S1.4 6 1.4 6z"/><circle cx="6" cy="6" r="1.3"/>',
  pin:     '<path d="M6 1.6A3.1 3.1 0 0 1 9.1 4.7c0 2.1-3.1 4.9-3.1 4.9S2.9 6.8 2.9 4.7A3.1 3.1 0 0 1 6 1.6z"/><circle cx="6" cy="4.7" r="1.1"/>',
  check:   '<circle cx="6" cy="6" r="4.4"/><path d="M4 6.1l1.4 1.4 2.6-2.8"/>',
  doc:     '<path d="M3.4 1.6h3.5l1.7 1.7v7.1H3.4z"/><path d="M6.9 1.6v1.7h1.7M4.6 6h2.8M4.6 7.8h2.8"/>',
  radar:   '<circle cx="6" cy="6" r="4.4"/><path d="M6 6V3.4M6 6l2 1.4"/><path d="M10.9 1.9v2.2H8.7"/>',
  clock:   '<circle cx="6" cy="6" r="4.4"/><path d="M6 3.6V6l1.7 1"/>',
  truck:   '<path d="M1.4 3.8h5.2v4.4H1.4zM6.6 5.4h2.2l1.8 1.8v1H6.6z"/><circle cx="3.4" cy="9.6" r="1"/><circle cx="8.2" cy="9.6" r="1"/>',
};
function ico(n) {
  return `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ICONS.warn}</svg>`;
}
function evIcon(e) {
  switch (e.type) {
    case "call_102": return "flame";
    case "call_103": return "cross";
    case "detect":   return "trash";
    case "sensor":   return "drop";
    case "citizen":  return "user";
    case "weather_alert": return e.payload && e.payload.pattern ? "warn" : "weather";
    default: return "warn";
  }
}
const CAP_ICO = { "AGENT-DIAG": "eye", "AGENT-DISP": "pin", "AGENT-CTRL": "check", "AGENT-ECON": "price", "AGENT-AUDIT": "doc", "AGENT-PRED": "radar" };

CORE.face = logoSvg("core");

const state = {
  T_START: 0, T_END: 0,          // ms
  frontier: 0,                   // максимум доступного «городского» времени (растёт в live)
  nowT: 0,
  mode: "LIVE",                  // LIVE | REPLAY
  events: [],                    // sorted: {ms, ts, id, incident_id, source, type, object_id, vehicle_id, lat, lng, severity, summary, payload}
  incidents: new Map(),          // inc_id → {first_ms, lat, lng, sev, obj_name, verify_ms}
  vehMoves: new Map(),           // veh_id → [{ms, lat, lng}]
  vehicles: [], objects: [], cameras: [], weather: [], calendar: null,
  map: null,
  layers: { incidents: null, vehicles: null },
  objById: new Map(),
};

/* ───────────────────────── utils ───────────────────────── */

function parseCSV(text) {
  const rows = [];
  let row = [], field = "", inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQ = false;
      else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (c !== "\r") field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  const head = rows.shift();
  return rows.filter(r => r.length > 1).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

function isoPlus5(ms) {
  const d = new Date(ms + 5 * 3600e3); // UTC parts = local +05:00 wall
  const p = n => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}+05:00`;
}

function actorColor(source) {
  if (AGENT_TEAM[source]) return CORE.color;
  if (source.startsWith("CAM-")) return "#64798f";
  if (source.startsWith("WATER-")) return "#17a2b8";
  if (source === "102") return "#d93049";
  if (source === "103") return "#1f9d55";
  if (source === "CITIZEN") return "#e09a08";
  return "#5d6f80";
}

function srcLabel(source) {
  if (AGENT_NAMES[source]) return CORE.name;
  if (source.startsWith("CAM-")) return source;
  if (source.startsWith("WATER-")) return "WATER";
  if (source === "CITIZEN") return "АЗАМАТ";
  return source;
}

function cityDate(ms) { return new Date(ms + 5 * 3600e3); } // UTC parts = городское время +05:00

function hhmmss(ms) {
  const d = cityDate(ms);
  const p = n => String(n).padStart(2, "0");
  return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
}
function hhmm(ms) {
  const d = cityDate(ms);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}
function dmy(ms) {
  const d = cityDate(ms);
  return `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
function fmtNum(x) { return String(x).replace(".", ","); }
function fmtKzt(x) { return x >= 1000 ? `${Math.round(x / 1000)}${x % 1000 ? "," + String(x % 1000).padStart(3, "0") : ""}` : String(x); }

function lowerBound(arr, ms) {
  let lo = 0, hi = arr.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m].ms < ms) lo = m + 1; else hi = m; }
  return lo;
}

function havKm(a, b) {
  const R = 6371, p = Math.PI / 180;
  const dLat = (b.lat - a.lat) * p, dLng = (b.lng - a.lng) * p;
  const x = Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * p) * Math.cos(b.lat * p) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/* ───────────────────────── data loading ───────────────────────── */

function ingestEvent(e) {
  e.ms = e.ms != null ? e.ms : Date.parse(e.ts);
  if (e.incident_id) {
    let inc = state.incidents.get(e.incident_id);
    if (!inc) {
      inc = { first_ms: e.ms, lat: e.lat, lng: e.lng, sev: e.severity,
              obj_name: state.objById.get(e.object_id)?.name || "", verify_ms: null, id: e.incident_id };
      state.incidents.set(e.incident_id, inc);
    }
    if (e.severity === "crit") inc.sev = "crit";
    else if (e.severity === "warn" && inc.sev !== "crit") inc.sev = "warn";
    if (e.type === "verify") inc.verify_ms = e.ms;
  }
  if (e.vehicle_id && e.type === "move" && e.lat != null) {
    let arr = state.vehMoves.get(e.vehicle_id);
    if (!arr) { arr = []; state.vehMoves.set(e.vehicle_id, arr); }
    arr.push({ ms: e.ms, lat: e.lat, lng: e.lng });
  }
  return e;
}

async function loadAll() {
  // DATA_V — поднимай при изменении файлов в data/, чтобы браузер не отдавал кэш
  const DV = "v=10";
  const [objs, cams, vehs, wthr, cal, evText] = await Promise.all([
    fetch(`../data/objects.csv?${DV}`).then(r => r.text()),
    fetch(`../data/cameras.csv?${DV}`).then(r => r.text()),
    fetch(`../data/vehicles.csv?${DV}`).then(r => r.text()),
    fetch(`../data/weather.csv?${DV}`).then(r => r.text()),
    fetch(`../data/calendar.json?${DV}`).then(r => r.json()),
    fetch(`../data/events.jsonl?${DV}`).then(r => r.text()),
  ]);

  state.objects = parseCSV(objs).map(r => ({ ...r, lat: +r.lat, lng: +r.lng }));
  state.objects.forEach(o => state.objById.set(o.id, o));
  state.cameras = parseCSV(cams).map(r => ({ ...r, lat: +r.lat, lng: +r.lng }));
  state.vehicles = parseCSV(vehs).map(r => ({ ...r, home_lat: +r.home_lat, home_lng: +r.home_lng }));
  state.weather = parseCSV(wthr).map(r => ({ ms: Date.parse(r.ts), temp: +r.temp_c, precip: +r.precip_mm, wind: +r.wind_mps, cond: r.condition }));
  state.calendar = cal;

  const events = [];
  for (const line of evText.split("\n")) {
    if (!line.trim()) continue;
    events.push(ingestEvent(JSON.parse(line)));
  }
  events.sort((a, b) => a.ms - b.ms);
  state.events = events;
  state.T_START = events[0].ms;
  state.T_END = events[events.length - 1].ms;
  state.frontier = state.T_END;
  shiftToRealToday();
}

/* Сдвиг памяти на реальную дату: последний день данных = СЕГОДНЯ.
   Демо всегда «живёт сегодня»: часы, таймлайн, календарь и погода
   идут по реальным датам. Данные в файлах не трогаем — сдвиг один раз
   при загрузке, детерминированно (целое число дней). */
function shiftToRealToday() {
  const realNow = new Date();
  const realMid = Date.UTC(realNow.getFullYear(), realNow.getMonth(), realNow.getDate());
  const endCity = new Date(state.T_END + 5 * H);
  const endMid = Date.UTC(endCity.getUTCFullYear(), endCity.getUTCMonth(), endCity.getUTCDate());
  const delta = Math.round((realMid - endMid) / 86400e3) * 86400e3;
  if (!delta) return;
  const shIso = ts => isoPlus5(Date.parse(ts) + delta);
  const shDay = d => isoPlus5(Date.parse(d + "T00:00:00+05:00") + delta).slice(0, 10);
  for (const e of state.events) e.ms += delta;
  for (const w of state.weather) w.ms += delta;
  const c = state.calendar || {};
  if (c.major_incidents) for (const m of c.major_incidents) m.ts = shIso(m.ts);
  if (c.rain_days) c.rain_days = c.rain_days.map(shDay);
  if (c.hotspots) for (const h of c.hotspots) if (h.dump_dates) h.dump_dates = h.dump_dates.map(shDay);
  if (c.period) { c.period.start = shIso(c.period.start); c.period.end = shIso(c.period.end); }
  for (const inc of state.incidents.values()) {
    inc.first_ms += delta;
    if (inc.verify_ms != null) inc.verify_ms += delta;
  }
  for (const arr of state.vehMoves.values()) for (const m of arr) m.ms += delta;
  state.T_START += delta;
  state.T_END += delta;
  state.frontier = state.T_END;
}

/* ───────────────────────── live: город живёт в реальном времени ───────────────────────── */
/* Данные кончаются в 12.11 11:55 — после этого часы идут в реальном темпе (1 сек = 1 сек),
   и агенты продолжают работать сами: новые инциденты, техника едет, ПРОГНОЗ смотрит вперёд. */

const LIVE = { timer: null, t0: 0, base: 0, queue: [], incN: 0, patrol: [], nextLoop: 0 };
let evSeq = 0;
const livId = () => `EVT-L${++evSeq}`;

function nearestCam(p) {
  const act = state.cameras.filter(c => c.status === "active");
  act.sort((a, b) => havKm(a, p) - havKm(b, p));
  return act[0] || state.cameras[0];
}
function nearestVeh(types, p) {
  const pool = state.vehicles.filter(v => types.includes(v.type));
  pool.sort((a, b) => havKm(a, p) - havKm(b, p));
  return pool[0];
}
const kmf = n => fmtNum(n.toFixed(1));

// полная цепочка инцидента: сигнал → ДИАГНОЗ → ДИСПЕТЧЕР → движение → КОНТРОЛЬ → ЭКОНОМИЯ
function liveChain(off0, kind, target, truck, repeat) {
  const E = [];
  const incId = `INC-L${++LIVE.incN}`;
  const a = (off, e) => E.push({
    id: livId(), incident_id: incId,
    source: e.source, type: e.type, object_id: target.id, vehicle_id: e.vehicle_id || null,
    lat: e.lat != null ? e.lat : target.lat, lng: e.lng != null ? e.lng : target.lng,
    severity: e.severity || "info", summary: e.summary, payload: e.payload || {},
    ms: off0 + off * 1000,
  });
  const home = { lat: +truck.home_lat, lng: +truck.home_lng };
  const dist = havKm(home, target);
  const eta = Math.max(2, Math.round(dist / (truck.speed_kmh / 60)));
  const drive = (mv0, step, steps) => {
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      a(mv0 + step * i, { source: truck.callsign, type: "move", vehicle_id: truck.id,
        lat: +(home.lat + (target.lat - home.lat) * f).toFixed(6),
        lng: +(home.lng + (target.lng - home.lng) * f).toFixed(6),
        summary: `${truck.callsign}: ${kmf(dist * (1 - f))} км · ${truck.speed_kmh} км/сағ` });
    }
    return mv0 + step * steps;
  };

  if (kind === "dump") {
    const cam = nearestCam(target);
    a(0,   { source: cam.id, type: "detect", severity: "warn",
             summary: `cam-${cam.id.slice(4)}: қоқыс анықталды · ${repeat ? "қайта" : "жаңа"}` });
    a(50,  { source: "AGENT-DIAG", type: "decide", severity: repeat ? "crit" : "warn",
             summary: repeat ? "қоқыс · қайталу: 2-ші рет · → crit" : "қоқыс · орта · → warn" });
    a(70,  { source: "AGENT-DISP", type: "dispatch", vehicle_id: truck.id,
             summary: `${truck.callsign} → ${kmf(dist)} км · ETA ${eta} мин` });
    const end = drive(90, 20, 7);
    a(end + 240, { source: "AGENT-CTRL", type: "verify", summary: "соңы: таза ✓ · 1,2 т", payload: { tonnage_t: 1.2 } });
    a(end + 300, { source: "AGENT-ECON", type: "report",
                   summary: `жауап ${eta} мин · 1,2 т · үнем ₮24 000`,
                   payload: { response_min: eta, tonnage_t: 1.2, saved_kzt: 24000 } });
  } else if (kind === "medical") {
    a(0,   { source: "103", type: "call_103", severity: "warn", summary: `103: әлсіздік · ${target.name}` });
    a(45,  { source: "AGENT-DIAG", type: "decide", severity: "warn", summary: "медицина · 103 → warn" });
    a(65,  { source: "AGENT-DISP", type: "dispatch", vehicle_id: truck.id,
             summary: `${truck.callsign} → ${kmf(dist)} км · ETA ${eta} мин` });
    const end = drive(85, 40, 4);
    a(end + 200, { source: "AGENT-CTRL", type: "verify", summary: "көмек көрсетілді · ауруханаға" });
    a(end + 260, { source: "AGENT-ECON", type: "report", summary: `жауап ${eta} мин · үнем ₮7 400`,
                   payload: { response_min: eta, saved_kzt: 7400 } });
  } else { // road
    a(0,   { source: "102", type: "call_102", severity: "warn", summary: `102: жарық ақауы · ${target.name}` });
    a(45,  { source: "AGENT-DIAG", type: "decide", severity: "warn", summary: "жарық · көше → warn" });
    a(65,  { source: "AGENT-DISP", type: "dispatch", vehicle_id: truck.id,
             summary: `${truck.callsign} → ${kmf(dist)} км · ETA ${eta} мин` });
    const end = drive(85, 45, 4);
    a(end + 200, { source: "AGENT-CTRL", type: "verify", summary: "жөндеу аяқталды ✓" });
    a(end + 260, { source: "AGENT-ECON", type: "report", summary: `жауап ${eta} мин · үнем ₮11 000`,
                   payload: { response_min: eta, saved_kzt: 11000 } });
  }
  return E;
}

function buildLiveQueue() {
  const t0 = state.T_END;
  const parks  = state.objects.filter(o => o.type === "park");
  const schools = state.objects.filter(o => o.type === "school" || o.type === "clinic");
  const roads  = state.objects.filter(o => o.type === "road_section");
  const canal  = state.objById.get("OBJ-0001") || state.objects.find(o => o.type === "canal");
  const swp    = t => nearestVeh(["sweeper", "garbage_truck"], t);
  const maint  = t => nearestVeh(["electrician", "road_crew"], t);

  const dumpA = parks[2] || parks[0];
  const dumpB = parks[5] || parks[0];
  const rd    = roads[4] || roads[0];

  for (const e of liveChain(t0 + 40e3, "dump", dumpA, swp(dumpA), false)) LIVE.queue.push(e);
  for (const e of [{
    id: livId(), incident_id: null, source: "AGENT-PRED", type: "weather_alert",
    object_id: canal.id, lat: canal.lat, lng: canal.lng, severity: "warn",
    summary: "13.11 06:00: жаңбыр 18 мм · арна бақылауда", payload: {},
    ms: t0 + 70e3,
  }]) LIVE.queue.push(e);
  for (const e of liveChain(t0 + 860e3, "road", rd, maint(rd), false)) LIVE.queue.push(e);
  // тапсырық: таңбадағы жерде ҚАЙТА қоқыс → ДИАГНОЗ көтереді басымдықты (жад)
  for (const e of liveChain(t0 + 1560e3, "dump", dumpA, swp(dumpA), true)) LIVE.queue.push(e);
  for (const e of [{
    id: livId(), incident_id: null, source: "AGENT-PRED", type: "weather_alert",
    object_id: dumpA.id, lat: dumpA.lat, lng: dumpA.lng, severity: "warn",
    summary: `хотспот: ${dumpA.name} · 2 рет / 25 мин · алдын ала обход 13.11 07:00`,
    payload: { pattern: "repeat_hotspot", hits: 2 },
    ms: t0 + 2060e3,
  }]) LIVE.queue.push(e);
  for (const e of liveChain(t0 + 2600e3, "dump", dumpB, swp(dumpB), false)) LIVE.queue.push(e);
  LIVE.queue.sort((a, b) => a.ms - b.ms);
}

function makeLoopIncident(cityT) {
  const kinds = [
    ["dump",    t => nearestVeh(["sweeper", "garbage_truck"], t)],
    ["road",    t => nearestVeh(["electrician", "road_crew"], t)],
  ];
  const [kind, pick] = kinds[Math.floor(Math.random() * kinds.length)];
  let target;
  if (kind === "dump") {
    const p = state.objects.filter(o => o.type === "park" || o.type === "square");
    target = p[Math.floor(Math.random() * p.length)];
  } else if (kind === "medical") {
    const p = state.objects.filter(o => o.type === "school" || o.type === "clinic");
    target = p[Math.floor(Math.random() * p.length)];
  } else {
    const p = state.objects.filter(o => o.type === "road_section");
    target = p[Math.floor(Math.random() * p.length)];
  }
  return liveChain(cityT, kind, target, pick(target), false);
}

function randNear(p, km) {
  const ang = Math.random() * 2 * Math.PI;
  return {
    lat: p.lat + Math.cos(ang) * km / 111.32,
    lng: p.lng + Math.sin(ang) * km / (111.32 * Math.cos(p.lat * Math.PI / 180)),
  };
}

function initPatrol() {
  const pool = state.vehicles
    .filter(v => ["sweeper", "garbage_truck", "electrician", "pump"].includes(v.type))
    .slice(0, 4);
  for (const v of pool) {
    const p = { lat: +v.home_lat, lng: +v.home_lng };
    LIVE.patrol.push({ v, pos: p, to: randNear(p, 1.0), lastMs: 0 });
  }
}

function patrolTick(cityT) {
  for (const pt of LIVE.patrol) {
    if (cityT - pt.lastMs < 15e3) continue;
    pt.lastMs = cityT;
    const dLat = pt.to.lat - pt.pos.lat, dLng = pt.to.lng - pt.pos.lng;
    const d = Math.hypot(dLat * 111.32, dLng * 99) ;
    if (d < 0.06) {
      pt.to = randNear(pt.pos, 1.0);
      continue;
    }
    const stepM = 35 + Math.random() * 35;
    const k = Math.min(1, stepM / d);
    pt.pos = { lat: pt.pos.lat + dLat * k, lng: pt.pos.lng + dLng * k };
    const e = {
      id: livId(), incident_id: null, source: pt.v.callsign, type: "move",
      object_id: null, vehicle_id: pt.v.id, lat: pt.pos.lat, lng: pt.pos.lng,
      severity: "info", summary: `${pt.v.callsign}: обход`, payload: {},
      ms: cityT,
    };
    e.ts = isoPlus5(cityT);
    ingestEvent(e);
    state.events.push(e);
  }
}

function startLive() {
  if (LIVE.timer) return;
  LIVE.t0 = Date.now();
  LIVE.base = state.T_END;
  LIVE.nextLoop = 0;
  buildLiveQueue();
  initPatrol();
  LIVE.timer = setInterval(() => {
    const cityT = LIVE.base + (Date.now() - LIVE.t0); // 1:1 реалтайм
    state.frontier = cityT;
    while (LIVE.queue.length && LIVE.queue[0].ms <= cityT) {
      const e = LIVE.queue.shift();
      e.ts = isoPlus5(e.ms);
      ingestEvent(e);
      state.events.push(e);
    }
    if (!LIVE.queue.length && cityT >= LIVE.nextLoop) {
      for (const e of makeLoopIncident(cityT)) {
        e.ts = isoPlus5(e.ms);
        ingestEvent(e);
        state.events.push(e);
      }
      LIVE.nextLoop = cityT + (300 + Math.random() * 240) * 1000;
    }
    patrolTick(cityT);
    if (state.mode === "LIVE") setNowT(cityT, "LIVE");
  }, 1000);
}

function goNow() {
  state.mode = "LIVE";
  document.getElementById("btn-live").hidden = true;
  setNowT(state.frontier, "LIVE");
}

/* ───────────────────────── story: клик по инциденту → история ───────────────────────── */

function openStory(incId) {
  const inc = state.incidents.get(incId);
  if (!inc) return;
  const T = state.nowT;
  const evs = state.events.filter(e => e.incident_id === incId && e.ms <= T + 5e3);
  const act = evs.filter(e => e.type !== "move");
  const moves = evs.filter(e => e.type === "move");
  const first = act[0];
  const chain = act.filter(e => e.type === "decide" || e.type === "dispatch");
  const result = act.filter(e => e.type === "verify" || e.type === "report" || e.type === "audit");
  const resolved = inc.verify_ms != null && inc.verify_ms <= T;
  const respMin = inc.verify_ms ? Math.round((inc.verify_ms - inc.first_ms) / 60000) : null;
  const line = e => feedLine(e);

  let html = `
    <div class="st-wm">${logoSvg("wm")}</div>
    <div class="st-stamp">СЕКРЕТНО</div>
    <div class="st-head">
      <button class="st-close" id="story-x">✕</button>
      <div class="st-title">${inc.obj_name || "?"}</div>
      <div class="st-sub">${incId} · ${dmy(inc.first_ms)} ${hhmmss(inc.first_ms)}</div>
      <div class="st-chips">
        <span class="st-chip ${inc.sev === "crit" ? "c-crit" : inc.sev === "warn" ? "c-warn" : "c-info"}">${inc.sev}</span>
        <span class="st-chip ${resolved ? "c-done" : "c-open"}">${resolved ? "✓ " + hhmm(inc.verify_ms) : "іс жүзінде"}</span>
        <button class="st-mapbtn" id="story-map">⌖ картада</button>
      </div>
    </div>
    <div class="st-block">
      <div class="st-lab">МӘСЕЛЕ</div>
      ${first && FEED_TYPES.has(first.type) ? line(first) : '<div class="st-empty">—</div>'}
    </div>
    <div class="st-block">
      <div class="st-lab">ТІЗБЕК</div>
      ${chain.map(line).join("") || '<div class="st-empty">—</div>'}
      ${moves.length ? `<div class="st-moves">техника: ${moves.length} қозғалыс · ${hhmm(moves[0].ms)}–${hhmm(moves[moves.length - 1].ms)}</div>` : ""}
    </div>
    <div class="st-block${resolved ? " st-res" : ""}">
      <div class="st-lab">НАТИЖЕ</div>
      ${resolved
        ? (result.map(line).join("") || '<div class="st-empty">—</div>') +
          (respMin ? `<div class="st-moves">толық жауап: ${respMin} мин</div>` : "")
        : '<div class="st-wait">· іс жүзінде · агенттер жұмыс істеп жатыр</div>'}
    </div>`;
  document.getElementById("story-inner").innerHTML = html;
  const st = document.getElementById("story");
  st.hidden = false;
  requestAnimationFrame(() => st.classList.add("open"));
  document.getElementById("story-x").onclick = closeStory;
  document.getElementById("story-map").onclick = () =>
    state.map.flyTo({ center: [inc.lng, inc.lat], zoom: 16, pitch: 62, duration: 950 });
}

function closeStory() {
  const st = document.getElementById("story");
  st.classList.remove("open");
  setTimeout(() => { st.hidden = true; }, 220);
}

/* ───────────────────────── map ───────────────────────── */

function initMapLegacy() {
  const map = L.map("map", { zoomControl: true, attributionControl: true });
  map.fitBounds(BOUNDS);
  map.maxZoom = 16;
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '© OpenStreetMap', maxZoom: 19, className: "tiles-dark",
  }).addTo(map);

  // статические объекты города (тихое свечение)
  const g = L.layerGroup();
  for (const o of state.objects) {
    const [lat, lng] = [o.lat, o.lng];
    let r = 2, col = "rgba(90,110,130,.45)", fill = col;
    if (o.type === "canal") { r = 3; col = "rgba(23,120,170,.6)"; }
    else if (o.type === "park" || o.type === "green_zone" || o.type === "square") { r = 7; col = "rgba(58,166,85,.22)"; fill = "rgba(58,166,85,.18)"; }
    else if (o.type === "substation") { r = 2.5; col = "rgba(242,165,12,.65)"; }
    else if (o.type === "market") { r = 3.5; col = "rgba(110,120,132,.6)"; }
    else if (o.type === "riverbank") { r = 2.5; col = "rgba(30,120,200,.5)"; }
    L.circleMarker([lat, lng], {
      radius: r, color: col, weight: 1, fillColor: fill, fillOpacity: 1, opacity: .8,
    }).addTo(g);
  }
  g.addTo(map);

  state.layers.incidents = L.layerGroup().addTo(map);
  state.layers.vehicles = L.layerGroup().addTo(map);

  // координатный борт: центр карты → сектор / координаты / зум
  const geo = () => {
    const c = map.getCenter();
    const s = 44.813, n = 44.884, w = 65.462, e = 65.548;
    const col = String.fromCharCode(65 + Math.max(0, Math.min(4, Math.floor((c.lng - w) / (e - w) * 5))));
    const row = 1 + Math.max(0, Math.min(4, Math.floor((c.lat - s) / (n - s) * 5)));
    document.getElementById("geo-sector").textContent = `SEKTOR ${col}-${row}`;
    document.getElementById("geo-coords").textContent = `${c.lat.toFixed(4)}°N ${c.lng.toFixed(4)}°E`;
    document.getElementById("geo-zoom").textContent = `Z-${map.getZoom()}`;
  };
  map.on("move zoom", geo);
  geo();

  state.map = map;
}

function renderMapLegacy() {
  const T = state.nowT;
  const incL = state.layers.incidents;
  const vehL = state.layers.vehicles;
  incL.clearLayers();
  vehL.clearLayers();

  // инциденты в окне [T-6ч, T] — клик = история
  const from = T - 6 * H;
  for (const inc of state.incidents.values()) {
    if (inc.first_ms < from || inc.first_ms > T) continue;
    const resolved = inc.verify_ms != null && inc.verify_ms <= T;
    const pos = [inc.lat, inc.lng];
    let mk;
    if (resolved) {
      mk = L.marker(pos, {
        icon: L.divIcon({ className: "obj-marker", html: '<div class="inc-resolved"></div>', iconSize: [9, 9], iconAnchor: [4, 4] }),
      });
    } else {
      const col = inc.sev === "crit" ? "var(--red)" : "var(--amber)";
      mk = L.marker(pos, {
        icon: L.divIcon({ className: "obj-marker", html: `<div class="inc-ping" style="color:${col}"></div>`, iconSize: [14, 14], iconAnchor: [7, 7] }),
      });
    }
    mk.on("click", () => openStory(inc.id));
    mk.addTo(incL);
  }

  // техника: позиция в момент T (интерполяция между телеметрией)
  const actFrom = T - 15 * 60e3;
  for (const v of state.vehicles) {
    if (window.SIREN && SIREN.owned.has(v.id)) continue;
    const moves = state.vehMoves.get(v.id);
    if (!moves || moves.length === 0) continue;
    const lastIdx = lowerBound(moves, T + 1) - 1;
    if (lastIdx < 0) continue;
    const last = moves[lastIdx];
    if (last.ms < actFrom) continue;
    let pos = [last.lat, last.lng];
    const next = moves[lastIdx + 1];
    if (next && next.ms - last.ms < 10 * 60e3 && T > last.ms) {
      const f = (T - last.ms) / (next.ms - last.ms);
      pos = [last.lat + (next.lat - last.lat) * f, last.lng + (next.lng - last.lng) * f];
    }
    // шлейф
    const trail = moves.filter(m => m.ms > T - 10 * 60e3 && m.ms <= T).map(m => [m.lat, m.lng]);
    if (trail.length > 1) {
      L.polyline(trail, { color: "rgba(18,135,232,.5)", weight: 1.5, dashArray: "3 4" }).addTo(vehL);
    }
    L.marker(pos, {
      icon: L.divIcon({ className: "obj-marker", html: `<div class="veh-dot"></div><div class="veh-label">${v.callsign}</div>`, iconSize: [10, 10], iconAnchor: [5, 5] }),
      interactive: false,
    }).addTo(vehL);
  }
}

/* ───────────────────────── DeJa Vu: ядро + функции ───────────────────────── */

let agentFilter = null;

function buildTeam() {
  const wrap = document.getElementById("agent-team");
  const caps = Object.entries(CAPS).map(([key, c], i) => `
    <div class="cap" data-agent="${key}" style="--ac:${c.color};--blink:${(2 + (i * 0.9) % 4).toFixed(1)}s" title="функция ядра: ${c.role}">
      <i class="cap-led"></i>
      <div class="cap-ico">${ico(CAP_ICO[key])}</div>
      <div class="cap-name">${c.name}</div>
      <div class="cap-stat"><b class="ag-act">0</b></div>
    </div>`).join("");
  wrap.innerHTML = `
    <div class="core hud" id="core-card" title="DeJa Vu — ядро Outer Heaven (оператор). Клик — сброс фильтра.">
      <div class="core-face">${CORE.face}<i class="ag-led"></i></div>
      <div class="core-info">
        <div class="core-name">${CORE.name}</div>
        <div class="core-role">${CORE.title}</div>
        <div class="core-stat"><b id="core-act">0</b> әрекет · <span id="core-status" class="core-idle">күтуде</span></div>
      </div>
    </div>
    <div class="cap-grid">${caps}</div>`;
  wrap.addEventListener("click", e => {
    const cap = e.target.closest(".cap");
    if (cap) { setAgentFilter(agentFilter === cap.dataset.agent ? null : cap.dataset.agent); return; }
    if (e.target.closest(".core")) setAgentFilter(null);
  });
  document.getElementById("feed-filter-x").addEventListener("click", () => setAgentFilter(null));
}

function setAgentFilter(key) {
  agentFilter = key;
  document.querySelectorAll(".cap").forEach(el => el.classList.toggle("sel", el.dataset.agent === key));
  const bar = document.getElementById("feed-filter");
  bar.hidden = !key;
  if (key) {
    const name = document.getElementById("feed-filter-name");
    name.textContent = "сүзгі · " + CORE.name + " · " + CAPS[key].name;
    name.style.color = CAPS[key].color;
    bar.style.borderLeftColor = CAPS[key].color;
  }
  renderFeed();
}

function updateTeam(T) {
  const from = T - 3 * H;
  const stats = {};
  for (const k in CAPS) stats[k] = { count: 0, active: false };
  let i = lowerBound(state.events, from);
  for (; i < state.events.length && state.events[i].ms <= T; i++) {
    const e = state.events[i];
    const st = stats[e.source];
    if (!st) continue;
    st.count++;
    if (T - e.ms < 20 * 60e3) {
      const inc = e.incident_id ? state.incidents.get(e.incident_id) : null;
      const closed = !!(inc && inc.verify_ms != null && inc.verify_ms <= T);
      if (!e.incident_id || !closed || e.type === "verify" || e.type === "report" || e.type === "audit")
        st.active = true;
    }
  }
  let total = 0, anyActive = false;
  for (const [k, st] of Object.entries(stats)) {
    const el = document.querySelector(`.cap[data-agent="${k}"]`);
    if (!el) continue;
    el.classList.toggle("ag-active", st.active);
    el.querySelector(".ag-act").textContent = st.count;
    total += st.count;
    if (st.active) anyActive = true;
  }
  const core = document.getElementById("core-card");
  if (core) {
    core.classList.toggle("ag-active", anyActive);
    document.getElementById("core-act").textContent = total;
    const st = document.getElementById("core-status");
    st.textContent = anyActive ? "жұмыс істеді" : "күтуде";
    st.className = anyActive ? "core-work" : "core-idle";
  }
}

function flashAgents(fresh) {
  for (const k of fresh) {
    const el = document.querySelector(`.cap[data-agent="${k}"]`);
    if (el) {
      el.classList.remove("ag-flash");
      void el.offsetWidth; // перезапуск CSS-анимации
      el.classList.add("ag-flash");
      setTimeout(() => el.classList.remove("ag-flash"), 1100);
    }
  }
  const core = document.getElementById("core-card");
  if (core) {
    core.classList.remove("ag-flash");
    void core.offsetWidth;
    core.classList.add("ag-flash");
    setTimeout(() => core.classList.remove("ag-flash"), 1100);
  }
}

/* ───────────────────────── feed ───────────────────────── */

const FEED_TYPES = new Set(["detect", "call_102", "call_103", "citizen", "weather_alert",
  "decide", "dispatch", "verify", "report", "audit"]);

function feedLine(e) {
  const col = actorColor(e.source);
  const cap = AGENT_NAMES[e.source] ? `<i class="fl-cap">${AGENT_NAMES[e.source]}</i>` : "";
  const cls = "fl" + (e.severity === "crit" ? " fl-crit" : "");
  return `<div class="${cls}">
    <span class="fl-t">${hhmmss(e.ms)}</span>
    <span class="fl-s" style="color:${col}"><i class="fl-dot" style="background:${col};box-shadow:0 0 5px ${col}"></i>${srcLabel(e.source)}</span>
    <span class="fl-x">${cap}${e.summary}</span>
  </div>`;
}

function incBlockHtml(b, T) {
  const inc = b.inc, evs = b.evs;
  const resolved = inc.verify_ms != null && inc.verify_ms <= T;
  const first = evs[0];
  const st = resolved
    ? `<span class="chip chip-done">✓ ${hhmm(inc.verify_ms)}</span>`
    : `<span class="chip chip-open">іс жүзінде</span>`;
  const moves = evs.slice(1).map(e => {
    const cap = CAPS[e.source];
    const cls = (e.type === "verify" || e.type === "report" || e.type === "audit") ? " mve-ok"
             : (e.severity === "crit" ? " mve-crit" : "");
    return `<div class="mve${cls}"><span class="mve-t">${hhmmss(e.ms)}</span>` +
      (cap ? `<b class="mve-cap" style="color:${cap.color}">${cap.name}</b>` : `<b class="mve-cap">${srcLabel(e.source)}</b>`) +
      `<span class="mve-x">${e.summary}</span></div>`;
  }).join("");
  return `<div class="evg ${resolved ? "evg-res" : "evg-live"} sev-${inc.sev}" data-inc="${inc.id}" title="Жақынырақ көру: мәселе · тізбек · нәтиже">
    <div class="evg-head">
      <span class="evg-time">${hhmm(inc.first_ms)}</span>
      <span class="evg-ico ico-${inc.sev}">${ico(evIcon(first))}</span>
      <span class="evg-title">${inc.obj_name || inc.id}</span>
      <span class="chip chip-${inc.sev === "crit" ? "crit" : inc.sev === "warn" ? "warn" : "info"}">${inc.sev}</span>
      ${st}
    </div>
    <div class="evg-sum">${first.summary}</div>
    ${moves ? `<div class="evg-moves">${moves}</div>` : ""}
  </div>`;
}

function soloRowHtml(e) {
  return `<div class="flw">
    <span class="flw-t">${hhmmss(e.ms)}</span>
    <span class="evg-ico ico-${e.severity === "warn" ? "warn" : "info"}">${ico(evIcon(e))}</span>
    <span class="flw-x"><b>${srcLabel(e.source)}</b> ${e.summary}</span>
  </div>`;
}

function renderFeed() {
  const T = state.nowT;
  const from = T - 3 * H;
  let i = lowerBound(state.events, from);
  const win = [];
  for (; i < state.events.length && state.events[i].ms <= T; i++) {
    const e = state.events[i];
    if (!FEED_TYPES.has(e.type)) continue;
    if (e.type === "detect" && e.severity === "info") continue;
    win.push(e);
  }

  // инциденты → блоки; одиночные события (погода, хотспоты) → строки
  const incs = new Map();
  for (const e of win) {
    if (!e.incident_id) continue;
    let b = incs.get(e.incident_id);
    if (!b) { b = { evs: [] }; incs.set(e.incident_id, b); }
    b.evs.push(e);
  }
  const blocks = [...incs.entries()].map(([id, b]) => ({
    id, evs: b.evs,
    inc: state.incidents.get(id) || { id, obj_name: "?", sev: "info", verify_ms: null, first_ms: b.evs[0].ms },
  }));
  if (agentFilter) {
    for (let k = blocks.length - 1; k >= 0; k--) {
      if (!blocks[k].evs.some(e => e.source === agentFilter)) blocks.splice(k, 1);
    }
  }
  const items = blocks.map(b => {
    const active = b.inc.verify_ms == null || b.inc.verify_ms > T;
    return { t: b.evs[0].ms, active: active ? 1 : 0, html: incBlockHtml(b, T) };
  });
  for (const e of win) {
    if (e.incident_id) continue;
    if (agentFilter && e.source !== agentFilter) continue;
    items.push({ t: e.ms, active: 0, html: soloRowHtml(e) });
  }
  items.sort((a, b) => (b.active - a.active) || (a.t - b.t));

  const feed = document.getElementById("feed");
  const wasBottom = feed.scrollTop + feed.clientHeight >= feed.scrollHeight - 30;
  feed.innerHTML = items.length ? items.map(x => x.html).join("") : '<div style="color:var(--txt-faint);padding:8px 0;">—</div>';
  if (wasBottom || state.mode !== "REPLAY") feed.scrollTop = feed.scrollHeight;
  document.getElementById("feed-window").textContent = `${dmy(T - 3 * H)} ${hhmm(T - 3 * H)} — ${dmy(T)} ${hhmm(T)}`;

  updateTeam(T);

  // вспышка на функциях, у которых появились новые строки
  const prevMax = state._feedMaxMs || 0;
  const newMax = win.length ? win[win.length - 1].ms : 0;
  if (newMax > prevMax) {
    const fresh = new Set();
    for (const e of win) if (e.ms > prevMax && AGENT_TEAM[e.source]) fresh.add(e.source);
    if (fresh.size) flashAgents(fresh);
  }
  state._feedMaxMs = Math.max(prevMax, newMax);
}

/* «сейчас» — активные инциденты поверх карты */
function renderNow() {
  const T = state.nowT;
  const city = cityDate(T);
  const dayStart = Date.UTC(city.getUTCFullYear(), city.getUTCMonth(), city.getUTCDate()) - 5 * H;
  const all = [...state.incidents.values()].filter(x => x.first_ms <= T);
  const open = all.filter(x => x.first_ms > T - 6 * H && (x.verify_ms == null || x.verify_ms > T));
  const today = all.filter(x => x.first_ms >= dayStart).length;
  document.getElementById("np-open").textContent = open.length;
  document.getElementById("np-today").textContent = `БҮГІН ${today}`;
  const ss = document.getElementById("sys-stat");
  if (state.mode !== "LIVE") { ss.className = "sys-replay"; ss.textContent = "SYS · REPLAY"; }
  else if (open.some(x => x.sev === "crit")) { ss.className = "sys-alarm"; ss.textContent = "SYS · АЛАРМ"; }
  else { ss.className = "sys-ok"; ss.textContent = "SYS · NOMINAL"; }
  const list = document.getElementById("np-list");
  if (!open.length) {
    list.innerHTML = '<div class="np-empty">активті инцидент жоқ · қала тыныш</div>';
    return;
  }
  list.innerHTML = open.slice(0, 6).map(inc => {
    const from = lowerBound(state.events, inc.first_ms);
    let first = null, last = null;
    for (let j = from; j < state.events.length && state.events[j].ms <= T; j++) {
      const e = state.events[j];
      if (e.incident_id !== inc.id || e.type === "move") continue;
      if (!first) first = e;
      last = e;
    }
    return `<div class="np-item" data-inc="${inc.id}">
      <span class="evg-ico ico-${inc.sev}">${ico(first ? evIcon(first) : "warn")}</span>
      <div class="np-info"><b>${inc.obj_name || inc.id}</b><span>${last ? last.summary : ""}</span></div>
      <span class="np-st st-open">іс жүзінде</span>
    </div>`;
  }).join("");
  list.querySelectorAll(".np-item").forEach(el => el.addEventListener("click", () => {
    const inc = state.incidents.get(el.dataset.inc);
    if (inc) state.map.flyTo({ center: [inc.lng, inc.lat], zoom: 16, pitch: 62, duration: 950 });
    openStory(el.dataset.inc);
  }));
}

/* ───────────────────────── kpi ───────────────────────── */

function renderKPI() {
  const T = state.nowT;
  const city = cityDate(T); // городские "стены часов"
  const dayStart = Date.UTC(city.getUTCFullYear(), city.getUTCMonth(), city.getUTCDate()) - 5 * H; // город = UTC+5: полночь города = 19:00 UTC вчера
  const dayEnd = dayStart + 24 * H;
  const upto = Math.min(T, dayEnd);

  let i = lowerBound(state.events, dayStart);
  const resp = [];
  let tons = 0, saved = 0, done = 0;
  for (; i < state.events.length && state.events[i].ms <= upto; i++) {
    const e = state.events[i];
    if (e.type === "report" && e.payload) {
      if (e.payload.response_min != null) resp.push(e.payload.response_min);
      tons += e.payload.tonnage_t || 0;
      saved += e.payload.saved_kzt || 0;
    } else if (e.type === "verify") {
      done++;
    }
  }
  resp.sort((a, b) => a - b);
  const med = resp.length ? resp[Math.floor(resp.length / 2)] : null;

  document.getElementById("kpi-resp").textContent = med != null ? med : "—";
  document.getElementById("kpi-tons").textContent = tons ? fmtNum(tons.toFixed(1)) : "0";
  document.getElementById("kpi-done").textContent = done;
  document.getElementById("kpi-save").textContent = saved ? fmtKzt(saved) : "0";
  document.getElementById("kpi-day").textContent = `${dmy(T)}.${String(city.getUTCFullYear()).slice(2)}`;
}

/* ───────────────────────── topbar ───────────────────────── */

function renderTopbar() {
  const T = state.nowT;
  document.getElementById("clock").textContent = hhmmss(T);
  const d = cityDate(T);
  document.getElementById("dateline").textContent =
    `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${d.getUTCFullYear()}`;

  const lb = document.getElementById("live-badge");
  lb.className = state.mode === "LIVE" ? "live-on" : "live-replay";
  document.getElementById("live-txt").textContent = state.mode === "LIVE" ? "LIVE" : "REWIND";

  // погода ближайший час (в live — последняя известная)
  let w = null;
  for (let i = state.weather.length - 1; i >= 0; i--) {
    if (state.weather[i].ms <= T) { w = state.weather[i]; break; }
    if (state.weather[i].ms < T - 2 * H) break;
  }
  if (!w && state.weather.length) {
    const last = state.weather[state.weather.length - 1];
    if (T - last.ms < 12 * H) w = last;
  }
  if (w) {
    const rain = w.precip > 0 ? ` · ${fmtNum(w.precip)} мм` : "";
    document.getElementById("weather").innerHTML =
      `<b>${Math.round(w.temp)}°</b> ${COND_KK[w.cond] || w.cond}${rain} · ${Math.round(w.wind)} м/с`;
  }

  // источники за последний час
  const from = T - H;
  let c102 = 0, c103 = 0, ccam = 0, cwater = 0;
  let i = lowerBound(state.events, from);
  for (; i < state.events.length && state.events[i].ms <= T; i++) {
    const e = state.events[i];
    if (e.type === "call_102") c102++;
    else if (e.type === "call_103") c103++;
    else if (e.type === "detect") ccam++;
    else if (e.type === "sensor") cwater++;
  }
  const set = (id, n) => {
    const el = document.getElementById(id);
    el.textContent = n;
    el.parentElement.classList.toggle("on", n > 0);
  };
  set("src-102", c102); set("src-103", c103); set("src-cam", ccam); set("src-water", cwater);

  // оверлей «память» на карте (только в прошлом)
  const ov = document.getElementById("map-clock-overlay");
  ov.textContent = state.mode === "REPLAY" ? `ҚАҢЫМ · ${dmy(T)} ${hhmm(T)}` : "";
}

/* ───────────────────────── timeline ───────────────────────── */

function buildTimeline() {
  const ticks = document.getElementById("tl-ticks");
  let html = "";
  const span = state.T_END - state.T_START;
  const pos = ts => ((ts - state.T_START) / span * 100).toFixed(3);

  // по дню
  const d0 = new Date(state.T_START);
  for (let i = 0; i <= 31; i++) {
    const dt = new Date(d0.getTime() + i * 24 * H);
    if (dt.getTime() > state.T_END) break;
    html += `<div class="tick" style="left:${pos(dt.getTime())}%"></div>`;
  }
  // дождливые дни
  const rainDays = new Set();
  for (const w of state.weather) if (w.precip > 0) rainDays.add(new Date(w.ms).toDateString());
  for (const key of rainDays) {
    const dt = new Date(key);
    html += `<div class="tick tick-rain" style="left:${pos(dt.getTime())}%" title="жаңбыр"></div>`;
  }
  // major инциденты
  for (const m of state.calendar.major_incidents) {
    const ts = Date.parse(m.ts);
    if (ts >= state.T_START && ts <= state.T_END)
      html += `<div class="tick tick-major" style="left:${pos(ts)}%" title="${m.kind} · ${m.object_id}"></div>`;
  }
  ticks.innerHTML = html;
  document.getElementById("tl-stat").textContent =
    `${Math.max(1, Math.round((state.T_END - state.T_START) / 86400e3))} күн · ${state.events.length} оқиға жадта`;

  // даты снизу: динамически (после сдвига = реальные даты; клик = симуляция дня)
  document.querySelectorAll(".tl-dates span").forEach((sp, i) => {
    const t = i < 5 ? state.T_START + i * 7 * 86400e3 : state.T_END;
    sp.textContent = dmy(t);
    sp.dataset.date = isoPlus5(t).slice(0, 10);
    sp.title = "Симулировать " + dmy(t);
  });
}

/* ───────────────────────── master render ───────────────────────── */

let rafPending = false;
function setNowT(ms, mode) {
  state.nowT = Math.max(state.T_START, Math.min(ms, state.frontier));
  if (mode) state.mode = mode;
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false;
    renderTopbar();
    renderMap();
    renderFeed();
    renderNow();
    renderKPI();
    const span = state.frontier - state.T_START;
    document.getElementById("tl-slider").value = Math.round((state.nowT - state.T_START) / span * 10000);
    document.getElementById("tl-progress").style.width =
      Math.round((state.nowT - state.T_START) / (state.T_END - state.T_START) * 100) + "%";
  });
}

/* ───────────────────────── boot ───────────────────────── */

async function boot() {
  document.getElementById("brand-logo").innerHTML = logoSvg("brand");
  await loadAll();
  initMap();
  buildTimeline();
  buildTeam();

  document.getElementById("tl-slider").addEventListener("input", e => {
    const v = +e.target.value;
    const span = state.frontier - state.T_START;
    const t = state.T_START + v / 10000 * span;
    if (Math.abs(t - state.frontier) < 30e3) return; // хвост слайдера = сейчас
    document.getElementById("btn-live").hidden = false;
    setNowT(t, "REPLAY");
  });
  document.getElementById("btn-live").addEventListener("click", goNow);

  // лента: клик по инциденту → история
  document.getElementById("feed").addEventListener("click", e => {
    const g = e.target.closest(".evg[data-inc]");
    if (g) openStory(g.dataset.inc);
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeStory(); });

  // URL: ?t=2026-11-05T11:40:00 · ?story=INC-2144
  const p = new URLSearchParams(location.search);
  if (p.get("t") && p.get("t") !== "live") {
    let t = Date.parse(p.get("t"));
    if (isNaN(t)) t = Date.parse(p.get("t") + "+05:00");
    if (!isNaN(t)) {
      document.getElementById("btn-live").hidden = false;
      setNowT(t, "REPLAY");
    } else setNowT(state.T_END, "LIVE");
  } else {
    setNowT(state.T_END, "LIVE");
  }
  startLive();
  if (p.get("story")) setTimeout(() => openStory(p.get("story")), 400);

  setTimeout(() => { state.map.resize(); renderMap(); }, 300);
}

boot().catch(err => {
  document.body.innerHTML = `<pre style="color:#ff3b5c;padding:40px;font-family:monospace">${err.stack}</pre>`;
  console.error(err);
});
