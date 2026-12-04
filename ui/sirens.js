/* Outer Heaven · siren-симулятор
   полиция 102 / скорая 103 / пожарные: реальные маршруты по улицам (Dijkstra),
   3D-машины с мигалками на крыше, 2D-маркеры с вращающимся кольцом, дым над огнём.
   Генерирует инциденты (ДТП · отыру · 103 · правонарушение) с полной цепочкой
   действий ядра DeJa Vu в ленте, KPI и панели «активті». */
"use strict";

const SIREN = {
  ready: false,
  units: [],
  owned: new Set(),        // vehicle_id, которых рисует симулятор (не лента)
  scenes: new Map(),       // incId → {marker, el, kind, endT, smoke}
  incN: 0,
  nextIncidentT: 0,
  patrolUnits: [],
  t0: 0,
};
window.SIREN = SIREN;

const SIREN_KINDS = {
  accident: { sev: "crit", units: ["police", "ambulance"], onScene: 140,
    scene: "scene-accident", verify: "соңы: жол ашылды · 1 адам ауруханаға жеткізілді" },
  fire:     { sev: "crit", units: ["fire", "police"], onScene: 220,
    scene: "scene-fire", verify: "соңы: от сөндірілді · ғимарат тексерілді" },
  medical:  { sev: "warn", units: ["ambulance"], onScene: 100,
    scene: "scene-medical", verify: "көмек көрсетілді · пациент ауруханаға жеткізілді" },
  crime:    { sev: "warn", units: ["police"], onScene: 80,
    scene: "scene-crime", verify: "соңы: тәртіп орналы · 2 адам түсіндірілді" },
};
const KIND_WEIGHTS = [["accident", .30], ["fire", .20], ["medical", .28], ["crime", .22]];

/* ───────────────────────── гео: та же система локальных метров, что и city3d ───────────────────────── */

const SIREN_ORIGIN = maplibregl.MercatorCoordinate.fromLngLat([65.505, 44.847], 0);
const SIREN_M2M = SIREN_ORIGIN.meterInMercatorCoordinateUnits();
const toLocalLL = ([lng, lat]) => {
  const p = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], 0);
  return [(p.x - SIREN_ORIGIN.x) / SIREN_M2M, (p.y - SIREN_ORIGIN.y) / SIREN_M2M];
};
const toLngLatLL = ([x, y]) => {
  const p = new maplibregl.MercatorCoordinate(SIREN_ORIGIN.x + x * SIREN_M2M, SIREN_ORIGIN.y + y * SIREN_M2M);
  const ll = p.toLngLat();
  return [ll.lng, ll.lat];
};
const unitLL = u => toLngLatLL(u.pos);

/* ───────────────────────── 3D: модели спецтехники ───────────────────────── */

const SIREN_TEX = {};
function radialTexture(inner, mid) {
  if (SIREN_TEX[inner + mid]) return SIREN_TEX[inner + mid];
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.32, mid);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  SIREN_TEX[inner + mid] = tex;
  return tex;
}
function glowSprite(colorCss) {
  const T = THREE;
  const m = new T.SpriteMaterial({
    map: radialTexture("rgba(255,255,255,0.95)", colorCss),
    transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: .95,
  });
  const s = new T.Sprite(m);
  s.scale.set(7, 7, 1);
  s.visible = false;
  return s;
}

function buildUnit3D(kind) {
  const T = THREE;
  const g = new T.Group();
  const mat = {
    white: new T.MeshLambertMaterial({ color: 0xf2f5f7 }),
    police: new T.MeshLambertMaterial({ color: 0x1a4f9c }),
    red: new T.MeshLambertMaterial({ color: 0xb8342a }),
    fire: new T.MeshLambertMaterial({ color: 0xc0392b }),
    dark: new T.MeshLambertMaterial({ color: 0x263941 }),
    rubber: new T.MeshLambertMaterial({ color: 0x1b1c1f }),
    grey: new T.MeshLambertMaterial({ color: 0x9aa7b5 }),
    lensRed: new T.MeshBasicMaterial({ color: 0xff2f3a }),
    lensBlue: new T.MeshBasicMaterial({ color: 0x2f7bff }),
    lensWhite: new T.MeshBasicMaterial({ color: 0xf5f2e8 }),
    lensOrange: new T.MeshBasicMaterial({ color: 0xffa02f }),
  };
  const box = (w, h, d, m) => new T.Mesh(new T.BoxGeometry(w, h, d), m);
  const wheels = [];
  const addWheels = (L, yOff) => {
    for (const x of [-L * .32, L * .32]) for (const y of [-yOff, yOff]) {
      const w = new T.Mesh(new T.CylinderGeometry(.34, .34, .2, 10), mat.rubber);
      w.position.set(x, y, .34);
      g.add(w);
      wheels.push(w);
    }
  };
  const lightBar = (z, x, lA, lB) => {
    const base = box(1.05, .52, .14, mat.dark);
    base.position.set(x, 0, z);
    g.add(base);
    const a = box(.42, .16, .17, lA);
    a.position.set(x, -.23, z + .12);
    g.add(a);
    const b = box(.42, .16, .17, lB);
    b.position.set(x, .23, z + .12);
    g.add(b);
    return { a, b };
  };

  let glowA, glowB;
  if (kind === "police") {
    const L = 4.4;
    const body = box(L, 1.8, .72, mat.white); body.position.z = .78; g.add(body);
    const cabin = box(2.0, 1.5, .6, mat.dark); cabin.position.set(-.1, 0, 1.42); g.add(cabin);
    const roof = box(1.9, 1.46, .1, mat.white); roof.position.set(-.1, 0, 1.94); g.add(roof);
    for (const y of [-.92, .92]) {
      const stripe = box(L, .2, .05, mat.police);
      stripe.position.set(0, y, .85);
      g.add(stripe);
    }
    lightBar(2.08, .15, mat.lensRed, mat.lensBlue);
    addWheels(L, .95);
    glowA = glowSprite("rgba(255,47,58,0.9)");  glowA.position.set(.15, -.23, 2.6);
    glowB = glowSprite("rgba(47,123,255,0.9)"); glowB.position.set(.15, .23, 2.6);
  } else if (kind === "ambulance") {
    const L = 5.4;
    const van = box(L, 1.9, 1.62, mat.white); van.position.z = 1.35; g.add(van);
    const glass = box(.1, 1.2, 1.05, mat.dark); glass.position.set(L / 2 - .18, 0, 1.55); g.add(glass);
    const stripe = box(L + .02, .06, 1.64, mat.red); stripe.position.z = .72; g.add(stripe);
    for (const y of [-.84, .84]) {
      const h = box(1.0, .07, .34, mat.red); h.position.set(-1.1, y, 1.62); g.add(h);
      const v = box(.34, .07, 1.0, mat.red); v.position.set(-1.1, y, 1.62); g.add(v);
    }
    lightBar(2.42, 1.2, mat.lensRed, mat.lensWhite);
    addWheels(L, .95);
    glowA = glowSprite("rgba(255,47,58,0.9)");  glowA.position.set(1.2, -.23, 2.9);
    glowB = glowSprite("rgba(245,242,232,0.9)"); glowB.position.set(1.2, .23, 2.9);
  } else { // fire
    const cab = box(1.8, 1.9, 1.72, mat.fire); cab.position.set(2.3, 0, 1.35); g.add(cab);
    const glass = box(.1, 1.2, 1.1, mat.dark); glass.position.set(3.18, 0, 1.5); g.add(glass);
    const body = box(4.4, 1.9, 1.72, mat.fire); body.position.set(-.9, 0, 1.35); g.add(body);
    for (const y of [-.88, .88]) {
      const stripe = box(4.42, .22, .06, mat.white);
      stripe.position.set(-.9, y, 1.72);
      g.add(stripe);
    }
    const tank = new T.Mesh(new T.CylinderGeometry(.5, .5, 3.4, 10), mat.grey);
    tank.position.set(-.9, 0, 2.5);
    g.add(tank);
    lightBar(2.42, 2.3, mat.lensRed, mat.lensOrange);
    addWheels(6.4, .95);
    glowA = glowSprite("rgba(255,47,58,0.9)");  glowA.position.set(2.3, -.23, 2.9);
    glowB = glowSprite("rgba(255,160,47,0.9)"); glowB.position.set(2.3, .23, 2.9);
  }
  g.add(glowA, glowB);
  return { group: g, glowA, glowB };
}

function spawnSmoke(targetLL) {
  const layer = window.ohCity3DLayer;
  if (!layer) return null;
  const T = THREE;
  const g = new T.Group();
  const [x, y] = toLocalLL(targetLL);
  g.position.set(x, y, 0);
  const tex = radialTexture("rgba(120,130,140,0.85)", "rgba(90,100,112,0.55)");
  const sprites = [];
  for (let i = 0; i < 5; i++) {
    const m = new T.SpriteMaterial({ map: tex, transparent: true, opacity: .5, depthWrite: false });
    const s = new T.Sprite(m);
    sprites.push(s);
    g.add(s);
  }
  layer.addSiren(g);
  g.userData.sprites = sprites;
  return g;
}

/* ───────────────────────── 2D: маркеры мигалок ───────────────────────── */

const SIREN_LABEL = { police: "полиция", ambulance: "жедел жәрдем", fire: "от сөндіру" };

function makeUnitMarker(u) {
  const el = document.createElement("div");
  el.className = `siren siren-${u.kind}`;
  el.style.display = "none";
  el.innerHTML = `<div class="siren-ring"></div><div class="siren-core"></div>
    <div class="siren-label">${u.callsign} · ${SIREN_LABEL[u.kind]}</div>`;
  const marker = new maplibregl.Marker({ element: el, anchor: "center" })
    .setLngLat(unitLL(u)).addTo(state.map);
  return { el, marker };
}

function makeSceneMarker(kind, incId, targetLL) {
  const el = document.createElement("div");
  el.className = `siren-scene ${SIREN_KINDS[kind].scene}`;
  el.innerHTML = `<div class="sc-ring"></div><div class="sc-ico"></div>`;
  el.addEventListener("click", ev => { ev.stopPropagation(); openStory(incId); });
  const marker = new maplibregl.Marker({ element: el, anchor: "center" })
    .setLngLat(targetLL).addTo(state.map);
  return { el, marker };
}

/* ───────────────────────── движение по путям ───────────────────────── */

function pointAlong(points, dist) {
  let rem = dist;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i][0] - points[i - 1][0];
    const dy = points[i][1] - points[i - 1][1];
    const seg = Math.hypot(dx, dy);
    if (rem <= seg) {
      const f = seg ? rem / seg : 0;
      return { point: [points[i - 1][0] + dx * f, points[i - 1][1] + dy * f], heading: Math.atan2(dy, dx) };
    }
    rem -= seg;
  }
  const n = points.length - 1;
  const dx = points[n][0] - points[n - 1][0];
  const dy = points[n][1] - points[n - 1][1];
  return { point: points[n].slice(), heading: Math.atan2(dy, dx) };
}

function pathBetween(fromLL, toLL) {
  const layer = window.ohCity3DLayer;
  if (layer && layer.roadNodes) {
    const r = layer.findPath(fromLL, toLL);
    if (r) return r;
  }
  const a = toLocalLL(fromLL), b = toLocalLL(toLL);
  return { points: [a, b], length: Math.hypot(b[0] - a[0], b[1] - a[1]) };
}

function dispatchUnit(u, incId, targetLL, cityT, delayMs, onSceneEndT) {
  const fromLL = unitLL(u);
  const r = pathBetween(fromLL, targetLL);
  const speed = Math.min(22, u.speed * 1.15);
  const travelMs = Math.max(12e3, r.length / speed * 1000);
  u.busy = true;
  u.mode = "task";
  u.task = {
    phase: "go", incId,
    startT: cityT + delayMs, travelMs,
    points: r.points, length: r.length,
    onSceneEndT,
    speed,
  };
  return { startT: u.task.startT, travelMs, points: r.points, length: r.length, speed };
}

function freeUnit(kind, targetLL) {
  const tl = toLocalLL(targetLL);
  let best = null, bd = Infinity;
  for (const u of SIREN.units) {
    if (u.kind !== kind || u.busy || SIREN.patrolUnits.includes(u)) continue;
    const d = Math.hypot(u.pos[0] - tl[0], u.pos[1] - tl[1]);
    if (d < bd) { bd = d; best = u; }
  }
  return best;
}

function returnHome(u, cityT) {
  const r = pathBetween(unitLL(u), toLngLatLL(u.home));
  u.task = {
    phase: "return", incId: null,
    startT: cityT, travelMs: Math.max(6e3, r.length / (u.speed * .9) * 1000),
    points: r.points, length: r.length, speed: u.speed * .9,
  };
  u.mode = "return";
}

function nextPatrol(u, cityT) {
  const ang = Math.random() * Math.PI * 2;
  const d = 700 + Math.random() * 900;
  const toLL = toLngLatLL([u.pos[0] + Math.cos(ang) * d, u.pos[1] + Math.sin(ang) * d]);
  const r = pathBetween(unitLL(u), toLL);
  u.task = {
    phase: "patrol", incId: null,
    startT: cityT + 4e3, travelMs: Math.max(20e3, r.length / 10.5 * 1000),
    points: r.points, length: r.length, speed: 10.5,
  };
  u.mode = "patrol";
}

/* ───────────────────────── кадры ───────────────────────── */

function updateUnit(u, cityT, tSec) {
  const live = state.mode === "LIVE";
  const zoom = state.map.getZoom();
  const active = u.mode === "task" || u.mode === "return" || u.mode === "patrol";
  if (u.group) {
    u.group.visible = live && zoom >= 15.0;
    if (u.group.visible) {
      u.group.position.set(u.pos[0], u.pos[1], 0);
      const target = u.heading;
      let delta = target - u.rot;
      while (delta > Math.PI) delta -= 2 * Math.PI;
      while (delta < -Math.PI) delta += 2 * Math.PI;
      u.rot += delta * .12;
      u.group.rotation.z = u.rot;
      const on = live && active;
      const phase = Math.floor(tSec * 3.2) % 2 === 0;
      u.glowA.visible = on && phase;
      u.glowB.visible = on && !phase;
    }
  }
  const show2d = live && zoom < 15.15 && active;
  if ((u.mEl.style.display === "") !== show2d) {
    u.mEl.style.display = show2d ? "" : "none";
  }
  if (u.mMarker) u.mMarker.setLngLat(unitLL(u));

  const task = u.task;
  if (!live || !task) return;
  if (task.phase === "go" || task.phase === "patrol") {
    if (cityT < task.startT) return;
    const t = Math.min(1, (cityT - task.startT) / task.travelMs);
    const p = pointAlong(task.points, t * task.length);
    u.pos = p.point;
    u.heading = p.heading;
    if (t >= 1) {
      if (task.phase === "patrol") {
        u.task = { phase: "wait", startT: cityT, travelMs: 30e3 + Math.random() * 50e3,
          points: [u.pos], length: 0, incId: null, speed: 0 };
        u.mode = "patrol";
      } else {
        task.phase = "onscene";
        u.mode = "onscene";
      }
    }
  } else if (task.phase === "wait") {
    if (cityT - task.startT >= task.travelMs) nextPatrol(u, cityT);
  } else if (task.phase === "onscene") {
    if (cityT >= task.onSceneEndT) returnHome(u, cityT);
  } else if (task.phase === "return") {
    if (cityT < task.startT) return;
    const t = Math.min(1, (cityT - task.startT) / task.travelMs);
    const p = pointAlong(task.points, t * task.length);
    u.pos = p.point;
    u.heading = p.heading;
    if (t >= 1) {
      u.task = null;
      u.busy = false;
      u.mode = SIREN.patrolUnits.includes(u) ? "idle" : "idle";
      if (SIREN.patrolUnits.includes(u)) nextPatrol(u, cityT + 10e3);
    }
  }
}

function updateScenes(cityT, tSec) {
  for (const [incId, sc] of SIREN.scenes) {
    if (sc.smoke && window.ohCity3DLayer) {
      for (let i = 0; i < sc.smoke.userData.sprites.length; i++) {
        const s = sc.smoke.userData.sprites[i];
        const t = (tSec * .22 + i / 5) % 1;
        s.position.set(Math.sin(t * 5 + i) * (1 + t * 2.2), Math.cos(t * 4 + i * 2) * (1 + t * 2.2), 3 + t * 15);
        const sc2 = 3 + t * 10;
        s.scale.set(sc2, sc2, 1);
        s.material.opacity = (1 - t) * .5;
      }
    }
    if (state.mode === "LIVE" && cityT > sc.endT) {
      sc.marker.remove();
      if (sc.smoke && window.ohCity3DLayer) window.ohCity3DLayer.removeSiren(sc.smoke);
      SIREN.scenes.delete(incId);
    }
  }
}

/* ───────────────────────── события ───────────────────────── */

function emit(e) {
  e.id = livId();
  ingestEvent(e);
  state.events.push(e);
}

function pickTarget(kind) {
  const pool = {
    accident: "road_section",
    fire: ["market", "square", "school"],
    medical: "road_section",
    crime: ["square", "market"],
  }[kind];
  const list = state.objects.filter(o =>
    (Array.isArray(pool) ? pool.includes(o.type) : o.type === pool) &&
    Number.isFinite(o.lat) && Number.isFinite(o.lng));
  return list[Math.floor(Math.random() * list.length)];
}

const MED_COMPLAINTS = ["әлсіздік", "жуық", "бас ауруы", "қысу", "жоқ"];
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

function spawnIncident(kind, cityT) {
  const K = SIREN_KINDS[kind];
  const target = pickTarget(kind);
  if (!target) return;
  const incId = `INC-S${++SIREN.incN}`;
  const t0 = cityT;
  const a = (dt, e) => emit({
    ...e, ms: t0 + dt, incident_id: incId,
    object_id: target.id, lat: target.lat, lng: target.lng,
    ts: isoPlus5(t0 + dt),
  });

  let callSummary;
  switch (kind) {
    case "accident": callSummary = `ДТП · 2 авто · ${target.name}`; break;
    case "fire":     callSummary = `Отыру · ${target.name}`; break;
    case "medical":  callSummary = `103: ${pick(MED_COMPLAINTS)} · ${target.name}`; break;
    case "crime":    callSummary = `102: дауыс · ${target.name}`; break;
  }
  a(0, {
    source: kind === "accident" && Math.random() < .5 ? "CITIZEN" : (kind === "medical" ? "103" : "102"),
    type: kind === "medical" ? "call_103" : "call_102",
    severity: K.sev,
    summary: callSummary,
  });
  a(25e3, {
    source: "AGENT-DIAG", type: "decide", severity: K.sev,
    summary: `${callSummary.split("·")[0].trim()} · ${K.sev === "crit" ? "жоғары" : "орта"} → ${K.units.length} бригад${K.units.length > 1 ? "а" : ""}`,
  });

  const targetLL = [target.lng, target.lat];
  let maxArrive = 0;
  K.units.forEach((kindU, i) => {
    const u = freeUnit(kindU, targetLL);
    if (!u) return;
    const dist = Math.hypot(u.pos[0] - toLocalLL(targetLL)[0], u.pos[1] - toLocalLL(targetLL)[1]);
    const r = dispatchUnit(u, incId, targetLL, t0, 60e3 + i * 8e3, 0);
    const arriveT = r.startT + r.travelMs;
    maxArrive = Math.max(maxArrive, arriveT);
    a(45e3 + i * 8e3, {
      source: "AGENT-DISP", type: "dispatch", vehicle_id: u.id,
      summary: `${u.callsign} → ${kmf(dist / 1000)} км · ETA ${Math.max(1, Math.ceil(r.travelMs / 60e3))} мин`,
    });
    const nMoves = Math.max(2, Math.round(r.travelMs / 15e3));
    for (let m = 1; m <= nMoves; m++) {
      const f = m / (nMoves + 1);
      const p = pointAlong(r.points, f * r.length);
      const ll = toLngLatLL(p.point);
      const remKm = Math.max(0, (1 - f) * r.length / 1000);
      a(r.startT - t0 + f * r.travelMs, {
        source: u.callsign, type: "move", vehicle_id: u.id,
        lat: +ll[1].toFixed(6), lng: +ll[0].toFixed(6),
        summary: `${u.callsign}: ${kmf(remKm)} км · ${Math.round(r.speed * 3.6)} км/сағ`,
      });
    }
  });
  if (!maxArrive) return;

  const onSceneEndT = maxArrive + K.onScene * 1000;
  for (const u of SIREN.units) {
    if (u.task && u.task.incId === incId && u.task.phase === "go") u.task.onSceneEndT = onSceneEndT;
  }
  a(onSceneEndT - t0 + 15e3, { source: "AGENT-CTRL", type: "verify", summary: K.verify });
  const saved = 6000 + Math.round(Math.random() * 36000);
  a(onSceneEndT - t0 + 30e3, {
    source: "AGENT-ECON", type: "report",
    summary: `жауап ${Math.max(1, Math.round((onSceneEndT - t0) / 60e3))} мин · үнем ₮${fmtKzt(saved)}`,
    payload: { response_min: Math.max(1, Math.round((onSceneEndT - t0) / 60e3)), tonnage_t: 0, saved_kzt: saved },
  });

  const sm = makeSceneMarker(kind, incId, targetLL);
  SIREN.scenes.set(incId, {
    marker: sm.marker, el: sm.el, kind,
    endT: onSceneEndT + 8e3,
    smoke: kind === "fire" ? spawnSmoke(targetLL) : null,
  });
}

function pickWeighted(pairs) {
  let r = Math.random();
  for (const [k, w] of pairs) { r -= w; if (r <= 0) return k; }
  return pairs[pairs.length - 1][0];
}

/* ───────────────────────── запуск ───────────────────────── */

function frame() {
  if (!SIREN.ready) return;
  const tSec = performance.now() / 1000;
  const cityT = state.mode === "LIVE" ? state.frontier : state.nowT;
  for (const u of SIREN.units) updateUnit(u, cityT, tSec);
  updateScenes(cityT, tSec);
  if (state.mode === "LIVE" && cityT >= SIREN.nextIncidentT && SIREN.scenes.size < 3) {
    spawnIncident(pickWeighted(KIND_WEIGHTS), cityT);
    SIREN.nextIncidentT = cityT + 70e3 + Math.random() * 70e3;
  }
}

function startLoop() {
  // Позиции детерминированы от городского времени, поэтому двойной драйв
  // безопасен: rAF — плавность в браузере, interval — гарантия хода, когда
  // rAF подавлен (headless, фоновая вкладка).
  setInterval(frame, 100);
  (function raf() { frame(); requestAnimationFrame(raf); })();
}

function initUnits() {
  const make = (v, kind) => {
    const homeLL = [+v.home_lng, +v.home_lat];
    const built = buildUnit3D(kind);
    const u = {
      id: v.id, callsign: v.callsign, kind,
      speed: (+v.speed_kmh || 55) / 3.6,
      home: toLocalLL(homeLL),
      pos: toLocalLL(homeLL),
      heading: 0, rot: 0,
      mode: "idle", task: null, busy: false,
      group: built.group, glowA: built.glowA, glowB: built.glowB,
      mEl: null, mMarker: null,
    };
    const m = makeUnitMarker(u);
    u.mEl = m.el;
    u.mMarker = m.marker;
    u.group.position.set(u.pos[0], u.pos[1], 0);
    u.group.visible = false;
    if (window.ohCity3DLayer) window.ohCity3DLayer.addSiren(u.group);
    SIREN.units.push(u);
    if (v.id) SIREN.owned.add(v.id);
  };
  for (const v of state.vehicles.filter(v => v.type === "police_102")) make(v, "police");
  for (const v of state.vehicles.filter(v => v.type === "ambulance_103")) make(v, "ambulance");
  // пожарные расчёты — виртуальные, на тех же базах
  for (const [i, home] of [[44.845740, 65.479550], [44.852356, 65.529676]].entries()) {
    make({ id: null, callsign: `ПОЖ-0${i + 1}`, speed_kmh: 60, home_lat: home[0], home_lng: home[1] }, "fire");
  }
  SIREN.patrolUnits = SIREN.units.filter(u => u.kind === "police").slice(0, 2);
}

function sirenStart() {
  if (SIREN.ready) return;
  const layer = window.ohCity3DLayer;
  if (!state.events.length || !state.map || !layer || !state.vehicles.length) {
    setTimeout(sirenStart, 300);
    return;
  }
  SIREN.ready = true;
  SIREN.t0 = state.T_END;
  initUnits();
  for (const u of SIREN.patrolUnits) nextPatrol(u, state.T_END + 10e3);
  SIREN.nextIncidentT = state.T_END + 22e3;
  startLoop();
}

sirenStart();
