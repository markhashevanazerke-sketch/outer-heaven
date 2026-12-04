/* Detailed local 3D roofs, cars and mapped traffic lights for Outer Heaven. */
"use strict";

function createCityObjectsLayer(map) {
  const THREE3D = window.THREE;
  const origin = maplibregl.MercatorCoordinate.fromLngLat([65.505, 44.847], 0);
  const metersToMap = origin.meterInMercatorCoordinateUnits();
  const toLocal = (lng, lat) => {
    const point = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], 0);
    return [(point.x - origin.x) / metersToMap, (point.y - origin.y) / metersToMap];
  };
  const roofTones = {
    slate: 0x59646b, rust: 0x905d4b, green: 0x53685a,
    blue: 0x566d7f, steel: 0x737b7d,
  };
  const carColors = [0xd8d5ca, 0x84919d, 0xa5afb6, 0x8a4b46, 0xc5a967, 0x536d80];
  const roadKinds = new Set(["primary", "secondary", "tertiary", "residential"]);

  function unitGable() {
    const verts = [];
    const tri = (a, b, c) => verts.push(...a, ...b, ...c);
    const a = [-.5, -.5, 0], b = [.5, -.5, 0];
    const c = [-.5, .5, 0], d = [.5, .5, 0];
    const e = [-.5, 0, 1], f = [.5, 0, 1];
    tri(a, b, f); tri(a, f, e);
    tri(c, e, f); tri(c, f, d);
    tri(a, e, c); tri(b, d, f);
    const geometry = new THREE3D.BufferGeometry();
    geometry.setAttribute("position", new THREE3D.Float32BufferAttribute(verts, 3));
    geometry.computeVertexNormals();
    return geometry;
  }

  const shared = {
    body: new THREE3D.BoxGeometry(4.15, 1.78, .66),
    cabin: new THREE3D.BoxGeometry(2.16, 1.49, .6),
    wheel: new THREE3D.CylinderGeometry(.34, .34, .19, 10),
    lamp: new THREE3D.BoxGeometry(.1, .36, .18),
    roof: new THREE3D.BoxGeometry(2.05, 1.52, .08),
    windshield: new THREE3D.BoxGeometry(.08, 1.27, .38),
    cargo: new THREE3D.BoxGeometry(2.7, 1.75, 1.35),
    pole: new THREE3D.CylinderGeometry(.065, .075, 4.2, 7),
    head: new THREE3D.BoxGeometry(.65, .42, 1.45),
    lens: new THREE3D.SphereGeometry(.16, 8, 6),
  };
  const darkGlass = new THREE3D.MeshLambertMaterial({ color: 0x263941 });
  const rubber = new THREE3D.MeshLambertMaterial({ color: 0x1b1c1f });
  const headlights = new THREE3D.MeshBasicMaterial({ color: 0xf5edd3 });
  const taillights = new THREE3D.MeshBasicMaterial({ color: 0xa52322 });
  const poleMaterial = new THREE3D.MeshLambertMaterial({ color: 0x838987 });
  const signalCase = new THREE3D.MeshLambertMaterial({ color: 0x1d2527 });
  const signalOff = new THREE3D.MeshBasicMaterial({ color: 0x303638 });
  const signalOn = [0xe23a2d, 0xe4ad2b, 0x36d06f].map(color => new THREE3D.MeshBasicMaterial({ color }));

  function createCar(color, index) {
    const group = new THREE3D.Group();
    const paint = new THREE3D.MeshLambertMaterial({ color });
    const kind = index % 13 === 0 ? "truck" : index % 5 === 0 ? "minibus" : "sedan";
    const length = kind === "sedan" ? 4.15 : 5.2;
    const body = new THREE3D.Mesh(shared.body, paint);
    body.scale.x = length / 4.15;
    body.scale.z = kind === "sedan" ? 1 : 1.27;
    body.position.z = .75;
    group.add(body);
    const cabin = new THREE3D.Mesh(shared.cabin, darkGlass);
    cabin.scale.x = kind === "minibus" ? 1.65 : kind === "truck" ? .75 : 1;
    cabin.scale.z = kind === "sedan" ? 1 : 1.2;
    cabin.position.set(kind === "truck" ? 1.2 : -.15, 0, kind === "sedan" ? 1.35 : 1.48);
    group.add(cabin);
    const roof = new THREE3D.Mesh(shared.roof, paint);
    roof.scale.x = cabin.scale.x;
    roof.position.set(cabin.position.x, 0, kind === "sedan" ? 1.7 : 1.9);
    group.add(roof);
    const windshield = new THREE3D.Mesh(shared.windshield, darkGlass);
    windshield.position.set(cabin.position.x + 1.1 * cabin.scale.x, 0, kind === "sedan" ? 1.38 : 1.51);
    group.add(windshield);
    if (kind === "truck") {
      const cargo = new THREE3D.Mesh(shared.cargo, paint);
      cargo.position.set(-1.05, 0, 1.52);
      group.add(cargo);
    }
    group.userData.wheels = [];
    for (const x of [-length * .32, length * .32]) for (const y of [-.9, .9]) {
      const wheel = new THREE3D.Mesh(shared.wheel, rubber);
      wheel.position.set(x, y, .34);
      group.add(wheel);
      group.userData.wheels.push(wheel);
    }
    for (const y of [-.57, .57]) {
      const front = new THREE3D.Mesh(shared.lamp, headlights);
      front.position.set(length / 2 + .05, y, .87);
      group.add(front);
      const rear = new THREE3D.Mesh(shared.lamp, taillights);
      rear.position.set(-length / 2 - .05, y, .86);
      group.add(rear);
    }
    group.userData.kind = kind;
    return group;
  }

  function createSignal(feature) {
    const group = new THREE3D.Group();
    const pole = new THREE3D.Mesh(shared.pole, poleMaterial);
    pole.position.z = 2.1;
    pole.rotation.x = Math.PI / 2;
    // CylinderGeometry's axis is Y; rotate it so the pole rises on Z.
    group.add(pole);
    const head = new THREE3D.Mesh(shared.head, signalCase);
    head.position.set(.28, 0, 3.75);
    group.add(head);
    const bulbs = [];
    for (let i = 0; i < 3; i++) {
      const z = 4.18 - i * .43;
      const off = new THREE3D.Mesh(shared.lens, signalOff);
      off.position.set(.28, -.23, z);
      group.add(off);
      const on = new THREE3D.Mesh(shared.lens, signalOn[i]);
      on.position.set(.28, -.26, z);
      group.add(on);
      bulbs.push(on);
    }
    const [x, y] = toLocal(...feature.geometry.coordinates);
    group.position.set(x, y, 0);
    group.rotation.z = (feature.id % 8) * Math.PI / 4;
    group.userData.bulbs = bulbs;
    group.userData.phase = feature.id % 22;
    return group;
  }

  function buildRoadGraph(features) {
    const nodes = new Map(), edges = [];
    const key = p => `${p[0].toFixed(6)},${p[1].toFixed(6)}`;
    for (const feature of features) {
      if (!roadKinds.has(feature.properties.class)) continue;
      const coords = feature.geometry.coordinates;
      for (let i = 1; i < coords.length; i++) {
        const a = coords[i - 1], b = coords[i];
        const from = toLocal(...a), to = toLocal(...b);
        const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
        if (length < 1.5) continue;
        const start = key(a), end = key(b);
        for (const [fromKey, toKey, p, q, direction] of
          [[start, end, from, to, 1], [end, start, to, from, -1]]) {
          const edge = { fromKey, toKey, from: p, to: q, length,
            kind: feature.properties.class, way: feature.properties.osm_id, direction,
            midX: (p[0] + q[0]) / 2, midY: (p[1] + q[1]) / 2 };
          if (!nodes.has(fromKey)) nodes.set(fromKey, []);
          nodes.get(fromKey).push(edge);
          edges.push(edge);
        }
      }
    }
    return { nodes, edges };
  }

  // Dijkstra по дорожному графу; возвращает цепочку точек [x,y] от aKey до bKey (включительно) или null.
  function dijkstraPoints(nodes, aKey, bKey) {
    const dist = new Map([[aKey, 0]]);
    const prev = new Map();
    const heap = [[0, aKey]];
    const up = i => { while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const down = i => { for (;;) { let l = 2 * i + 1, r = l + 1, m = i;
      if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
      if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
      if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } };
    while (heap.length) {
      const [d, u] = heap[0];
      const last = heap.pop();
      if (heap.length) { heap[0] = last; down(0); }
      if (u === bKey) break;
      if (d > (dist.get(u) ?? Infinity)) continue;
      for (const e of nodes.get(u) || []) {
        const nd = d + e.length;
        if (nd < (dist.get(e.toKey) ?? Infinity)) {
          dist.set(e.toKey, nd);
          prev.set(e.toKey, u);
          heap.push([nd, e.toKey]);
          up(heap.length - 1);
        }
      }
    }
    if (!dist.has(bKey)) return null;
    const pts = [];
    let cur = bKey;
    while (cur !== aKey) {
      const from = prev.get(cur);
      if (from == null) return null;
      const e = (nodes.get(cur) || []).find(x => x.toKey === cur && x.fromKey === from);
      if (!e) return null;
      pts.unshift(e.from);
      cur = from;
    }
    return pts;
  }

  function nextRoad(car, nodes) {
    const current = car.userData.edge;
    const all = nodes.get(current.toKey) || [];
    const choices = all.filter(edge => edge.toKey !== current.fromKey);
    if (!choices.length) return all.find(edge => edge.toKey === current.fromKey) || null;
    const dx = (current.to[0] - current.from[0]) / current.length;
    const dy = (current.to[1] - current.from[1]) / current.length;
    let best = null, bestScore = -Infinity;
    for (const edge of choices) {
      const dot = dx * (edge.to[0] - edge.from[0]) / edge.length +
        dy * (edge.to[1] - edge.from[1]) / edge.length;
      const variation = (Math.random() - .5) * .55;
      const score = dot * .75 + (edge.kind === current.kind ? .12 : 0) + variation;
      if (score > bestScore) { bestScore = score; best = edge; }
    }
    return best;
  }

  function moveCar(car, elapsed, lightTime, nodes) {
    let distance = Math.min(.45, elapsed) * car.userData.speed;
    let travelled = 0;
    for (let step = 0; step < 16 && distance > 0; step++) {
      const edge = car.userData.edge;
      const signal = edge.signal;
      const phase = signal && (Math.floor(lightTime) + signal.userData.phase) % 22;
      const stopLine = signal && phase < 12 ? Math.max(0, edge.length - 5) : edge.length;
      const available = Math.max(0, stopLine - car.userData.progress);
      const advance = Math.min(distance, available);
      car.userData.progress += advance;
      distance -= advance;
      travelled += advance;
      if (car.userData.progress < edge.length - .01) break;
      const next = nextRoad(car, nodes);
      if (!next) break;
      car.userData.edge = next;
      car.userData.progress = 0;
      car.userData.speed = next.kind === "residential" ? 6.5 : 9.5;
    }
    const edge = car.userData.edge;
    const fraction = Math.min(1, car.userData.progress / edge.length);
    const dx = (edge.to[0] - edge.from[0]) / edge.length;
    const dy = (edge.to[1] - edge.from[1]) / edge.length;
    const lane = 1.5;
    const targetX = edge.from[0] + (edge.to[0] - edge.from[0]) * fraction - dy * lane;
    const targetY = edge.from[1] + (edge.to[1] - edge.from[1]) * fraction + dx * lane;
    const targetAngle = Math.atan2(dy, dx);
    if (car.userData.heading == null) {
      car.position.set(targetX, targetY, .12);
      car.userData.heading = targetAngle;
    } else {
      const blend = Math.min(1, elapsed * 8);
      car.position.x += (targetX - car.position.x) * blend;
      car.position.y += (targetY - car.position.y) * blend;
      const delta = Math.atan2(Math.sin(targetAngle - car.userData.heading),
        Math.cos(targetAngle - car.userData.heading));
      car.userData.heading += delta * blend;
    }
    car.rotation.z = car.userData.heading;
    for (const wheel of car.userData.wheels) wheel.rotation.y += travelled / .34;
  }

  const layer = {
    id: "city-objects-3d", type: "custom", renderingMode: "3d",
    onAdd(mapInstance, gl) {
      this.map = mapInstance;
      this.camera = new THREE3D.Camera();
      this.scene = new THREE3D.Scene();
      this.scene.add(new THREE3D.AmbientLight(0xffffff, 1.05));
      const sun = new THREE3D.DirectionalLight(0xffead5, 1.0);
      sun.position.set(-400, -700, 1000);
      this.scene.add(sun);
      this.renderer = new THREE3D.WebGLRenderer({ canvas: mapInstance.getCanvas(), context: gl, antialias: true });
      this.renderer.autoClear = false;
      this.transform = new THREE3D.Matrix4().makeTranslation(origin.x, origin.y, 0)
        .multiply(new THREE3D.Matrix4().makeScale(metersToMap, metersToMap, metersToMap));
      this.roofGeometry = unitGable();
      this.roofMeshes = {};
      for (const [tone, color] of Object.entries(roofTones)) {
        const material = new THREE3D.MeshLambertMaterial({ color, side: THREE3D.DoubleSide });
        const mesh = new THREE3D.InstancedMesh(this.roofGeometry, material, 5000);
        mesh.count = 0;
        mesh.frustumCulled = false;
        this.roofMeshes[tone] = mesh;
        this.scene.add(mesh);
      }
      this.cars = [];
      this.signals = [];
      Promise.all([
        fetch("../data/geo/roofs.json").then(r => r.json()),
        fetch("../data/geo/streets.geojson").then(r => r.json()),
        fetch("../data/geo/street_furniture.geojson").then(r => r.json()),
      ]).then(([roofs, streets, furniture]) => {
        this.roofs = roofs.roofs;
        const { nodes, edges } = buildRoadGraph(streets.features);
        this.roadNodes = nodes;
        const nodePositions = [...nodes.entries()].map(([key, outgoing]) => ({ key, point: outgoing[0].from }));
        this.nodePositions = nodePositions;
        const signalNodes = new Map();
        for (const feature of furniture.features) {
          if (feature.properties.kind !== "traffic_signals") continue;
          const signal = createSignal(feature);
          this.scene.add(signal);
          this.signals.push(signal);
          const element = document.createElement("div");
          element.className = "traffic-signal-marker";
          element.dataset.phase = "red";
          element.innerHTML = '<span class="signal-head"><i></i><i></i><i></i></span><span class="signal-stem"></span>';
          signal.userData.marker = new maplibregl.Marker({ element, anchor: "bottom" })
            .setLngLat(feature.geometry.coordinates).addTo(mapInstance);
          let nearest = null, bestDistance = 26;
          for (const node of nodePositions) {
            const distance = Math.hypot(node.point[0] - signal.position.x, node.point[1] - signal.position.y);
            if (distance < bestDistance) { bestDistance = distance; nearest = node.key; }
          }
          if (nearest) signalNodes.set(nearest, signal);
        }
        for (const edge of edges) edge.signal = signalNodes.get(edge.toKey);
        const cameraPoint = toLocal(65.50115, 44.84505);
        const distanceToCamera = edge => Math.hypot(edge.midX - cameraPoint[0], edge.midY - cameraPoint[1]);
        const cityEdges = edges.filter(edge => edge.length > 4 && distanceToCamera(edge) < 3300);
        const nearbyEdges = cityEdges.filter(edge => distanceToCamera(edge) < 320);
        const focalEdges = cityEdges.filter(edge => edge.kind === "tertiary" && distanceToCamera(edge) < 180);
        const seedCar = (edge, index) => {
          const car = createCar(carColors[index % carColors.length], index);
          car.userData.edge = edge;
          car.userData.progress = edge.length * ((index * .271) % 1);
          car.userData.speed = edge.kind === "residential" ? 6.5 : 9.5;
          car.userData.seed = index;
          moveCar(car, 0, state.nowT / 1000, nodes);
          this.scene.add(car);
          this.cars.push(car);
        };
        for (let i = 0; i < 118 && cityEdges.length; i++)
          seedCar(cityEdges[(i * 137 + 17) % cityEdges.length], i);
        for (let i = 0; i < 32 && nearbyEdges.length; i++)
          seedCar(nearbyEdges[(i * 11 + 7) % nearbyEdges.length], i + 118);
        for (let i = 0; i < 18 && focalEdges.length; i++)
          seedCar(focalEdges[Math.floor(i * focalEdges.length / 18)], i + 150);
        this.onZoom();
        this.refreshRoofs();
        document.getElementById("map-mode").textContent =
          `3D · ${this.roofs.length.toLocaleString("ru-RU")} ШАТЫР · ${this.signals.length} СВЕТОФОР`;
        mapInstance.triggerRepaint();
      }).catch(error => {
        console.error("City objects:", error);
        document.getElementById("map-mode").textContent = "3D · МОДЕЛЬДЕР ЖҮКТЕЛМЕДІ";
      });
      this.onMoveEnd = () => this.refreshRoofs();
      mapInstance.on("moveend", this.onMoveEnd);
      this.onZoom = () => {
        const showSignals = mapInstance.getZoom() >= 16.8;
        for (const signal of this.signals)
          signal.userData.marker?.getElement().style.setProperty("display", showSignals ? "flex" : "none");
      };
      mapInstance.on("zoom", this.onZoom);
      this.onZoom();
    },
    refreshRoofs() {
      if (!this.roofs) return;
      const bounds = this.map.getBounds();
      const c = this.map.getCenter();
      const margin = .003;
      const visible = this.roofs.filter(roof => roof.c[0] >= bounds.getWest() - margin &&
        roof.c[0] <= bounds.getEast() + margin && roof.c[1] >= bounds.getSouth() - margin &&
        roof.c[1] <= bounds.getNorth() + margin);
      visible.sort((a, b) => ((a.c[0] - c.lng) ** 2 + (a.c[1] - c.lat) ** 2) -
        ((b.c[0] - c.lng) ** 2 + (b.c[1] - c.lat) ** 2));
      const counts = Object.fromEntries(Object.keys(roofTones).map(tone => [tone, 0]));
      const helper = new THREE3D.Object3D();
      for (const roof of visible.slice(0, 8500)) {
        const tone = this.roofMeshes[roof.tone] ? roof.tone : "slate";
        const index = counts[tone];
        if (index >= 5000) continue;
        const [x, y] = toLocal(...roof.c);
        helper.position.set(x, y, roof.z);
        helper.rotation.set(0, 0, -roof.a);
        helper.scale.set(roof.l * 1.035, roof.w * 1.06, roof.h);
        helper.updateMatrix();
        this.roofMeshes[tone].setMatrixAt(index, helper.matrix);
        counts[tone]++;
      }
      for (const [tone, mesh] of Object.entries(this.roofMeshes)) {
        mesh.count = counts[tone];
        mesh.instanceMatrix.needsUpdate = true;
      }
      this.map.triggerRepaint();
    },
    render(gl, options) {
      this.renderCalls = (this.renderCalls || 0) + 1;
      if (this.renderCalls % 30 === 0) {
        try {
          const vis = this.cars.filter(c => c.visible).length;
          let nearRing = 0, frozen = 0;
          const tNow = performance.now();
          for (const c of this.cars) {
            if (Math.hypot(c.position.x, c.position.y) < 160) nearRing++;
            if (c.userData._dbgT === tNow) frozen++;
            c.userData._dbgT = tNow;
          }
          document.documentElement.dataset.city3d = JSON.stringify({
            rc: this.renderCalls, cars: this.cars.length, vis, nearRing, z: this.map ? this.map.getZoom() : null,
          });
        } catch { /* debug */ }
      }
      const args = options || gl;
      this.lastInputKeys = args && typeof args === "object" ? Object.keys(args).slice(0, 12) : [];
      const zoom = this.map.getZoom();
      if (zoom < 14.5) return;
      const projection = args.defaultProjectionData?.mainMatrix || args.modelViewProjectionMatrix || args;
      this.lastProjectionLength = projection?.length;
      if (!projection || projection.length !== 16) return;
      this.camera.projectionMatrix.fromArray(projection).multiply(this.transform);
      this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
      const frameTime = performance.now();
      const elapsed = this.lastFrameTime == null ? 0 : (frameTime - this.lastFrameTime) / 1000;
      this.lastFrameTime = frameTime;
      const t = state.mode === "LIVE" ? state.nowT / 1000 + (frameTime % 1000) / 1000 : state.nowT / 1000;
      for (const car of this.cars) {
        moveCar(car, elapsed, t, this.roadNodes);
        car.visible = zoom >= 15.1;
      }
      for (const signal of this.signals) {
        signal.visible = zoom >= 16;
        signal.userData.marker.getElement().style.display = zoom >= 16.8 ? "flex" : "none";
        if (!signal.visible) continue;
        const phase = (Math.floor(t) + signal.userData.phase) % 22;
        const active = phase < 10 ? 0 : phase < 12 ? 1 : 2;
        signal.userData.bulbs.forEach((bulb, index) => { bulb.visible = index === active; });
        signal.userData.marker.getElement().dataset.phase = ["red", "amber", "green"][active];
      }
      for (const mesh of Object.values(this.roofMeshes)) mesh.visible = zoom >= 15.4;
      this.renderer.resetState();
      this.renderer.render(this.scene, this.camera);
      if (!this.repaintScheduled) {
        this.repaintScheduled = true;
        setTimeout(() => {
          this.repaintScheduled = false;
          if (this.map && this.map.getZoom() >= 14.5) this.map.triggerRepaint();
        }, 40);
      }
    },
    onRemove(mapInstance) {
      mapInstance.off("moveend", this.onMoveEnd);
      mapInstance.off("zoom", this.onZoom);
      for (const signal of this.signals) signal.userData.marker?.remove();
      this.renderer.dispose();
      this.map = null;
    },
  };

  // ── siren-симулятор API (sirens.js) ──
  layer.sirenGroups = [];
  layer.addSiren = g => {
    layer.scene.add(g);
    layer.sirenGroups.push(g);
    layer.map?.triggerRepaint();
  };
  layer.removeSiren = g => {
    const i = layer.sirenGroups.indexOf(g);
    if (i >= 0) layer.sirenGroups.splice(i, 1);
    layer.scene.remove(g);
  };
  layer.toLocal = toLocal;
  layer.toLngLat = ([x, y]) => {
    const p = new maplibregl.MercatorCoordinate(origin.x + x * metersToMap, origin.y + y * metersToMap);
    const ll = p.toLngLat();
    return [ll.lng, ll.lat];
  };
  layer.findPath = (fromLL, toLL) => {
    if (!layer.roadNodes) return null;
    const A = toLocal(...fromLL), B = toLocal(...toLL);
    const d0 = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (d0 < 14) return { points: [A, B], length: d0 };
    let na = null, nb = null, da = Infinity, db = Infinity;
    for (const n of layer.nodePositions) {
      const d1 = Math.hypot(n.point[0] - A[0], n.point[1] - A[1]);
      if (d1 < da) { da = d1; na = n; }
      const d2 = Math.hypot(n.point[0] - B[0], n.point[1] - B[1]);
      if (d2 < db) { db = d2; nb = n; }
    }
    if (!na || !nb) return null;
    const raw = na.key === nb.key ? [na.point] : dijkstraPoints(layer.roadNodes, na.key, nb.key);
    if (!raw) return { points: [A, B], length: d0 }; // нет связи → по прямой
    const points = [A, ...raw, B];
    let length = 0;
    for (let i = 1; i < points.length; i++)
      length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    return { points, length };
  };

  window.ohCity3DLayer = layer;
  return layer;
}
