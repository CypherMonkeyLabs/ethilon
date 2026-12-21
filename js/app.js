import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import {
  CATALOG,
  CATALOG_BY_TYPE,
  FACADES,
  LAYERS,
  METHODS,
  PRESETS,
  QUALITY,
  ROOFS,
  kelvinToRgb,
  nextId,
} from "./catalog.js";
import { budgetCsv, computeBudget, formatArea, specSheetHtml } from "./budget.js";
import {
  buildCampus,
  buildFurniture,
  buildMep,
  buildShell,
  makeGrid,
  makeMaterials,
  makeSky,
} from "./builders.js";

const $ = (id) => document.getElementById(id);
const viewport = $("viewport");
const statusEl = $("status");

const state = {
  project: null,
  selectedId: null,
  cameraMode: "orbit",
  renderMode: "pbr",
  tool: "select",
  transformMode: "translate",
  snap: true,
  roofHidden: false,
  section: false,
  explode: false,
  measure: [],
  history: [],
  future: [],
  keys: {},
  look: null,
  yaw: 0,
  pitch: 0,
  walk: { x: 0, z: 8 },
  clayBackup: new Map(),
};

const mats = makeMaterials();
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xfff1dc, 55, 140);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.localClippingEnabled = true;
viewport.appendChild(renderer.domElement);

const persp = new THREE.PerspectiveCamera(50, 1, 0.08, 240);
const ortho = new THREE.OrthographicCamera(-20, 20, 20, -20, 0.08, 240);
let camera = persp;

const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true;
orbit.maxPolarAngle = Math.PI * 0.495;
orbit.target.set(0, 1.2, 0);

const transform = new TransformControls(camera, renderer.domElement);
transform.setSize(0.85);
scene.add(transform.getHelper());
transform.addEventListener("dragging-changed", (e) => {
  orbit.enabled = !e.value && state.cameraMode !== "walk";
});
transform.addEventListener("mouseDown", () => {
  orbit.enabled = false;
});
transform.addEventListener("mouseUp", () => {
  orbit.enabled = state.cameraMode !== "walk";
});
transform.addEventListener("mouseUp", () => {
  const obj = selectedMesh();
  if (!obj) return;
  const item = state.project.objects.find((o) => o.id === state.selectedId);
  if (!item) return;
  pushHistory();
  item.x = obj.position.x;
  item.y = obj.position.y;
  item.z = obj.position.z;
  item.rotY = obj.rotation.y;
  item.sx = obj.scale.x;
  item.sy = obj.scale.y;
  item.sz = obj.scale.z;
  refreshHud();
});

const hemi = new THREE.HemisphereLight(0xfff4dc, 0xc9e7b8, 0.85);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1cc, 2.1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 80;
sun.shadow.camera.left = -30;
sun.shadow.camera.right = 30;
sun.shadow.camera.top = 30;
sun.shadow.camera.bottom = -30;
scene.add(sun);
scene.add(sun.target);

const interiorLights = [];
const sky = makeSky();
scene.add(sky);
const campus = buildCampus(mats);
scene.add(campus);
const grid = makeGrid(40);
scene.add(grid);

const world = {
  shell: null,
  objects: new THREE.Group(),
  mepE: null,
  mepP: null,
  dims: new THREE.Group(),
  clip: new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0),
};
scene.add(world.objects);
scene.add(world.dims);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPoint = new THREE.Vector3();

function cloneProject(src) {
  return JSON.parse(JSON.stringify(src));
}

function defaultProject(presetId = "ethilon") {
  const preset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
  return {
    preset: preset.id,
    width: preset.width,
    depth: preset.depth,
    stories: preset.stories,
    roof: preset.roof,
    facade: preset.facade,
    method: preset.method,
    quality: "standard",
    sunHour: 14,
    kelvin: 4000,
    dimmer: 0.85,
    zones: { living: true, kitchen: true, studio: true, exterior: true },
    layers: Object.fromEntries(LAYERS.map((l) => [l.id, true])),
    objects: preset.objects.map((o) => ({ ...o, id: nextId() })),
  };
}

function pushHistory() {
  state.history.push(cloneProject(state.project));
  if (state.history.length > 60) state.history.shift();
  state.future = [];
}

function selectedMesh() {
  return world.objects.children.find((c) => c.userData.id === state.selectedId) || null;
}

function setStatus(text) {
  statusEl.textContent = text;
}

function applySun() {
  const hour = state.project.sunHour;
  const t = (hour - 6) / 12;
  const elev = Math.sin(Math.max(0.08, Math.min(1, t)) * Math.PI);
  const az = (hour - 6) / 12 * Math.PI - Math.PI * 0.15;
  sun.position.set(Math.cos(az) * 28, 6 + elev * 26, Math.sin(az) * 22);
  sun.target.position.set(0, 0, 0);
  const warm = hour < 8 || hour > 17;
  sun.color.set(warm ? 0xffd2a1 : 0xfff4d6);
  sun.intensity = 0.55 + elev * 1.8;
  hemi.intensity = 0.45 + elev * 0.5;
  const dusk = hour < 7.2 || hour > 18;
  sky.userData.uniforms.top.value.set(dusk ? 0xffc9a8 : 0x8fd4ff);
  sky.userData.uniforms.bottom.value.set(dusk ? 0xffe0c2 : 0xfff1d6);
  scene.fog.color.set(dusk ? 0xffe4cc : 0xfff1dc);
  renderer.toneMappingExposure = dusk ? 0.98 : 1.08;
}

function kelvinColor() {
  const { r, g, b } = kelvinToRgb(state.project.kelvin);
  return new THREE.Color(r, g, b);
}

function zoneFor(item) {
  if (!CATALOG_BY_TYPE[item.type]?.indoor) return "exterior";
  if (["island", "cabinet", "fridge", "range", "sink", "stool"].includes(item.type)) return "kitchen";
  if (["standdesk", "monitor", "chair", "meeting", "desk"].includes(item.type)) return "studio";
  return "living";
}

function rebuildLights() {
  for (const light of interiorLights) scene.remove(light);
  interiorLights.length = 0;
  const color = kelvinColor();
  const dim = state.project.dimmer;
  for (const item of state.project.objects) {
    if (!["recessed", "pendant", "sconce", "cove", "pathlight"].includes(item.type)) continue;
    const zone = zoneFor(item);
    const on = state.project.zones[zone] !== false && state.project.layers.lighting;
    const intensity = on ? dim * (item.type === "pathlight" ? 1.1 : 1.6) : 0;
    const light = new THREE.PointLight(color, intensity, item.type === "pathlight" ? 6 : 8, 2);
    const y = item.type === "pathlight" ? 0.7 : item.type === "sconce" ? 1.7 : state.project.stories * 3.05;
    light.position.set(item.x, y, item.z);
    scene.add(light);
    interiorLights.push(light);
  }
  const fillA = new THREE.PointLight(color, state.project.zones.living ? dim * 0.7 : 0, 14, 2);
  fillA.position.set(-3, 2.6, 1);
  const fillB = new THREE.PointLight(color, state.project.zones.kitchen ? dim * 0.7 : 0, 12, 2);
  fillB.position.set(3.4, 2.6, 1.4);
  scene.add(fillA, fillB);
  interiorLights.push(fillA, fillB);
}

function applyRenderMode(root) {
  root.traverse((child) => {
    if (!child.isMesh) return;
    if (state.renderMode === "pbr") {
      if (child.userData.origMat) {
        child.material = child.userData.origMat;
        child.userData.origMat = null;
      }
      if (child.material) child.material.wireframe = false;
    } else if (state.renderMode === "clay") {
      if (!child.userData.origMat) child.userData.origMat = child.material;
      child.material = mats.stucco;
    } else if (state.renderMode === "wire") {
      if (child.userData.origMat) {
        child.material = child.userData.origMat;
        child.userData.origMat = null;
      }
      child.material = child.material.clone();
      child.material.wireframe = true;
    }
  });
}

function applyLayers() {
  const L = state.project.layers;
  if (world.shell) world.shell.visible = L.structure;
  world.objects.children.forEach((child) => {
    const spec = CATALOG_BY_TYPE[child.userData.type];
    child.visible = spec ? L[spec.layer] !== false : true;
  });
  if (world.mepE) world.mepE.visible = L.electrical;
  if (world.mepP) world.mepP.visible = L.plumbing;
  world.dims.visible = L.dimensions;
  grid.visible = L.dimensions;
}

function rebuildDims() {
  world.dims.clear();
  const { width: w, depth: d, stories } = state.project;
  const h = stories * 3.15;
  const mat = new THREE.LineBasicMaterial({ color: 0xff8a6a });
  const pts = [
    [-w / 2, 0.05, d / 2 + 0.8],
    [w / 2, 0.05, d / 2 + 0.8],
    [w / 2 + 0.8, 0.05, -d / 2],
    [w / 2 + 0.8, 0.05, d / 2],
    [-w / 2 - 0.5, 0, 0],
    [-w / 2 - 0.5, h, 0],
  ];
  const geo = new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(...p)));
  world.dims.add(new THREE.LineSegments(geo, mat));
}

function rebuildWorld() {
  if (world.shell) scene.remove(world.shell);
  if (world.mepE) scene.remove(world.mepE);
  if (world.mepP) scene.remove(world.mepP);
  world.objects.clear();
  transform.detach();

  world.shell = buildShell(state.project, mats);
  scene.add(world.shell);
  world.shell.userData.roof.visible = !state.roofHidden;
  if (state.explode) {
    world.shell.userData.roof.position.y = 1.6;
    world.shell.userData.floors.children.forEach((floor, i) => {
      floor.position.y = i * 1.1;
    });
  }

  for (const item of state.project.objects) {
    const mesh = buildFurniture(item.type, item.variant, mats);
    mesh.position.set(item.x, item.y, item.z);
    mesh.rotation.y = item.rotY;
    mesh.scale.set(item.sx, item.sy, item.sz);
    mesh.userData.id = item.id;
    mesh.userData.type = item.type;
    if (item.type === "solar" && item.variant === "roof") {
      mesh.position.y = state.project.stories * 3.15 + 0.28;
    }
    if (item.type === "recessed" || item.type === "cove") {
      mesh.position.y = state.project.stories * 3.05;
    }
    if (item.type === "pendant") mesh.position.y = state.project.stories * 3.05;
    world.objects.add(mesh);
  }

  const mep = buildMep(state.project, mats);
  world.mepE = mep.electrical;
  world.mepP = mep.plumbing;
  scene.add(world.mepE, world.mepP);
  rebuildDims();
  rebuildLights();
  applyLayers();
  applyRenderMode(scene);
  applySun();
  renderer.clippingPlanes = state.section ? [world.clip] : [];
  if (state.selectedId) {
    const mesh = selectedMesh();
    if (mesh) transform.attach(mesh);
  }
  refreshHud();
}

function refreshHud() {
  const budget = computeBudget(state.project);
  const area = formatArea(state.project.width * state.project.depth * state.project.stories);
  $("areaReadout").textContent = `${area.sqft} sq ft · ${area.m2} m²`;
  $("budgetTotal").textContent = `₹${(budget.total / 100000).toFixed(2)} lakh`;
  $("loadReadout").textContent = `${budget.load.watts} W · ${budget.load.amps} A · ${budget.load.circuits} ckts`;
  $("selName").textContent = state.selectedId
    ? CATALOG_BY_TYPE[state.project.objects.find((o) => o.id === state.selectedId)?.type]?.name || "Object"
    : "Nothing selected";
  renderBudget(budget);
  renderInspector();
}

function money(n) {
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

function renderBudget(budget) {
  $("budgetBody").innerHTML = `
    <p class="muted">${budget.method.label} · ${budget.quality.label} · ~${budget.timeline} months · energy ${budget.method.energy}</p>
    <table>${Object.entries(budget.groups)
      .map(([k, v]) => `<tr><td>${k}</td><td>${money(v)}</td></tr>`)
      .join("")}
      <tr><td>Contingency 10%</td><td>${money(budget.contingency)}</td></tr>
      <tr class="total"><td>Study total</td><td>${money(budget.total)}</td></tr>
    </table>
    <p class="muted">Illustrative lab figures for learning, not a commercial quote.</p>
    <div class="row wrap">
      <button data-export="csv">CSV</button>
      <button data-export="json">JSON</button>
      <button data-export="print">Spec sheet</button>
    </div>`;
}

function renderInspector() {
  const item = state.project.objects.find((o) => o.id === state.selectedId);
  if (!item) {
    $("inspectBody").innerHTML = `<p class="muted">Click a piece in the model, or place from the catalog.</p>`;
    return;
  }
  const spec = CATALOG_BY_TYPE[item.type];
  $("inspectBody").innerHTML = `
    <p><b>${spec.name}</b> · ${item.variant}</p>
    <p class="muted">${item.x.toFixed(2)}, ${item.z.toFixed(2)} m</p>
    <div class="row wrap">
      <button data-act="dup">Duplicate</button>
      <button data-act="swap">Swap variant</button>
      <button data-act="del">Delete</button>
    </div>`;
}

function setCameraMode(mode) {
  state.cameraMode = mode;
  document.querySelectorAll("[data-cam]").forEach((b) => b.classList.toggle("on", b.dataset.cam === mode));
  transform.camera = camera;
  orbit.enabled = mode === "orbit" || mode === "iso" || mode === "plan";
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  const aspect = w / Math.max(1, h);

  switch (mode) {
    case "orbit":
      camera = persp;
      persp.fov = 50;
      persp.aspect = aspect;
      persp.updateProjectionMatrix();
      persp.position.set(17.5, 10.5, 18.5);
      orbit.object = persp;
      orbit.target.set(2.2, 1.1, 2.4);
      orbit.enableRotate = true;
      break;
    case "walk":
      camera = persp;
      persp.fov = 68;
      persp.updateProjectionMatrix();
      state.walk = { x: 0, z: state.project.depth / 2 + 3 };
      state.yaw = Math.PI;
      state.pitch = 0;
      orbit.enabled = false;
      transform.detach();
      break;
    case "plan":
      camera = ortho;
      ortho.left = -18 * aspect;
      ortho.right = 18 * aspect;
      ortho.top = 18;
      ortho.bottom = -18;
      ortho.position.set(0, 40, 0.01);
      ortho.up.set(0, 0, -1);
      ortho.lookAt(0, 0, 0);
      ortho.updateProjectionMatrix();
      orbit.object = ortho;
      orbit.target.set(0, 0, 0);
      orbit.enableRotate = false;
      break;
    case "iso":
      camera = ortho;
      ortho.left = -16 * aspect;
      ortho.right = 16 * aspect;
      ortho.top = 16;
      ortho.bottom = -16;
      ortho.up.set(0, 1, 0);
      ortho.position.set(18, 18, 18);
      ortho.lookAt(0, 0, 0);
      ortho.updateProjectionMatrix();
      orbit.object = ortho;
      orbit.target.set(0, 1, 0);
      orbit.enableRotate = true;
      break;
    case "section":
      camera = persp;
      persp.aspect = aspect;
      persp.updateProjectionMatrix();
      persp.position.set(16, 8, 14);
      orbit.object = persp;
      orbit.target.set(0, 1.2, 0);
      orbit.enableRotate = true;
      state.section = true;
      renderer.clippingPlanes = [world.clip];
      break;
    default: {
      const _never = mode;
      void _never;
    }
  }
  if (mode !== "section") {
    state.section = false;
    renderer.clippingPlanes = [];
  }
  if (mode !== "plan") ortho.up.set(0, 1, 0);
  transform.camera = camera;
  orbit.update();
}

function resize() {
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  renderer.setSize(w, h, false);
  persp.aspect = w / Math.max(1, h);
  persp.updateProjectionMatrix();
  if (camera.isOrthographicCamera) {
    const aspect = w / Math.max(1, h);
    const s = state.cameraMode === "plan" ? 18 : 16;
    ortho.left = -s * aspect;
    ortho.right = s * aspect;
    ortho.top = s;
    ortho.bottom = -s;
    ortho.updateProjectionMatrix();
  }
}

function pointerFromEvent(e) {
  const r = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
  pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
}

function pick(e) {
  pointerFromEvent(e);
  raycaster.setFromCamera(pointer, camera);
  if (state.tool === "measure") {
    if (raycaster.ray.intersectPlane(ground, hitPoint)) {
      state.measure.push(hitPoint.clone());
      if (state.measure.length === 2) {
        const dist = state.measure[0].distanceTo(state.measure[1]);
        setStatus(`Measure ${dist.toFixed(2)} m · ${(dist * 3.28084).toFixed(2)} ft`);
        $("measureReadout").textContent = `${dist.toFixed(2)} m`;
        state.measure = [];
      } else {
        setStatus("Click the second point to finish the measurement.");
      }
    }
    return;
  }
  if (state.tool === "place" && state.placeType) {
    if (raycaster.ray.intersectPlane(ground, hitPoint)) {
      placeItem(state.placeType, hitPoint.x, hitPoint.z);
    }
    return;
  }
  const hits = raycaster.intersectObjects(world.objects.children, true);
  if (!hits.length) {
    state.selectedId = null;
    transform.detach();
    refreshHud();
    return;
  }
  let obj = hits[0].object;
  while (obj && !obj.userData.id) obj = obj.parent;
  if (!obj) return;
  state.selectedId = obj.userData.id;
  transform.attach(obj);
  transform.setMode(state.transformMode);
  refreshHud();
  setStatus(`Selected ${obj.userData.label || obj.userData.type}`);
}

function placeItem(type, x, z) {
  const spec = CATALOG_BY_TYPE[type];
  if (!spec) return;
  pushHistory();
  const snap = state.snap ? 0.25 : 0;
  const sx = snap ? Math.round(x / snap) * snap : x;
  const sz = snap ? Math.round(z / snap) * snap : z;
  const item = {
    id: nextId(),
    type,
    variant: spec.variants[0],
    x: sx,
    y: 0,
    z: sz,
    rotY: 0,
    sx: 1,
    sy: 1,
    sz: 1,
  };
  state.project.objects.push(item);
  state.selectedId = item.id;
  rebuildWorld();
  setStatus(`Placed ${spec.name}`);
}

function applySnap() {
  if (state.snap) {
    transform.setTranslationSnap(0.25);
    transform.setRotationSnap(THREE.MathUtils.degToRad(15));
    transform.setScaleSnap(0.1);
  } else {
    transform.setTranslationSnap(null);
    transform.setRotationSnap(null);
    transform.setScaleSnap(null);
  }
}

function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 800);
}

function fillUi() {
  $("presetList").innerHTML = PRESETS.map(
    (p) => `<button class="preset ${p.id === state.project.preset ? "on" : ""}" data-preset="${p.id}"><b>${p.name}</b><span>${p.blurb}</span></button>`,
  ).join("");
  const cats = [...new Set(CATALOG.map((c) => c.cat))];
  $("catalog").innerHTML = cats
    .map(
      (cat) => `<h3>${cat}</h3><div class="chips">${CATALOG.filter((c) => c.cat === cat)
        .map((c) => `<button data-place="${c.type}">${c.name}</button>`)
        .join("")}</div>`,
    )
    .join("");
  $("layers").innerHTML = LAYERS.map(
    (l) => `<label class="layer"><input type="checkbox" data-layer="${l.id}" ${state.project.layers[l.id] ? "checked" : ""}> <b>${l.label}</b><span>${l.hint}</span></label>`,
  ).join("");
  $("facade").innerHTML = FACADES.map((f) => `<option value="${f.id}">${f.label}</option>`).join("");
  $("roof").innerHTML = ROOFS.map((f) => `<option value="${f.id}">${f.label}</option>`).join("");
  $("methodList").innerHTML = METHODS.map(
    (m) => `<button class="method ${m.id === state.project.method ? "on" : ""}" data-method="${m.id}"><b>${m.label}</b><span>${m.tradeoff}</span></button>`,
  ).join("");
  $("quality").innerHTML = QUALITY.map((q) => `<option value="${q.id}">${q.label}</option>`).join("");
  syncForm();
}

function syncForm() {
  $("width").value = state.project.width;
  $("depth").value = state.project.depth;
  $("stories").value = String(state.project.stories);
  $("facade").value = state.project.facade;
  $("roof").value = state.project.roof;
  $("quality").value = state.project.quality;
  $("sunHour").value = state.project.sunHour;
  $("kelvin").value = state.project.kelvin;
  $("dimmer").value = state.project.dimmer;
  $("sunLabel").textContent = `${Number(state.project.sunHour).toFixed(1)} h`;
  $("kelvinLabel").textContent = `${state.project.kelvin} K`;
  $("dimLabel").textContent = `${Math.round(state.project.dimmer * 100)}%`;
}

function loadProject(project, record = true) {
  if (record) pushHistory();
  state.project = project;
  state.selectedId = null;
  fillUi();
  rebuildWorld();
}

function bindUi() {
  document.body.addEventListener("click", (e) => {
    const t = e.target.closest("button, [data-place], [data-preset], [data-method], [data-cam], [data-render], [data-tool], [data-xform], [data-act], [data-export], [data-zone]");
    if (!t) return;
    if (t.dataset.preset) {
      loadProject(defaultProject(t.dataset.preset));
      setCameraMode("orbit");
      setStatus(`Loaded ${PRESETS.find((p) => p.id === t.dataset.preset).name}`);
    }
    if (t.dataset.place) {
      state.tool = "place";
      state.placeType = t.dataset.place;
      setStatus(`Click the lot to place ${CATALOG_BY_TYPE[t.dataset.place].name}`);
    }
    if (t.dataset.method) {
      pushHistory();
      state.project.method = t.dataset.method;
      fillUi();
      refreshHud();
    }
    if (t.dataset.cam) setCameraMode(t.dataset.cam);
    if (t.dataset.render) {
      state.renderMode = t.dataset.render;
      document.querySelectorAll("[data-render]").forEach((b) => b.classList.toggle("on", b.dataset.render === state.renderMode));
      rebuildWorld();
    }
    if (t.dataset.tool) {
      state.tool = t.dataset.tool;
      document.querySelectorAll("[data-tool]").forEach((b) => b.classList.toggle("on", b.dataset.tool === state.tool));
    }
    if (t.dataset.xform) {
      state.transformMode = t.dataset.xform;
      transform.setMode(state.transformMode);
      document.querySelectorAll("[data-xform]").forEach((b) => b.classList.toggle("on", b.dataset.xform === state.transformMode));
    }
    if (t.dataset.act === "dup" && state.selectedId) {
      const src = state.project.objects.find((o) => o.id === state.selectedId);
      pushHistory();
      const copy = { ...src, id: nextId(), x: src.x + 0.6, z: src.z + 0.6 };
      state.project.objects.push(copy);
      state.selectedId = copy.id;
      rebuildWorld();
    }
    if (t.dataset.act === "swap" && state.selectedId) {
      const src = state.project.objects.find((o) => o.id === state.selectedId);
      const spec = CATALOG_BY_TYPE[src.type];
      pushHistory();
      const i = spec.variants.indexOf(src.variant);
      src.variant = spec.variants[(i + 1) % spec.variants.length];
      rebuildWorld();
    }
    if (t.dataset.act === "del" && state.selectedId) {
      pushHistory();
      state.project.objects = state.project.objects.filter((o) => o.id !== state.selectedId);
      state.selectedId = null;
      rebuildWorld();
    }
    if (t.dataset.export === "csv") download("ethilon-lab-budget.csv", budgetCsv(state.project, computeBudget(state.project)), "text/csv");
    if (t.dataset.export === "json") download("ethilon-lab-budget.json", JSON.stringify(computeBudget(state.project), null, 2), "application/json");
    if (t.dataset.export === "print") {
      const w = window.open("", "_blank");
      w.document.write(specSheetHtml(state.project, computeBudget(state.project)));
      w.document.close();
      w.print();
    }
    if (t.dataset.zone) {
      state.project.zones[t.dataset.zone] = !state.project.zones[t.dataset.zone];
      t.classList.toggle("on", state.project.zones[t.dataset.zone]);
      rebuildLights();
    }
  });

  $("layers").addEventListener("change", (e) => {
    const id = e.target.dataset.layer;
    if (!id) return;
    state.project.layers[id] = e.target.checked;
    applyLayers();
    rebuildLights();
  });

  ["width", "depth", "stories", "facade", "roof", "quality"].forEach((id) => {
    $(id).addEventListener("change", () => {
      pushHistory();
      state.project.width = Number($("width").value);
      state.project.depth = Number($("depth").value);
      state.project.stories = Number($("stories").value);
      state.project.facade = $("facade").value;
      state.project.roof = $("roof").value;
      state.project.quality = $("quality").value;
      rebuildWorld();
    });
  });

  ["sunHour", "kelvin", "dimmer"].forEach((id) => {
    $(id).addEventListener("input", () => {
      state.project.sunHour = Number($("sunHour").value);
      state.project.kelvin = Number($("kelvin").value);
      state.project.dimmer = Number($("dimmer").value);
      syncForm();
      applySun();
      rebuildLights();
    });
  });

  $("undo").onclick = () => {
    if (!state.history.length) return;
    state.future.push(cloneProject(state.project));
    state.project = state.history.pop();
    fillUi();
    rebuildWorld();
  };
  $("redo").onclick = () => {
    if (!state.future.length) return;
    state.history.push(cloneProject(state.project));
    state.project = state.future.pop();
    fillUi();
    rebuildWorld();
  };
  $("save").onclick = () => download("ethilon-project.json", JSON.stringify(state.project, null, 2), "application/json");
  $("load").onclick = () => $("file").click();
  $("file").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const data = JSON.parse(await file.text());
    loadProject(data);
  };
  $("snapPng").onclick = () => {
    renderer.render(scene, camera);
    const a = document.createElement("a");
    a.href = renderer.domElement.toDataURL("image/png");
    a.download = "ethilon-studio.png";
    a.click();
  };
  $("roofToggle").onclick = () => {
    state.roofHidden = !state.roofHidden;
    $("roofToggle").classList.toggle("on", state.roofHidden);
    rebuildWorld();
  };
  $("explode").onclick = () => {
    state.explode = !state.explode;
    $("explode").classList.toggle("on", state.explode);
    rebuildWorld();
  };
  $("snapToggle").onclick = () => {
    state.snap = !state.snap;
    $("snapToggle").classList.toggle("on", state.snap);
    applySnap();
  };
  $("fit").onclick = () => setCameraMode(state.cameraMode === "walk" ? "orbit" : state.cameraMode);

  renderer.domElement.addEventListener("pointerdown", (e) => {
    if (state.cameraMode === "walk") {
      state.look = [e.clientX, e.clientY];
      renderer.domElement.setPointerCapture(e.pointerId);
      return;
    }
    if (transform.dragging) return;
    state.click = [e.clientX, e.clientY];
  });
  renderer.domElement.addEventListener("pointerup", (e) => {
    if (state.cameraMode === "walk") {
      state.look = null;
      return;
    }
    if (!state.click) return;
    const dx = e.clientX - state.click[0];
    const dy = e.clientY - state.click[1];
    state.click = null;
    if (Math.hypot(dx, dy) < 4) pick(e);
  });
  renderer.domElement.addEventListener("pointermove", (e) => {
    if (state.cameraMode !== "walk" || !state.look) return;
    state.yaw -= (e.clientX - state.look[0]) * 0.005;
    state.pitch = Math.max(-1.1, Math.min(1.1, state.pitch - (e.clientY - state.look[1]) * 0.005));
    state.look = [e.clientX, e.clientY];
  });

  window.addEventListener("keydown", (e) => {
    state.keys[e.code] = true;
    if (e.code === "KeyW" && !e.metaKey) transform.setMode("translate");
    if (e.code === "KeyE") transform.setMode("rotate");
    if (e.code === "KeyR" && state.cameraMode !== "walk") transform.setMode("scale");
    if ((e.metaKey || e.ctrlKey) && e.code === "KeyZ") $("undo").click();
    if ((e.metaKey || e.ctrlKey) && e.code === "KeyY") $("redo").click();
    if (e.code === "Delete" || e.code === "Backspace") {
      if (document.activeElement && ["INPUT", "SELECT"].includes(document.activeElement.tagName)) return;
      document.querySelector("[data-act=del]")?.click();
    }
  });
  window.addEventListener("keyup", (e) => {
    state.keys[e.code] = false;
  });
  window.addEventListener("resize", resize);
}

function animateWater(time) {
  world.objects.traverse((child) => {
    if (child.userData.water === true && child.isMesh) {
      child.position.y = 0.16 + Math.sin(time * 1.7) * 0.015;
      child.material.opacity = 0.82 + Math.sin(time * 2.1) * 0.06;
    }
    if (child.userData.foliage) child.rotation.z = Math.sin(time * 0.7 + child.position.x) * 0.03;
  });
}

function tick(now) {
  const t = now * 0.001;
  animateWater(t);
  if (state.cameraMode === "walk") {
    const speed = (state.keys.ShiftLeft ? 6.5 : 3.2) * 0.016;
    const f = (state.keys.KeyW || state.keys.ArrowUp ? 1 : 0) - (state.keys.KeyS || state.keys.ArrowDown ? 1 : 0);
    const s = (state.keys.KeyD || state.keys.ArrowRight ? 1 : 0) - (state.keys.KeyA || state.keys.ArrowLeft ? 1 : 0);
    state.walk.x += (Math.sin(state.yaw) * f + Math.cos(state.yaw) * s) * speed;
    state.walk.z += (Math.cos(state.yaw) * f - Math.sin(state.yaw) * s) * speed;
    camera.position.set(state.walk.x, 1.65, state.walk.z);
    camera.lookAt(
      state.walk.x + Math.sin(state.yaw),
      1.65 + state.pitch,
      state.walk.z + Math.cos(state.yaw),
    );
  } else {
    orbit.update();
  }
  renderer.render(scene, camera);
}

function boot() {
  try {
    state.project = defaultProject("ethilon");
    fillUi();
    bindUi();
    applySnap();
    rebuildWorld();
    setCameraMode("orbit");
    resize();
    renderer.setAnimationLoop(tick);
    $("boot").hidden = true;
    setStatus("Ethilon open lab ready · drag to orbit · click to select");
    window.__ETHILON__ = {
      state,
      setCameraMode,
      rebuildWorld,
      computeBudget: () => computeBudget(state.project),
      selectFirst: () => {
        const first = state.project.objects[0];
        if (!first) return null;
        state.selectedId = first.id;
        const mesh = selectedMesh();
        if (mesh) transform.attach(mesh);
        refreshHud();
        return first;
      },
      place: (type) => placeItem(type, 1.5, 1.5),
      toggleLayer: (id, on) => {
        state.project.layers[id] = on;
        applyLayers();
        rebuildLights();
      },
    };
  } catch (err) {
    console.error(err);
    $("boot").textContent = `Studio failed to start: ${err.message}`;
  }
}

boot();
