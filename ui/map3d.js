/* Outer Heaven · first real-geography 3D map of central Kyzylorda. */
"use strict";

const MAP3D = { incidentMarkers: new Map(), vehicleMarkers: new Map(), priorityMarkers: [], loaded: false, errors: [] };
const emptyFeatures = () => ({ type: "FeatureCollection", features: [] });
const BUILDING_SATELLITE = ["match", ["get", "facade"],
  "plaster", "#d0c1b1", "cream", "#ded3b9", "sand", "#bca182",
  "brick", "#9b6452", "concrete", "#a9adab", "#b8a794"];
const BUILDING_SCHEMATIC = ["match", ["get", "facade"],
  "brick", "#8d5846", "concrete", "#8e6655", "#a77450"];
const roadWidth = extra => ["interpolate", ["linear"], ["zoom"],
  12, ["match", ["get", "class"], ["primary", "secondary"], 2 + extra, "tertiary", 1.5 + extra, 1 + extra],
  16, ["match", ["get", "class"], "primary", 19 + extra, "secondary", 17 + extra,
    "tertiary", 12 + extra, "residential", 8 + extra, 5 + extra],
  18, ["match", ["get", "class"], "primary", 52 + extra, "secondary", 44 + extra,
    "tertiary", 32 + extra, "residential", 21 + extra, 13 + extra]];
const ROAD_WIDTH = roadWidth(0);
const CURB_WIDTH = roadWidth(2.5);
const OBJECT_COLOR = ["match", ["get", "type"],
  "park", "#3aa655", "green_zone", "#3aa655", "square", "#2f9fd8",
  "market", "#f2a50c", "school", "#5b7bd5", "substation", "#e08a0c",
  "canal", "#2f9fd8", "fountain", "#2f9fd8", "#9fb2c1"];
const WINDOWED_BUILDINGS = ["any",
  ["in", ["get", "type"], ["literal", ["apartments", "dormitory", "office", "school", "university", "hospital", "commercial", "government", "college"]]],
  [">=", ["get", "height"], 8]];

function mapMarker(html, className) {
  const element = document.createElement("div");
  element.className = className;
  element.innerHTML = html;
  return element;
}

function apartmentFacadeTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#b9b0a4";
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = "#9e9387";
  for (let y = 0; y < 64; y += 16) ctx.fillRect(0, y, 64, 2);
  for (let y = 5; y < 64; y += 16) {
    for (let x = 6; x < 64; x += 17) {
      ctx.fillStyle = "#eee5d2";
      ctx.fillRect(x - 1, y - 1, 11, 10);
      ctx.fillStyle = "#34434b";
      ctx.fillRect(x, y, 9, 8);
      ctx.fillStyle = "#7d969e";
      ctx.fillRect(x + 1, y + 1, 2, 5);
    }
  }
  return ctx.getImageData(0, 0, 64, 64);
}

function initMap() {
  const mapParams = new URLSearchParams(location.search);
  const requestedZoom = Number(mapParams.get("mapZoom"));
  const requestedLat = Number(mapParams.get("mapLat"));
  const requestedLng = Number(mapParams.get("mapLng"));
  let satellite = mapParams.get("view") !== "schematic";
  document.getElementById("map").classList.toggle("satellite-view", satellite);
  document.getElementById("map-style-toggle").textContent = satellite ? "КАРТА" : "СПУТНИК";
  const map = new maplibregl.Map({
    container: "map",
    style: {
      version: 8,
      sources: {
        osm: {
          type: "raster",
          tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
          tileSize: 256,
          attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
          maxzoom: 19,
        },
        satellite: {
          type: "raster",
          tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
          tileSize: 256,
          attribution: 'Imagery © <a href="https://www.esri.com/">Esri</a>, Maxar, Earthstar Geographics, GIS User Community',
          maxzoom: 17,
        },
      },
      layers: [
        { id: "city-ground", type: "raster", source: "osm", layout: { visibility: satellite ? "none" : "visible" } },
        { id: "satellite-ground", type: "raster", source: "satellite", layout: { visibility: satellite ? "visible" : "none" } },
      ],
    },
    center: [Number.isFinite(requestedLng) && requestedLng ? requestedLng : 65.50115,
      Number.isFinite(requestedLat) && requestedLat ? requestedLat : 44.84505],
    zoom: Number.isFinite(requestedZoom) && requestedZoom ? requestedZoom : 17.3,
    pitch: 62,
    bearing: -18,
    minZoom: 11,
    maxZoom: 19,
    maxPitch: 75,
    antialias: true,
    attributionControl: false,
  });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
  map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-left");

  map.once("style.load", () => {
    map.addImage("apartment-facade", apartmentFacadeTexture());
    map.addSource("streets", { type: "geojson", data: "../data/geo/streets.geojson" });
    map.addLayer({
      id: "road-curbs", type: "line", source: "streets", minzoom: 14,
      paint: { "line-color": satellite ? "#928f88" : "#777673", "line-width": CURB_WIDTH, "line-opacity": 0.8 },
    });
    map.addLayer({
      id: "road-asphalt", type: "line", source: "streets", minzoom: 14,
      paint: {
        "line-color": satellite ? ["match", ["get", "surface"], ["dirt", "ground", "gravel", "sand"], "#655b4a", "#2d3135"]
          : ["match", ["get", "surface"], ["dirt", "ground", "gravel", "sand"], "#aaa292", "#c6c7c9"],
        "line-width": ROAD_WIDTH, "line-opacity": 0.86,
      },
    });
    map.addLayer({
      id: "road-centrelines", type: "line", source: "streets", minzoom: 16,
      filter: ["in", ["get", "class"], ["literal", ["primary", "secondary", "tertiary"]]],
      paint: { "line-color": satellite ? "#c8b99d" : "#716956", "line-opacity": 0.65,
        "line-width": ["interpolate", ["linear"], ["zoom"], 16, 0.7, 18, 1.6], "line-dasharray": [4, 5] },
    });
    map.addSource("buildings", { type: "geojson", data: "../data/geo/buildings.geojson", promoteId: "osm_id" });
    map.addLayer({
      id: "city-buildings",
      type: "fill-extrusion",
      source: "buildings",
      minzoom: 12,
      filter: ["!", WINDOWED_BUILDINGS],
      paint: {
        "fill-extrusion-color": satellite ? BUILDING_SATELLITE : BUILDING_SCHEMATIC,
        "fill-extrusion-height": ["get", "height"],
        "fill-extrusion-base": ["get", "min_height"],
        "fill-extrusion-opacity": 0.9,
        "fill-extrusion-vertical-gradient": true,
      },
    });
    map.addLayer({
      id: "city-apartments", type: "fill-extrusion", source: "buildings", minzoom: 12,
      filter: WINDOWED_BUILDINGS,
      paint: {
        "fill-extrusion-pattern": "apartment-facade",
        "fill-extrusion-height": ["get", "height"],
        "fill-extrusion-base": ["get", "min_height"],
        "fill-extrusion-opacity": .98,
      },
    });
    map.addLayer({
      id: "city-apartment-roofs", type: "fill-extrusion", source: "buildings", minzoom: 12,
      filter: WINDOWED_BUILDINGS,
      paint: {
        "fill-extrusion-color": "#b4ada1",
        "fill-extrusion-base": ["get", "height"],
        "fill-extrusion-height": ["+", ["get", "height"], 0.18],
        "fill-extrusion-opacity": 1,
      },
    });
    map.addLayer({
      id: "city-flat-roofs", type: "fill-extrusion", source: "buildings", minzoom: 12,
      filter: ["all", ["!", WINDOWED_BUILDINGS], ["==", ["get", "roof_model"], "flat"]],
      paint: {
        "fill-extrusion-color": ["match", ["get", "roof_tone"],
          "rust", "#79574a", "green", "#526154", "blue", "#536675", "steel", "#6a7171", "#686766"],
        "fill-extrusion-base": ["get", "height"],
        "fill-extrusion-height": ["+", ["get", "height"], .14],
        "fill-extrusion-opacity": 1,
      },
    });
    map.addSource("city-objects", {
      type: "geojson",
      data: {
        type: "FeatureCollection",
        features: state.objects.filter(o => Number.isFinite(o.lat) && Number.isFinite(o.lng)).map(o => ({
          type: "Feature",
          properties: { id: o.id, name: o.name, type: o.type },
          geometry: { type: "Point", coordinates: [o.lng, o.lat] },
        })),
      },
    });
    map.addLayer({
      id: "city-objects-glow", type: "circle", source: "city-objects",
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 3, 13, 5, 16, 10, 18, 14],
        "circle-color": OBJECT_COLOR,
        "circle-opacity": ["interpolate", ["linear"], ["zoom"], 11, .07, 13, .12, 16, .2, 18, .24],
        "circle-blur": .7,
      },
    });
    map.addLayer({
      id: "city-objects-core", type: "circle", source: "city-objects",
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 1.4, 13, 2.5, 16, 4.5, 18, 6],
        "circle-color": OBJECT_COLOR,
        "circle-opacity": ["interpolate", ["linear"], ["zoom"], 11, .35, 13, .55, 16, .9, 18, 1],
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 11, .5, 13, .75, 16, 1.4, 18, 1.6],
        "circle-stroke-opacity": .95,
      },
    });
    const priority = state.objects.filter(o => ["park", "square", "market"].includes(o.type) &&
      Number.isFinite(o.lat) && Number.isFinite(o.lng));
    const categoryCount = { park: 0, square: 0, market: 0 };
    for (const object of priority) {
      const number = ++categoryCount[object.type];
      const element = document.createElement("div");
      element.className = `city-node city-node-${object.type}${number % 5 === 1 ? " city-node-featured" : ""}`;
      element.title = `${object.name} · ${object.type}`;
      const label = document.createElement("span");
      label.className = "city-node-label";
      label.textContent = `${object.type === "park" ? "PK" : object.type === "square" ? "SQ" : "MK"}-${String(number).padStart(2, "0")}`;
      element.appendChild(label);
      element.addEventListener("click", event => {
        event.stopPropagation();
        map.flyTo({ center: [object.lng, object.lat], zoom: 17.2, pitch: 62, duration: 800 });
      });
      MAP3D.priorityMarkers.push(new maplibregl.Marker({ element, anchor: "center" })
        .setLngLat([object.lng, object.lat]).addTo(map));
    }
    const showOverviewNodes = () => {
      const visible = map.getZoom() < 16.5;
      for (const marker of MAP3D.priorityMarkers)
        marker.getElement().style.display = visible ? "block" : "none";
    };
    map.on("zoom", showOverviewNodes);
    showOverviewNodes();
    map.addSource("vehicle-trails", { type: "geojson", data: emptyFeatures() });
    map.addLayer({
      id: "vehicle-trails", type: "line", source: "vehicle-trails",
      paint: { "line-color": "#1287e8", "line-width": 2, "line-opacity": 0.65, "line-dasharray": [2, 2] },
    });
    map.addSource("street-furniture", { type: "geojson", data: "../data/geo/street_furniture.geojson" });
    map.addLayer({
      id: "signal-halos", type: "circle", source: "street-furniture", minzoom: 16,
      filter: ["==", ["get", "kind"], "traffic_signals"],
      paint: {
        "circle-color": "#ffb020", "circle-radius": ["interpolate", ["linear"], ["zoom"], 16, 2, 18, 5],
        "circle-opacity": .65, "circle-blur": .35,
        "circle-stroke-color": "#ffe4a3", "circle-stroke-width": .6, "circle-stroke-opacity": .5,
      },
    });
    if (typeof createCityObjectsLayer === "function" && window.THREE) {
      map.addLayer(createCityObjectsLayer(map));
    }
    MAP3D.loaded = true;
    renderMap();
  });
  document.getElementById("map-style-toggle").addEventListener("click", () => {
    satellite = !satellite;
    document.getElementById("map").classList.toggle("satellite-view", satellite);
    document.getElementById("map-style-toggle").textContent = satellite ? "КАРТА" : "СПУТНИК";
    map.setLayoutProperty("city-ground", "visibility", satellite ? "none" : "visible");
    map.setLayoutProperty("satellite-ground", "visibility", satellite ? "visible" : "none");
    map.setPaintProperty("road-curbs", "line-color", satellite ? "#928f88" : "#777673");
    map.setPaintProperty("road-asphalt", "line-color", satellite ?
      ["match", ["get", "surface"], ["dirt", "ground", "gravel", "sand"], "#655b4a", "#2d3135"] :
      ["match", ["get", "surface"], ["dirt", "ground", "gravel", "sand"], "#aaa292", "#c6c7c9"]);
    map.setPaintProperty("road-centrelines", "line-color", satellite ? "#c8b99d" : "#716956");
    map.setPaintProperty("city-buildings", "fill-extrusion-color", satellite ? BUILDING_SATELLITE : BUILDING_SCHEMATIC);
  });
  let streetView = false;
  document.getElementById("map-view-toggle").addEventListener("click", () => {
    streetView = !streetView;
    document.getElementById("map-view-toggle").textContent = streetView ? "ОБЗОР" : "УЛИЦА";
    map.easeTo({ zoom: streetView ? 18 : 17.3, pitch: streetView ? 68 : 62, duration: 700 });
  });
  map.on("sourcedata", event => {
    if (event.sourceId === "buildings" && map.isSourceLoaded("buildings")) {
      const cityLayer = window.ohCity3DLayer;
      document.getElementById("map-mode").textContent = cityLayer?.roofs
        ? `3D · 21 619 ШАТЫР · ${cityLayer.signals.length} СВЕТОФОР`
        : "3D · 23 726 OSM ҒИМАРАТТАР";
    }
  });
  map.on("error", event => {
    MAP3D.errors.push(String(event.error?.message || event.error || event));
    console.error("3D map:", event.error || event);
    if (event.sourceId === "buildings") document.getElementById("map-mode").textContent = "3D · ДЕРЕК ҚАТЕСІ";
  });

  const geo = () => {
    const c = map.getCenter();
    const s = 44.813, n = 44.884, w = 65.462, e = 65.548;
    const col = String.fromCharCode(65 + Math.max(0, Math.min(4, Math.floor((c.lng - w) / (e - w) * 5))));
    const row = 1 + Math.max(0, Math.min(4, Math.floor((c.lat - s) / (n - s) * 5)));
    document.getElementById("geo-sector").textContent = `SEKTOR ${col}-${row}`;
    document.getElementById("geo-coords").textContent = `${c.lat.toFixed(4)}°N ${c.lng.toFixed(4)}°E`;
    document.getElementById("geo-zoom").textContent = `Z-${map.getZoom().toFixed(1)} · ${Math.round(map.getPitch())}°`;
  };
  map.on("move", geo);
  geo();
  state.map = map;
}

function renderMap() {
  if (!state.map) return;
  const T = state.nowT;
  const wantedIncidents = new Set();
  const from = T - 6 * H;
  for (const inc of state.incidents.values()) {
    if (inc.first_ms < from || inc.first_ms > T || !Number.isFinite(inc.lat) || !Number.isFinite(inc.lng)) continue;
    const resolved = inc.verify_ms != null && inc.verify_ms <= T;
    const key = `${inc.id}:${resolved ? "ok" : inc.sev}`;
    wantedIncidents.add(key);
    if (!MAP3D.incidentMarkers.has(key)) {
      const html = resolved ? '<div class="inc-resolved"></div>' :
        `<div class="inc-ping" style="color:${inc.sev === "crit" ? "var(--red)" : "var(--amber)"}"></div>`;
      const element = mapMarker(html, "obj-marker map3d-incident");
      element.addEventListener("click", event => { event.stopPropagation(); openStory(inc.id); });
      const marker = new maplibregl.Marker({ element, anchor: "center" })
        .setLngLat([inc.lng, inc.lat]).addTo(state.map);
      MAP3D.incidentMarkers.set(key, marker);
    }
  }
  for (const [key, marker] of MAP3D.incidentMarkers) {
    if (!wantedIncidents.has(key)) { marker.remove(); MAP3D.incidentMarkers.delete(key); }
  }

  const wantedVehicles = new Set();
  const trails = [];
  for (const v of state.vehicles) {
    if (window.SIREN && SIREN.owned.has(v.id)) continue;
    const moves = state.vehMoves.get(v.id);
    if (!moves || !moves.length) continue;
    const lastIdx = lowerBound(moves, T + 1) - 1;
    if (lastIdx < 0) continue;
    const last = moves[lastIdx];
    if (last.ms < T - 15 * 60e3) continue;
    let lat = last.lat, lng = last.lng;
    const next = moves[lastIdx + 1];
    if (next && next.ms - last.ms < 10 * 60e3 && T > last.ms) {
      const f = (T - last.ms) / (next.ms - last.ms);
      lat += (next.lat - last.lat) * f;
      lng += (next.lng - last.lng) * f;
    }
    wantedVehicles.add(v.id);
    let marker = MAP3D.vehicleMarkers.get(v.id);
    if (!marker) {
      const element = mapMarker(`<div class="veh-dot"></div><div class="veh-label">${v.callsign}</div>`, "obj-marker map3d-vehicle");
      marker = new maplibregl.Marker({ element, anchor: "center" })
        .setLngLat([lng, lat]).addTo(state.map);
      MAP3D.vehicleMarkers.set(v.id, marker);
    }
    marker.setLngLat([lng, lat]);
    const trail = moves.filter(m => m.ms > T - 10 * 60e3 && m.ms <= T);
    if (trail.length > 1) trails.push({
      type: "Feature", properties: {},
      geometry: { type: "LineString", coordinates: trail.map(m => [m.lng, m.lat]) },
    });
  }
  for (const [key, marker] of MAP3D.vehicleMarkers) {
    if (!wantedVehicles.has(key)) { marker.remove(); MAP3D.vehicleMarkers.delete(key); }
  }
  if (MAP3D.loaded) state.map.getSource("vehicle-trails").setData({ type: "FeatureCollection", features: trails });
}
