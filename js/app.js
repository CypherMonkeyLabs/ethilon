import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { Sky } from "three/addons/objects/Sky.js";
import { applyRoofPeel, buildCampus, makeMaterials } from "./campus.js";
import { resolveWalk } from "./collision.js";
import { bomCsv, computeBom, formatInr, formatUsd, assertSchemaCoverage } from "./budget.js";
import { buildLife, updateLife } from "./life.js";
import { assetUrl } from "./units.js";
import { campusScore, scoreRoom, swapPreview } from "./vastu.js";

const $ = (id) => document.getElementById(id);
const viewport = $("viewport");

const state = {
  program: null,
  mode: "ORBIT",
  tab: null,
  drawer: false,
  roofPeel: 0,
  sun: 0.42,
  preset: "full-plus-phase-2",
  method: "peb",
  currency: "INR",
  selectedRoom: null,
  inspect: null,
  trailerPaused: false,
  trailerT: 0,
  keys: {},
  yaw: Math.PI,
  pitch: 0,
  walk: { x: -52, z: -48 },
  joy: { x: 0, y: 0 },
  measure: [],
  cad: false,
  vastu: false,
  history: [],
  future: [],
  placed: [],
};

const mats = makeMaterials();
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xeaf7ff, 160, 420);
scene.background = new THREE.Color(0xd8f1ff);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.shadowMap.enabled = false;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.28;
renderer.setClearColor(0xd8f1ff, 1);
viewport.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(50, 1, 0.08, 500);
camera.position.set(78, 62, 86);

const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true;
orbit.maxPolarAngle = Math.PI * 0.495;
orbit.target.set(0, 2, 0);

const transform = new TransformControls(camera, renderer.domElement);
transform.setSize(0.8);
const gizmo = transform.getHelper();
gizmo.visible = false;
transform.addEventListener("dragging-changed", (e) => {
  orbit.enabled = !e.value && state.mode === "ORBIT";
});

const hemi = new THREE.HemisphereLight(0xfff8ea, 0xd8f0b8, 1.35);
const ambient = new THREE.AmbientLight(0xfff6ea, 0.55);
scene.add(ambient);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff4d2, 2.8);
sun.shadow.intensity = 0.38;
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 2;
sun.shadow.camera.far = 220;
sun.shadow.camera.left = -90;
sun.shadow.camera.right = 90;
sun.shadow.camera.top = 90;
sun.shadow.camera.bottom = -90;
scene.add(sun, sun.target);

const sky = new Sky();
sky.scale.setScalar(450);
scene.add(sky);
const skyUniforms = sky.material.uniforms;
skyUniforms.mieCoefficient.value = 0.004;
skyUniforms.rayleigh.value = 1.4;
skyUniforms.cloudCoverage.value = 0.28;

const pmrem = new THREE.PMREMGenerator(renderer);
let campus;
let life;
const placedGroup = new THREE.Group();
scene.add(placedGroup);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPoint = new THREE.Vector3();
const clock = new THREE.Timer();

const CHAPTERS = [
  { title: "Aerial Campus Arrival", kicker: "Chapter 1" },
  { title: "Gatehouse, 30 ft Roads & EV Parking", kicker: "Chapter 2" },
  { title: "Pool Terrace & Central Courtyard", kicker: "Chapter 3" },
  { title: "Badminton Hall & 7-Court Arena", kicker: "Chapter 4" },
  { title: "Glass Gym, TT & Café", kicker: "Chapter 5" },
  { title: "Golden-Hour Overview", kicker: "Chapter 6" },
];

function trailerCurve() {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(90, 70, 95),
    new THREE.Vector3(-40, 18, -70),
    new THREE.Vector3(-48, 8, -40),
    new THREE.Vector3(20, 10, 42),
    new THREE.Vector3(-8, 9, -8),
    new THREE.Vector3(28, 8, -18),
    new THREE.Vector3(8, 7, -28),
    new THREE.Vector3(70, 48, 70),
  ]);
}

function lookCurve() {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 4, 0),
    new THREE.Vector3(-50, 2, -50),
    new THREE.Vector3(-40, 2, -30),
    new THREE.Vector3(30, 2, 40),
    new THREE.Vector3(-6, 3, -10),
    new THREE.Vector3(20, 2, -20),
    new THREE.Vector3(-10, 2, -30),
    new THREE.Vector3(0, 6, 0),
  ]);
}

function toast(msg) {
  const el = $("toast");
  el.hidden = false;
  el.textContent = msg;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => {
    el.hidden = true;
  }, 2200);
}

function setSun(v) {
  state.sun = v;
  const hour = 6 + v * 13;
  const t = (hour - 6) / 13;
  const elev = Math.sin(Math.max(0.08, Math.min(1, t)) * Math.PI);
  const az = t * Math.PI - 0.2;
  sun.position.set(Math.cos(az) * 80, 10 + elev * 70, Math.sin(az) * 60);
  sun.target.position.set(0, 0, 0);
  const warm = hour < 8 || hour > 17;
  sun.color.set(warm ? 0xffd2a1 : 0xfff4d6);
  sun.intensity = 0.7 + elev * 1.9;
  hemi.intensity = 0.5 + elev * 0.5;
  skyUniforms.sunPosition.value.copy(sun.position);
  const dusk = hour < 7.2 || hour > 18.2;
  renderer.toneMappingExposure = dusk ? 1.12 : 1.3;
  scene.fog.color.set(dusk ? 0xffe4cc : 0xd8f0ff);
  skyUniforms.rayleigh.value = dusk ? 2.4 : 1.35;
}

function resize() {
  const w = viewport.clientWidth || window.innerWidth;
  const h = viewport.clientHeight || window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
}

function setMode(mode) {
  state.mode = mode;
  orbit.enabled = mode === "ORBIT" || mode === "ISOMETRIC" || mode === "PLAN_2D" || mode === "SECTION";
  $("trailerHud").hidden = mode !== "SPLINE";
  $("drawer").hidden = mode === "WALK" || mode === "SPLINE" || !state.drawer;
  document.body.classList.toggle("walk-mobile", mode === "WALK" && matchMedia("(pointer: coarse)").matches);
  if (mode === "WALK") {
    camera.fov = 68;
    camera.updateProjectionMatrix();
    camera.position.set(state.walk.x, 1.68, state.walk.z);
  } else if (mode === "PLAN_2D") {
    camera.position.set(0, 140, 0.01);
    camera.lookAt(0, 0, 0);
    orbit.target.set(0, 0, 0);
  } else if (mode === "ISOMETRIC") {
    camera.position.set(70, 70, 70);
    orbit.target.set(0, 0, 0);
  } else if (mode === "ORBIT") {
    camera.fov = 50;
    camera.updateProjectionMatrix();
  } else if (mode === "SECTION") {
    camera.position.set(0, 18, 70);
    orbit.target.set(0, 4, 0);
  }
}

function enterRoom(roomId, peel = 0.85) {
  const rec = campus.rooms.get(roomId);
  if (!rec) return;
  state.selectedRoom = roomId;
  const c = rec.center;
  const start = camera.position.clone();
  const end = new THREE.Vector3(c.x - rec.size.w * 0.12, rec.room.kind === "indoor" ? 2.4 : 8.5, c.z + rec.size.d * 0.46);
  const t0 = performance.now();
  state.roofPeel = peel;
  $("roofPeel").value = String(peel);
  applyRoofPeel(campus, peel);
  const step = (now) => {
    const u = Math.min(1, (now - t0) / 900);
    const e = u * u * (3 - 2 * u);
    camera.position.lerpVectors(start, end, e);
    camera.lookAt(c.x, 1.15, c.z - rec.size.d * 0.08);
    orbit.target.set(c.x, 1.15, c.z);
    if (u < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  updatePill(rec.room);
}

function updatePill(room) {
  const vastu = room ? scoreRoom(room) : campusScore(state.program);
  $("roomPill").innerHTML = room
    ? `<b>${room.name}</b>${room.sqft.toLocaleString("en-IN")} sq ft · Vastu ${vastu.total} · ${vastu.quad}`
    : `<b>Campus aerial</b>58,000+ sq ft study · Vastu ${vastu.total}`;
}

function openDrawer(tab) {
  state.tab = tab;
  state.drawer = true;
  const drawer = $("drawer");
  drawer.hidden = state.mode === "WALK" || state.mode === "SPLINE";
  document.querySelectorAll("#dockTabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  if (tab === "rooms") renderRooms();
  else if (tab === "cad") renderCad();
  else if (tab === "vastu") renderVastu();
  else if (tab === "layouts") renderLayouts();
  else if (tab === "budget") renderBudget();
  else if (tab === "walk") {
    setMode("WALK");
    drawer.hidden = true;
  } else if (tab === "trailer") {
    startTrailer();
  }
}

function renderRooms() {
  $("drawer").innerHTML = `<h2>Rooms</h2><p class="muted">Click a room to dolly in and peel the roof.</p><div class="stack">${state.program.rooms
    .map((r) => `<button class="item" data-room="${r.room_id}"><b>${r.name}</b><span>${r.sqft.toLocaleString("en-IN")} sq ft · ${r.zone}</span></button>`)
    .join("")}</div>`;
}

function renderCad() {
  campus.mep.visible = true;
  campus.grid.visible = true;
  state.cad = true;
  $("drawer").innerHTML = `<h2>CAD / MEP</h2>
    <p class="muted">Educational overlays. Verify against local Khammam BOQ.</p>
    <div class="stack">
      <button data-layer="mep" class="on">Electrical / plumbing / HVAC</button>
      <button data-layer="grid" class="on">1×1 ft CAD grid</button>
      <button data-layer="life" class="on">People &amp; cars</button>
      <button id="measureBtn">Measure distance</button>
    </div>
    <h3>Live loads</h3>
    <table>${state.program.rooms
      .filter((r) => r.kind === "indoor")
      .map((r) => `<tr><td>${r.name}</td><td>${r.mep.kw} kW · ${r.mep.amps} A · ${r.mep.lux} lux</td></tr>`)
      .join("")}</table>
    <p class="muted">Transformer 160–220 kVA · Silent DG 125–160 kVA · STP 15–20 KLD · VRF study loads.</p>`;
}

function renderVastu() {
  campus.vastu.visible = true;
  state.vastu = true;
  const score = campusScore(state.program);
  const room = state.program.rooms.find((r) => r.room_id === state.selectedRoom);
  const preview = swapPreview(state.program, "pool-terrace", "mep-utility");
  $("drawer").innerHTML = `<h2>Vastu Śāstra</h2>
    <p><span class="badge ${score.band}">Campus ${score.total}</span></p>
    <p class="muted">Educational overlay. Khammam site-survey caution: bearings and plot corners are unverified.</p>
    <div class="stack">${state.program.vastu.directions
      .map((d) => `<div class="item"><b>${d.id} ${d.iast}</b><span>${d.deva} · ${d.element}</span></div>`)
      .join("")}</div>
    ${room ? `<h3>${room.name}</h3><p><span class="badge ${scoreRoom(room).band}">${scoreRoom(room).total}</span> ${scoreRoom(room).quad}</p>` : ""}
    <button id="swapPreview">1-click Swap Preview · pool ↔ MEP · Δ ${preview.delta}</button>
    <p class="muted">Remedies stay non-destructive: keep Brahmasthāna open, water in NE, kitchen in SE.</p>`;
}

function renderLayouts() {
  $("drawer").innerHTML = `<h2>Layouts &amp; methods</h2>
    <div class="stack">${state.program.presets
      .map((p) => `<button class="item ${p.id === state.preset ? "on" : ""}" data-preset="${p.id}"><b>${p.name}</b><span>${p.months} mo · ${p.blurb}</span></button>`)
      .join("")}</div>
    <h3>Telangana methods</h3>
    <div class="stack">${state.program.methods
      .map((m) => `<button class="item ${m.id === state.method ? "on" : ""}" data-method="${m.id}"><b>${m.name}</b><span>₹${m.low}–₹${m.high}/sq ft · ${m.note}</span></button>`)
      .join("")}</div>
    <h3>Preset comparison</h3>
    <table>${state.program.presets
      .map((p) => {
        const bom = computeBom(state.program, { preset: p.id, method: state.method });
        return `<tr><td>${p.name}</td><td>${formatInr(bom.total)} · ${p.months} mo</td></tr>`;
      })
      .join("")}</table>`;
}

function renderBudget() {
  const bom = computeBom(state.program, state);
  const money = state.currency === "USD" ? formatUsd : formatInr;
  $("drawer").innerHTML = `<h2>Live BOM</h2>
    <p class="muted">${bom.preset.name} · ${bom.method.name} · ${bom.months} months</p>
    <button id="fxToggle">${state.currency}</button>
    <table>${Object.entries(bom.buckets)
      .map(([k, v]) => `<tr><td>${k}</td><td>${money(v)}</td></tr>`)
      .join("")}
      <tr class="total"><td>Study total</td><td>${money(bom.total)}</td></tr></table>
    <div class="row"><button id="exportCsv">CSV</button><button id="exportJson">JSON</button><button id="snapPng">PNG</button></div>
    <p class="muted">${state.program.meta.disclaimer}</p>`;
}

function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
}

function exportBom(kind) {
  const rendered = new Set(campus.rooms.keys());
  const check = assertSchemaCoverage(state.program, rendered);
  if (!check.ok) {
    toast(`Export blocked: missing ${check.missing.join(", ")}`);
    return;
  }
  const bom = computeBom(state.program, state);
  if (kind === "csv") download("ethilon-bom.csv", bomCsv(state.program, bom), "text/csv");
  else download("ethilon-bom.json", JSON.stringify({ program: state.program.meta, bom, rooms: [...rendered] }, null, 2), "application/json");
}

function startTrailer() {
  state.mode = "SPLINE";
  state.trailerPaused = false;
  state.trailerT = 0;
  orbit.enabled = false;
  $("trailerHud").hidden = false;
  $("resumeTour").hidden = true;
  $("drawer").hidden = true;
  setSun(0.42);
}

function pauseTrailer() {
  if (state.mode !== "SPLINE") return;
  state.trailerPaused = true;
  $("resumeTour").hidden = false;
  $("chapterKicker").textContent = "Pause & Explore";
}

function pointerFromEvent(e) {
  const r = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
  pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
}

function pick(e) {
  pointerFromEvent(e);
  raycaster.setFromCamera(pointer, camera);
  if (state.measure.length >= 0 && state.tab === "cad" && state.measuring) {
    if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
      state.measure.push(hitPoint.clone());
      if (state.measure.length === 2) {
        const dist = state.measure[0].distanceTo(state.measure[1]);
        toast(`Measure ${(dist / 0.3048).toFixed(1)} ft`);
        state.measure = [];
        state.measuring = false;
      }
    }
    return;
  }
  const hits = raycaster.intersectObjects(campus.pickables, false);
  if (hits.length) {
    const id = hits[0].object.userData.room_id;
    enterRoom(id);
    return;
  }
  if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
    const xFt = hitPoint.x / 0.3048 + 210;
    const zFt = hitPoint.z / 0.3048 + 190;
    state.inspect = { x: xFt, z: zFt };
    toast(`Cell (${xFt.toFixed(1)}, ${zFt.toFixed(1)}) ft`);
  }
}

function drawMinimap() {
  const c = $("minimap");
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#d9f3b8";
  ctx.fillRect(0, 0, c.width, c.height);
  const sx = c.width / 470;
  const sz = c.height / 450;
  for (const room of state.program.rooms) {
    const x = (room.x + 20) * sx;
    const y = c.height - (room.z + 30 + room.d) * sz;
    ctx.fillStyle = room.kind === "road" ? "#8b919c" : room.kind === "court" ? "#3aa0c8" : room.kind === "wet" ? "#4ec4dc" : room.kind === "landscape" ? "#8fd36e" : "#f0c9a0";
    ctx.fillRect(x, y, Math.max(3, room.w * sx), Math.max(3, room.d * sz));
  }
}

function updatePins() {
  const root = $("pins");
  if (state.mode === "WALK" || state.mode === "SPLINE") {
    root.innerHTML = "";
    return;
  }
  const wanted = ["badminton-hall", "cafe-dining", "pool-terrace", "gym-zone", "watchman-cabin"];
  root.innerHTML = wanted
    .map((id) => {
      const rec = campus.rooms.get(id);
      const v = new THREE.Vector3(rec.center.x, 4, rec.center.z).project(camera);
      const x = (v.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
      if (v.z > 1) return "";
      return `<button data-room="${id}" style="left:${x}px;top:${y}px">${rec.room.name}</button>`;
    })
    .join("");
}

function placeCatalog(kind) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.8), mats.peach);
  mesh.position.set(state.inspect ? (state.inspect.x - 210) * 0.3048 : 0, 0.3, state.inspect ? (state.inspect.z - 190) * 0.3048 : 0);
  mesh.userData.placed = true;
  placedGroup.add(mesh);
  state.placed.push(mesh);
  if (!gizmo.parent) scene.add(gizmo);
  gizmo.visible = true;
  transform.attach(mesh);
  toast(`Placed ${kind}`);
}

async function boot() {
  const res = await fetch(assetUrl("data/campus-program.json"));
  if (!res.ok) throw new Error("campus-program.json missing");
  state.program = await res.json();
  campus = buildCampus(state.program, mats);
  scene.add(campus.root);
  life = buildLife(state.program, scene);
  scene.environment = null;
  void pmrem;
  setSun(state.sun);
  resize();
  drawMinimap();
  updatePill(null);
  $("boot").hidden = true;

  const rendered = new Set(campus.rooms.keys());
  window.__ETHILON__ = {
    state,
    campus,
    renderer,
    scene,
    camera,
    orbit,
    program: state.program,
    renderedIds: [...rendered],
    coverage: assertSchemaCoverage(state.program, rendered),
    drawCalls: () => renderer.info.render.calls,
    enterRoom,
    startTrailer,
    setMode,
    setSun,
    openDrawer,
    applyRoofPeel: (v) => {
      state.roofPeel = v;
      applyRoofPeel(campus, v);
    },
    exportBom,
    swapPreview: () => swapPreview(state.program, "pool-terrace", "mep-utility"),
  };
}

function tick() {
  clock.update();
  const dt = clock.getDelta();
  const t = clock.getElapsed();
  if (life) updateLife(life, t, dt);
  if (campus) {
    campus.waters.forEach((w) => {
      if (w.material.normalMap) {
        w.material.normalMap.offset.x = t * 0.03;
        w.material.normalMap.offset.y = t * 0.02;
      }
    });
    skyUniforms.time.value = t;
  }

  if (state.mode === "SPLINE" && !state.trailerPaused) {
    state.trailerT = Math.min(1, state.trailerT + dt / 36);
    const u = state.trailerT;
    camera.position.copy(trailerCurve().getPoint(u));
    const look = lookCurve().getPoint(u);
    camera.lookAt(look);
    const chapter = Math.min(5, Math.floor(u * 6));
    $("chapterTitle").textContent = CHAPTERS[chapter].title;
    $("chapterKicker").textContent = CHAPTERS[chapter].kicker;
    if (u > 0.92) setSun(0.78);
    if (u >= 1) pauseTrailer();
  }

  if (state.mode === "WALK") {
    const speed = (state.keys.Shift ? 7.2 : 3.6) * dt;
    let dx = 0;
    let dz = 0;
    if (state.keys.KeyW || state.keys.ArrowUp) {
      dx += Math.sin(state.yaw) * speed;
      dz += Math.cos(state.yaw) * speed;
    }
    if (state.keys.KeyS || state.keys.ArrowDown) {
      dx -= Math.sin(state.yaw) * speed;
      dz -= Math.cos(state.yaw) * speed;
    }
    if (state.keys.KeyA || state.keys.ArrowLeft) {
      dx += Math.cos(state.yaw) * speed;
      dz -= Math.sin(state.yaw) * speed;
    }
    if (state.keys.KeyD || state.keys.ArrowRight) {
      dx -= Math.cos(state.yaw) * speed;
      dz += Math.sin(state.yaw) * speed;
    }
    dx += state.joy.x * speed;
    dz += state.joy.y * speed;
    const next = resolveWalk(state.walk.x + dx, state.walk.z + dz, 0.38, campus.walls);
    state.walk.x = next.x;
    state.walk.z = next.z;
    camera.position.set(state.walk.x, 1.68, state.walk.z);
    camera.lookAt(
      state.walk.x + Math.sin(state.yaw),
      1.68 + Math.sin(state.pitch),
      state.walk.z + Math.cos(state.yaw),
    );
  } else if (state.mode !== "SPLINE") {
    orbit.update();
  }

  renderer.render(scene, camera);
  if (campus) updatePins();
  requestAnimationFrame(tick);
}

function bindUi() {
  window.addEventListener("resize", resize);
  $("roofPeel").addEventListener("input", (e) => {
    state.roofPeel = Number(e.target.value);
    applyRoofPeel(campus, state.roofPeel);
  });
  $("sunTime").addEventListener("input", (e) => setSun(Number(e.target.value)));
  $("dockTabs").addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (btn) openDrawer(btn.dataset.tab);
  });
  $("drawer").addEventListener("click", (e) => {
    const roomBtn = e.target.closest("[data-room]");
    if (roomBtn) enterRoom(roomBtn.dataset.room);
    const preset = e.target.closest("[data-preset]");
    if (preset) {
      state.preset = preset.dataset.preset;
      renderLayouts();
    }
    const method = e.target.closest("[data-method]");
    if (method) {
      state.method = method.dataset.method;
      renderLayouts();
    }
    if (e.target.id === "swapPreview") {
      const p = swapPreview(state.program, "pool-terrace", "mep-utility");
      toast(`Swap preview Δ ${p.delta} · ${p.before} → ${p.after}`);
    }
    if (e.target.id === "fxToggle") {
      state.currency = state.currency === "INR" ? "USD" : "INR";
      renderBudget();
    }
    if (e.target.id === "exportCsv") exportBom("csv");
    if (e.target.id === "exportJson") exportBom("json");
    if (e.target.id === "snapPng") {
      const a = document.createElement("a");
      a.href = renderer.domElement.toDataURL("image/png");
      a.download = "ethilon-campus.png";
      a.click();
    }
    if (e.target.id === "measureBtn") state.measuring = true;
    const layer = e.target.closest("[data-layer]");
    if (layer?.dataset.layer === "mep") campus.mep.visible = !campus.mep.visible;
    if (layer?.dataset.layer === "grid") campus.grid.visible = !campus.grid.visible;
    if (layer?.dataset.layer === "life") {
      const vis = !life.parts.torso.visible;
      Object.values(life.parts).forEach((m) => {
        m.visible = vis;
      });
      Object.values(life.carMeshes).forEach((m) => {
        m.visible = vis;
      });
    }
  });
  $("pins").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-room]");
    if (btn) enterRoom(btn.dataset.room);
  });
  $("minimap").addEventListener("click", (e) => {
    const r = e.target.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 470 - 20;
    const z = ((r.height - (e.clientY - r.top)) / r.height) * 450 - 30;
    const room = state.program.rooms.find((rm) => x >= rm.x && x <= rm.x + rm.w && z >= rm.z && z <= rm.z + rm.d);
    if (room) enterRoom(room.room_id);
  });
  $("resumeTour").addEventListener("click", () => {
    state.trailerPaused = false;
    $("resumeTour").hidden = true;
    state.mode = "SPLINE";
  });
  renderer.domElement.addEventListener("pointerdown", (e) => {
    if (state.mode === "SPLINE") pauseTrailer();
    state.look = { x: e.clientX, y: e.clientY, dragged: false };
  });
  renderer.domElement.addEventListener("pointermove", (e) => {
    if (!state.look) return;
    const dx = e.clientX - state.look.x;
    const dy = e.clientY - state.look.y;
    if (Math.hypot(dx, dy) > 3) state.look.dragged = true;
    if (state.mode === "WALK") {
      state.yaw -= dx * 0.005;
      state.pitch = Math.max(-1.1, Math.min(1.1, state.pitch - dy * 0.004));
      state.look.x = e.clientX;
      state.look.y = e.clientY;
    }
  });
  renderer.domElement.addEventListener("pointerup", (e) => {
    if (state.look && !state.look.dragged && state.mode !== "SPLINE") pick(e);
    state.look = null;
  });
  window.addEventListener("keydown", (e) => {
    state.keys[e.code] = true;
    if (e.key === "1") openDrawer("trailer");
    if (e.key === "2") openDrawer("walk");
    if (e.key === "3") openDrawer("rooms");
    if (e.key === "4") openDrawer("cad");
    if (e.key === "5" || e.key === "v" || e.key === "V") openDrawer("vastu");
    if (e.key === "6") openDrawer("layouts");
    if (e.key === "7") openDrawer("budget");
    if (e.key === "m" || e.key === "M") openDrawer("cad");
    if (e.key === "t" || e.key === "T") {
      if (state.mode === "SPLINE") pauseTrailer();
      else startTrailer();
    }
    if (e.key === "h" || e.key === "H") {
      $("drawer").hidden = true;
      state.drawer = false;
    }
    if (e.key === "r" || e.key === "R") transform.setMode("rotate");
  });
  window.addEventListener("keyup", (e) => {
    state.keys[e.code] = false;
  });
  const joy = $("joystick");
  joy.addEventListener("pointerdown", (e) => {
    joy.setPointerCapture(e.pointerId);
  });
  joy.addEventListener("pointermove", (e) => {
    if (!joy.hasPointerCapture(e.pointerId)) return;
    const r = joy.getBoundingClientRect();
    state.joy.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    state.joy.y = -((e.clientY - r.top) / r.height - 0.5) * 2;
  });
  joy.addEventListener("pointerup", () => {
    state.joy.x = 0;
    state.joy.y = 0;
  });
}

bindUi();
boot()
  .then(() => tick())
  .catch((err) => {
    $("boot").textContent = `Could not start campus: ${err.message}`;
    console.error(err);
  });
