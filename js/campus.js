import * as THREE from "three";
import { mergeByMaterial } from "./merge.js";
import { ft, roomCenter, roomSize, worldXZ } from "./units.js";
import {
  applyRepeat,
  texAsphalt,
  texCourt,
  texGrass,
  texPoolTile,
  texStucco,
  texTeak,
  texTravertine,
  texWaterNormal,
} from "./textures.js";

function matStd(color, extras = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: extras.roughness ?? 0.62,
    metalness: extras.metalness ?? 0.04,
    map: extras.map || null,
    ...extras,
  });
}

export function makeMaterials() {
  const stuccoMap = applyRepeat(texStucco(), 3, 2);
  const teakMap = applyRepeat(texTeak(), 2, 2);
  const travMap = applyRepeat(texTravertine(), 4, 4);
  return {
    stucco: matStd(0xfff1e2, { map: stuccoMap, roughness: 0.84 }),
    teak: matStd(0xd49258, { map: teakMap, roughness: 0.55 }),
    trav: matStd(0xf0e4d0, { map: travMap, roughness: 0.48 }),
    grass: matStd(0xb6ea86, { map: applyRepeat(texGrass(), 18, 16), roughness: 0.88 }),
    asphalt: matStd(0x9aa1ad, { map: applyRepeat(texAsphalt(), 10, 2), roughness: 0.82 }),
    white: matStd(0xfffdf8, { roughness: 0.38 }),
    steel: matStd(0xd5dee8, { roughness: 0.28, metalness: 0.72 }),
    coral: matStd(0xffb3a4, { roughness: 0.5 }),
    mint: matStd(0xb8f0d4, { roughness: 0.52 }),
    lemon: matStd(0xffe7a0, { roughness: 0.5 }),
    lilac: matStd(0xdcc8ff, { roughness: 0.5 }),
    sky: matStd(0xb9e4ff, { roughness: 0.42 }),
    peach: matStd(0xffcbb8, { roughness: 0.5 }),
    rubber: matStd(0x6d7c86, { roughness: 0.8 }),
    sand: matStd(0xe8c98a, { roughness: 0.9 }),
    solar: matStd(0x6aa8dc, { roughness: 0.22, metalness: 0.48 }),
    glow: new THREE.MeshStandardMaterial({
      color: 0xfff1c2,
      emissive: 0xffd27a,
      emissiveIntensity: 0.85,
      roughness: 0.3,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xc8ecff,
      roughness: 0.08,
      metalness: 0.04,
      transmission: 0.72,
      thickness: 0.12,
      transparent: true,
      opacity: 0.55,
      reflectivity: 0.7,
    }),
    water: new THREE.MeshPhysicalMaterial({
      color: 0x4ec4dc,
      roughness: 0.12,
      metalness: 0.08,
      transmission: 0.35,
      transparent: true,
      opacity: 0.88,
      normalMap: texWaterNormal(),
      normalScale: new THREE.Vector2(0.55, 0.55),
    }),
    poolTile: matStd(0x4ec4dc, { map: applyRepeat(texPoolTile(), 8, 4), roughness: 0.35 }),
    wire: matStd(0xff9b7a, { roughness: 0.4 }),
    pipe: matStd(0x7ec8f0, { roughness: 0.35 }),
    duct: matStd(0xd9c8ff, { roughness: 0.45 }),
    leaf: matStd(0x6fbf62, { roughness: 0.7 }),
    palm: matStd(0x5aaa58, { roughness: 0.68 }),
    trunk: matStd(0xb07a48, { roughness: 0.78 }),
  };
}

function mesh(geo, mat, x, y, z, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
    m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

function box(w, h, d) {
  return new THREE.BoxGeometry(w, h, d);
}

function add(group, geo, mat, x, y, z, cast = true) {
  const m = mesh(geo, mat, x, y, z, cast);
  group.add(m);
  return m;
}

function markRoom(obj, room) {
  obj.userData.room_id = room.room_id;
  obj.traverse((c) => {
    if (c.isMesh) c.userData.room_id = room.room_id;
  });
}

function wallSegments(room) {
  const { w, d } = roomSize(room);
  const segs = [];
  const doors = room.doors || [];
  const sides = [
    { side: "south", axis: "x", z: -d / 2, len: w },
    { side: "north", axis: "x", z: d / 2, len: w },
    { side: "west", axis: "z", x: -w / 2, len: d },
    { side: "east", axis: "z", x: w / 2, len: d },
  ];
  for (const s of sides) {
    const door = doors.find((dd) => dd.side === s.side);
    if (!door) {
      segs.push({ ...s, gap: null });
      continue;
    }
    const gap = ft(door.widthFt);
    const mid = (door.t - 0.5) * s.len;
    segs.push({ ...s, gap: { mid, gap } });
  }
  return segs;
}

function addWalls(group, room, mats, walls) {
  const { w, d, h } = roomSize(room);
  const origin = roomCenter(room);
  const t = 0.22;
  const mat = room.facade === "concrete" ? mats.white : mats.stucco;
  for (const seg of wallSegments(room)) {
    const pieces = [];
    if (!seg.gap) pieces.push({ a: -seg.len / 2, b: seg.len / 2 });
    else {
      pieces.push({ a: -seg.len / 2, b: seg.gap.mid - seg.gap.gap / 2 });
      pieces.push({ a: seg.gap.mid + seg.gap.gap / 2, b: seg.len / 2 });
    }
    for (const p of pieces) {
      const len = p.b - p.a;
      if (len < 0.15) continue;
      const mid = (p.a + p.b) / 2;
      if (seg.axis === "x") {
        add(group, box(len, h, t), mat, mid, h / 2, seg.z);
        walls.push({
          x1: origin.x + mid - len / 2,
          z1: origin.z + seg.z,
          x2: origin.x + mid + len / 2,
          z2: origin.z + seg.z,
          room,
        });
      } else {
        add(group, box(t, h, len), mat, seg.x, h / 2, mid);
        walls.push({
          x1: origin.x + seg.x,
          z1: origin.z + mid - len / 2,
          x2: origin.x + seg.x,
          z2: origin.z + mid + len / 2,
          room,
        });
      }
    }
    if (room.facade?.includes("glass") || room.facade === "glass") {
      if (seg.axis === "x") add(group, box(seg.len * 0.72, h * 0.55, 0.05), mats.glass, 0, h * 0.55, seg.z + (seg.z > 0 ? 0.08 : -0.08), false);
      else add(group, box(0.05, h * 0.55, seg.len * 0.72), mats.glass, seg.x + (seg.x > 0 ? 0.08 : -0.08), h * 0.55, 0, false);
    }
  }
  if (room.facade !== "open") {
    add(group, box(w * 0.92, h * 0.72, 0.1), mats.teak, 0, h * 0.42, d / 2 + 0.16);
  }
}

function addRoof(group, room, mats) {
  const { w, d, h } = roomSize(room);
  const roof = new THREE.Group();
  roof.name = "roof";
  if (room.roof === "none") return roof;
  if (room.roof === "peb") {
    add(roof, box(w + 2.4, 0.18, d + 2.2), mats.white, 0, h + 0.2, 0);
    add(roof, box(w + 2.6, 0.08, 0.18), mats.coral, 0, h + 0.34, d / 2 + 1.05);
    for (let i = -3; i <= 3; i += 1) {
      add(roof, box(0.12, 0.12, d + 1.6), mats.steel, i * (w / 8), h - 0.4, 0);
    }
    const solar = [];
    for (let x = -w / 2 + 2; x < w / 2 - 1; x += 3.2) {
      for (let z = -d / 2 + 2; z < d / 2 - 1; z += 2.2) solar.push([x, z]);
    }
    const panels = new THREE.InstancedMesh(box(2.6, 0.06, 1.6), mats.solar, solar.length);
    const dummy = new THREE.Object3D();
    solar.forEach(([x, z], i) => {
      dummy.position.set(x, h + 0.38, z);
      dummy.updateMatrix();
      panels.setMatrixAt(i, dummy.matrix);
    });
    roof.add(panels);
  } else if (room.roof === "canopy") {
    add(roof, box(w * 0.72, 0.12, d * 0.55), mats.white, 0, 3.4, 0);
    for (const x of [-w * 0.28, w * 0.28]) for (const z of [-d * 0.18, d * 0.18]) {
      add(roof, box(0.16, 3.3, 0.16), mats.steel, x, 1.65, z);
    }
  } else {
    add(roof, box(w + 2.2, 0.16, d + 1.8), mats.white, 0.35, h + 0.16, 0.2);
    add(roof, box(w + 2.3, 0.08, 0.16), mats.teak, 0.35, h + 0.28, d / 2 + 0.95);
  }
  group.add(roof);
  return roof;
}

const courtMats = new Map();

function courtMat(kind) {
  if (!courtMats.has(kind)) {
    courtMats.set(kind, matStd(0xffffff, { map: texCourt(kind), roughness: 0.55 }));
  }
  return courtMats.get(kind);
}

function courtTexture(room) {
  if (room.sport === "volleyball") return texCourt("volleyball-sand");
  if (room.sport) return texCourt(room.sport);
  if (room.room_id === "badminton-hall") return texCourt("badminton");
  return null;
}

function addInterior(group, room, mats) {
  const { w, d } = roomSize(room);
  const id = room.room_id;
  if (id === "badminton-hall") {
    const tex = texCourt("badminton");
    for (let i = 0; i < 6; i += 1) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cw = ft(20);
      const cd = ft(44);
      const x = -w / 2 + ft(12) + col * ft(26);
      const z = -d / 2 + ft(16) + row * ft(48);
      const court = add(group, new THREE.PlaneGeometry(cw, cd), courtMat("badminton"), x, 0.13, z, false);
      court.rotation.x = -Math.PI / 2;
      add(group, box(cw, 0.9, 0.04), mats.white, x, 0.5, z, false);
      add(group, box(0.08, 1.55, 0.08), mats.steel, x - cw / 2, 0.78, z);
      add(group, box(0.08, 1.55, 0.08), mats.steel, x + cw / 2, 0.78, z);
      add(group, box(1.4, 0.7, 0.08), mats.lemon, x, 2.4, z - cd / 2 + 0.2, false);
    }
    add(group, box(w * 0.7, 0.4, 1.2), mats.peach, 0, 0.3, d / 2 - 1.4);
    for (let i = -2; i <= 2; i += 1) {
      add(group, new THREE.CylinderGeometry(0.9, 0.9, 0.08, 16), mats.steel, i * 4.2, ft(26), 0, false);
    }
  }
  if (id === "gym-zone") {
    add(group, box(w - 0.6, 0.04, d - 0.6), mats.rubber, 0, 0.04, 0, false);
    for (let i = 0; i < 4; i += 1) {
      add(group, box(1.6, 0.35, 0.7), mats.coral, -w / 2 + 2 + i * 2.2, 0.4, -d / 2 + 1.6);
      add(group, box(0.5, 1.1, 0.08), mats.sky, -w / 2 + 2 + i * 2.2, 1.1, -d / 2 + 1.3, false);
    }
    add(group, box(2.4, 2.1, 0.7), mats.steel, w / 2 - 2, 1.05, 0);
    add(group, box(0.08, 2.2, d - 1), mats.glass, w / 2 - 0.3, 1.2, 0, false);
    for (let i = 0; i < 6; i += 1) add(group, box(0.28, 0.28, 0.28), mats.lilac, -1 + i * 0.4, 0.7, d / 2 - 1.4);
  }
  if (id === "tt-zone") {
    for (const [x, z] of [[-2.2, -1.6], [2.2, -1.6], [-2.2, 1.8], [2.2, 1.8]]) {
      add(group, box(2.4, 0.08, 1.4), mats.sky, x, 0.76, z);
      add(group, box(2.4, 0.2, 0.04), mats.white, x, 0.9, z, false);
      add(group, box(0.08, 0.7, 0.08), mats.steel, x - 1, 0.35, z);
      add(group, box(0.08, 0.7, 0.08), mats.steel, x + 1, 0.35, z);
    }
    add(group, box(w - 1, 0.4, 0.5), mats.peach, 0, 0.25, d / 2 - 0.6);
  }
  if (id === "cafe-dining") {
    add(group, box(w - 1, 0.95, 0.7), mats.teak, 0, 0.48, -d / 2 + 0.8);
    add(group, box(0.5, 0.4, 0.4), mats.steel, -1.2, 1.15, -d / 2 + 0.8);
    for (const [x, z] of [[-2.4, 0.4], [0, 0.6], [2.4, 0.3], [-1.2, 2.2], [1.6, 2.1]]) {
      add(group, new THREE.CylinderGeometry(0.55, 0.55, 0.06, 16), mats.white, x, 0.74, z);
      add(group, new THREE.CylinderGeometry(0.06, 0.06, 0.7, 8), mats.teak, x, 0.38, z);
      add(group, new THREE.ConeGeometry(0.9, 0.18, 10), mats.coral, x, 2.15, z, false);
      add(group, new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6), mats.white, x, 1.4, z, false);
    }
  }
  if (id === "cafe-kitchen") {
    add(group, box(w - 0.8, 0.9, 0.7), mats.steel, 0, 0.45, -d / 2 + 0.6);
    add(group, box(1.2, 0.9, 0.7), mats.steel, -w / 2 + 1.2, 0.45, 0.4);
    add(group, box(0.8, 1.8, 0.7), mats.white, w / 2 - 0.8, 0.9, 0.2);
    add(group, box(1.6, 0.2, 0.8), mats.steel, 0, 2.3, -d / 2 + 0.7, false);
  }
  if (id === "office-reception") {
    add(group, box(2.4, 1.05, 0.7), mats.teak, 0, 0.52, -0.4);
    add(group, box(1.6, 0.45, 0.7), mats.mint, -1.8, 0.3, 1.4);
    add(group, box(1.6, 0.45, 0.7), mats.peach, 1.8, 0.3, 1.4);
    add(group, box(2.2, 0.5, 0.06), mats.lemon, 0, 2.1, -d / 2 + 0.2, false);
  }
  if (id === "studio-proshop" || id === "gear-rental") {
    add(group, box(w - 1, 0.9, 0.55), mats.teak, 0, 0.45, -d / 2 + 0.6);
    for (let i = 0; i < 4; i += 1) add(group, box(0.7, 1.6, 0.28), mats.lilac, -w / 2 + 1 + i * 0.9, 0.9, d / 2 - 0.5);
  }
  if (id === "changing-washrooms") {
    for (let i = 0; i < 6; i += 1) {
      add(group, box(0.9, 1.8, 0.9), mats.trav, -w / 2 + 1.2 + (i % 3) * 1.3, 0.9, i < 3 ? -1.2 : 1.4);
    }
    add(group, box(w - 1, 0.8, 0.45), mats.white, 0, 0.4, d / 2 - 0.5);
  }
  if (id === "watchman-cabin") {
    add(group, box(1.2, 0.75, 0.55), mats.teak, 0, 0.4, 0);
  }
  if (id === "mep-utility") {
    add(group, box(1.4, 1.6, 1.1), mats.lemon, -1.4, 0.8, 0);
    add(group, box(1.6, 1.3, 1.2), mats.steel, 1.3, 0.65, 0);
    add(group, box(1.2, 1.1, 1.4), mats.mint, 0, 0.55, 1.4);
  }
}

function addOutdoorCourt(group, room, mats) {
  const { w, d } = roomSize(room);
  const kind = room.sport === "volleyball" ? "volleyball-sand" : room.sport || "tennis";
  const floor = add(group, new THREE.PlaneGeometry(w, d), courtMat(kind), 0, 0.12, 0, false);
  floor.rotation.x = -Math.PI / 2;
  floor.userData.room_id = room.room_id;
  if (room.sport === "volleyball") {
    const sand = add(group, new THREE.PlaneGeometry(w * 0.46, d * 0.86), courtMat("volleyball-sand"), -w * 0.24, 0.06, 0, false);
    sand.rotation.x = -Math.PI / 2;
    const hard = add(group, new THREE.PlaneGeometry(w * 0.46, d * 0.86), courtMat("volleyball"), w * 0.24, 0.06, 0, false);
    hard.rotation.x = -Math.PI / 2;
    add(group, box(0.06, 1.1, d * 0.8), mats.white, -w * 0.24, 0.6, 0, false);
    add(group, box(0.06, 1.1, d * 0.8), mats.white, w * 0.24, 0.6, 0, false);
  } else {
    add(group, box(w * 0.92, 0.95, 0.04), mats.white, 0, 0.52, 0, false);
  }
  const fenceH = 3.2;
  add(group, box(w + 1.2, fenceH, 0.05), mats.glass, 0, fenceH / 2, -d / 2 - 0.4, false);
  add(group, box(w + 1.2, fenceH, 0.05), mats.glass, 0, fenceH / 2, d / 2 + 0.4, false);
  add(group, box(0.05, fenceH, d + 1.2), mats.glass, -w / 2 - 0.4, fenceH / 2, 0, false);
  add(group, box(0.05, fenceH, d + 1.2), mats.glass, w / 2 + 0.4, fenceH / 2, 0, false);
  add(group, box(0.12, 8.5, 0.12), mats.steel, w / 2 + 0.8, 4.25, d / 2 + 0.8);
  add(group, box(0.5, 0.12, 0.3), mats.glow, w / 2 + 0.8, 8.5, d / 2 + 0.8, false);
}

function addPool(group, room, mats) {
  const { w, d } = roomSize(room);
  add(group, box(w + 4, 0.18, d + 6), mats.trav, 0, 0.08, 0, false);
  add(group, box(w, 0.7, d), mats.poolTile, 0, -0.2, 0, false);
  const water = add(group, new THREE.PlaneGeometry(w - 0.4, d - 0.4, 24, 16), mats.water, 0, 0.12, 0, false);
  water.rotation.x = -Math.PI / 2;
  water.userData.water = true;
  for (let i = 0; i < 5; i += 1) {
    add(group, box(w - 1, 0.02, 0.06), mats.white, 0, 0.14, -d / 2 + 1.2 + i * ((d - 2.4) / 4), false);
  }
  for (let i = 0; i < 6; i += 1) {
    add(group, box(1.8, 0.18, 0.7), mats.peach, -w / 2 + 2 + i * 2.4, 0.28, d / 2 + 1.6);
  }
  add(group, box(3.2, 2.2, 3.2), mats.white, w / 2 + 1.2, 1.1, -d / 2);
  add(group, box(0.12, 2.2, 0.12), mats.steel, -w / 2 - 0.6, 1.1, d / 2 + 1.2);
  return water;
}

function addParking(group, room, mats) {
  const { w, d } = roomSize(room);
  add(group, box(w, 0.08, d), mats.asphalt, 0, 0.04, 0, false);
  for (let i = 0; i < 8; i += 1) {
    add(group, box(0.08, 0.02, 4.6), mats.white, -w / 2 + 4 + i * 5.2, 0.09, -d / 2 + 4, false);
  }
  for (let i = 0; i < 3; i += 1) {
    add(group, box(0.28, 1.3, 0.2), mats.mint, -w / 2 + 6 + i * 5.2, 0.7, d / 2 - 3);
    add(group, box(0.12, 0.12, 0.04), mats.glow, -w / 2 + 6 + i * 5.2, 1.1, d / 2 - 2.88, false);
  }
}

function addRoad(group, room, mats) {
  const { w, d } = roomSize(room);
  add(group, box(w, 0.08, d), mats.asphalt, 0, 0.03, 0, false);
  if (w > d) add(group, box(w * 0.92, 0.02, 0.18), mats.white, 0, 0.08, 0, false);
  else add(group, box(0.18, 0.02, d * 0.92), mats.white, 0, 0.08, 0, false);
  add(group, box(w + 0.4, 0.16, 0.28), mats.trav, 0, 0.08, d / 2, false);
  add(group, box(w + 0.4, 0.16, 0.28), mats.trav, 0, 0.08, -d / 2, false);
}

function addCourtyard(group, room, mats) {
  const { w, d } = roomSize(room);
  add(group, box(w, 0.06, d), mats.grass, 0, 0.03, 0, false);
  add(group, box(2.2, 0.05, d * 0.8), mats.trav, 0, 0.06, 0, false);
  add(group, box(w * 0.8, 0.05, 2.2), mats.trav, 0, 0.06, 0, false);
  add(group, new THREE.CylinderGeometry(2.4, 2.6, 0.35, 24), mats.trav, 0, 0.2, 0, false);
  const water = add(group, new THREE.CylinderGeometry(2.1, 2.1, 0.08, 24), mats.water, 0, 0.38, 0, false);
  water.userData.water = true;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    add(group, box(1.1, 0.45, 1.1), mats.mint, Math.cos(a) * 8, 0.28, Math.sin(a) * 7);
    add(group, box(1.6, 0.35, 0.5), mats.teak, Math.cos(a) * 5.2, 0.28, Math.sin(a) * 4.6);
  }
}

function addArch(scene, mats) {
  const p = worldXZ(20, 4);
  const g = new THREE.Group();
  g.position.set(p.x, 0, p.z);
  add(g, box(0.45, 5.2, 0.45), mats.stucco, -3.2, 2.6, 0);
  add(g, box(0.45, 5.2, 0.45), mats.stucco, 3.2, 2.6, 0);
  add(g, box(7.2, 0.55, 0.7), mats.white, 0, 5.3, 0);
  add(g, box(5.4, 0.7, 0.12), mats.lemon, 0, 5.3, 0.4, false);
  scene.add(g);
}

function makePalmGeometry() {
  const trunk = new THREE.CylinderGeometry(0.12, 0.2, 4.4, 7);
  trunk.translate(0, 2.2, 0);
  return trunk;
}

function makeFrondGeometry() {
  const g = new THREE.ConeGeometry(0.42, 2.6, 6);
  g.rotateX(Math.PI / 2.4);
  g.translate(0, 4.35, 0.85);
  return g;
}

function makeCanopyGeometry() {
  const g = new THREE.ConeGeometry(1.7, 2.4, 8);
  g.translate(0, 2.9, 0);
  return g;
}

export function buildCampus(program, mats) {
  const root = new THREE.Group();
  root.name = "campus";
  const rooms = new Map();
  const walls = [];
  const roofs = [];
  const waters = [];
  const pickables = [];

  const ground = mesh(new THREE.PlaneGeometry(ft(520), ft(500)), mats.grass, 0, 0, 0, false);
  ground.rotation.x = -Math.PI / 2;
  ground.userData.pick = "ground";
  root.add(ground);

  addArch(root, mats);

  for (const room of program.rooms) {
    const g = new THREE.Group();
    const c = roomCenter(room);
    g.position.set(c.x, 0, c.z);
    g.userData.room_id = room.room_id;
    const { w, d } = roomSize(room);

    if (room.kind === "indoor") {
      const floor = add(g, box(w, 0.1, d), mats.trav, 0, 0.05, 0, false);
      floor.userData.pick = "room";
      addWalls(g, room, mats, walls);
      const roof = addRoof(g, room, mats);
      roofs.push(roof);
      addInterior(g, room, mats);
    } else if (room.kind === "court") {
      addOutdoorCourt(g, room, mats);
    } else if (room.kind === "wet") {
      waters.push(addPool(g, room, mats));
    } else if (room.room_id === "parking-plaza") {
      addParking(g, room, mats);
      const roof = addRoof(g, room, mats);
      roofs.push(roof);
    } else if (room.kind === "road") {
      addRoad(g, room, mats);
    } else if (room.kind === "landscape") {
      addCourtyard(g, room, mats);
    }

    const hit = add(g, box(w, 0.2, d), new THREE.MeshBasicMaterial({ visible: false }), 0, 0.12, 0, false);
    hit.userData.pick = "room";
    hit.userData.room_id = room.room_id;
    pickables.push(hit);
    markRoom(g, room);
    rooms.set(room.room_id, { group: g, room, center: c, size: { w, d } });
    root.add(g);
  }

  const envelope = program.courtEnvelope;
  const ec = worldXZ(envelope.x + envelope.w / 2, envelope.z + envelope.d / 2);
  add(root, box(ft(envelope.w) + 2, 0.04, ft(envelope.d) + 2), mats.mint, ec.x, 0.02, ec.z, false);

  const palmCount = 28;
  const trunks = new THREE.InstancedMesh(makePalmGeometry(), mats.trunk, palmCount);
  const fronds = new THREE.InstancedMesh(makeFrondGeometry(), mats.palm, palmCount * 6);
  const dummy = new THREE.Object3D();
  const palmSpots = [];
  for (let i = 0; i < palmCount; i += 1) {
    const x = -58 + (i % 7) * 18 + (i % 2) * 3;
    const z = -52 + Math.floor(i / 7) * 28;
    palmSpots.push([x, z]);
    dummy.position.set(x, 0, z);
    dummy.rotation.y = i * 0.4;
    dummy.scale.setScalar(0.9 + (i % 3) * 0.12);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    for (let f = 0; f < 6; f += 1) {
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, (f / 6) * Math.PI * 2 + i * 0.2, 0);
      dummy.updateMatrix();
      fronds.setMatrixAt(i * 6 + f, dummy.matrix);
    }
  }
  trunks.castShadow = false;
  fronds.castShadow = false;
  root.add(trunks, fronds);

  const treeCount = 16;
  const canopy = new THREE.InstancedMesh(makeCanopyGeometry(), mats.leaf, treeCount);
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.2, 1.8, 6), mats.trunk, treeCount);
  for (let i = 0; i < treeCount; i += 1) {
    dummy.position.set(-40 + (i % 8) * 12, 0.9, 48 + Math.floor(i / 8) * 8);
    dummy.rotation.set(0, i, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    stems.setMatrixAt(i, dummy.matrix);
    dummy.position.y = 0;
    dummy.updateMatrix();
    canopy.setMatrixAt(i, dummy.matrix);
  }
  canopy.castShadow = false;
  root.add(stems, canopy);

  const mep = new THREE.Group();
  mep.name = "mep";
  const elec = new THREE.Group();
  const plumb = new THREE.Group();
  for (const room of program.rooms.filter((r) => r.kind === "indoor")) {
    const c = roomCenter(room);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(c.x, 2.6, c.z),
      new THREE.Vector3(c.x + 2, 2.8, c.z),
      new THREE.Vector3(-48, 2.8, -28),
    ]);
    elec.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.04, 5, false), mats.wire));
    const pcurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(c.x, 0.2, c.z),
      new THREE.Vector3(c.x, 0.2, c.z + 3),
      new THREE.Vector3(-46, 0.2, -24),
    ]);
    plumb.add(new THREE.Mesh(new THREE.TubeGeometry(pcurve, 10, 0.05, 5, false), mats.pipe));
  }
  mep.add(elec, plumb);
  mep.visible = false;
  root.add(mep);

  const vastu = new THREE.Group();
  vastu.name = "vastu";
  vastu.visible = false;
  const colors = {
    NE: 0x7ec8f0, E: 0xffe08a, SE: 0xffb08a, S: 0xf0c48a, SW: 0xd7b48a, W: 0x9ad7c8, NW: 0xc9e4ff, N: 0xb8f0c8, CENTER: 0xfff4c8,
  };
  const quads = [
    ["N", 0, 28], ["NE", 22, 22], ["E", 28, 0], ["SE", 22, -22], ["S", 0, -28], ["SW", -22, -22], ["W", -28, 0], ["NW", -22, 22], ["CENTER", 0, 0],
  ];
  for (const [id, x, z] of quads) {
    const tile = mesh(new THREE.CircleGeometry(id === "CENTER" ? 10 : 8, 24), new THREE.MeshBasicMaterial({
      color: colors[id],
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }), x, 0.08, z, false);
    tile.rotation.x = -Math.PI / 2;
    vastu.add(tile);
  }
  root.add(vastu);

  const grid = new THREE.GridHelper(ft(420), 42, 0xf0b7a4, 0xf6dcc8);
  grid.position.y = 0.03;
  grid.visible = false;
  root.add(grid);

  const skipLoose = (obj) => {
    if (obj.userData.pick === "room" || obj.userData.water || obj.isInstancedMesh) return true;
    let p = obj.parent;
    while (p) {
      if (p.name === "roof" || p.name === "mep" || p.name === "vastu") return true;
      p = p.parent;
    }
    return false;
  };
  mergeByMaterial(root, skipLoose);
  const roofsRoot = new THREE.Group();
  roofsRoot.name = "roofsRoot";
  root.add(roofsRoot);
  const wp = new THREE.Vector3();
  const wq = new THREE.Quaternion();
  const ws = new THREE.Vector3();
  for (const roof of roofs) {
    roof.updateWorldMatrix(true, true);
    roof.matrixWorld.decompose(wp, wq, ws);
    roof.parent.remove(roof);
    roof.position.copy(wp);
    roof.quaternion.copy(wq);
    roof.scale.copy(ws);
    roofsRoot.add(roof);
  }
  roofsRoot.updateWorldMatrix(true, true);
  mergeByMaterial(roofsRoot, (obj) => obj.isInstancedMesh);
  return { root, rooms, walls, roofs, roofsRoot, waters, pickables, mep, vastu, grid, ground, palmSpots };
}

export function applyRoofPeel(campus, amount) {
  if (campus.roofsRoot) {
    campus.roofsRoot.visible = amount < 0.82;
    campus.roofsRoot.position.y = amount * 4.5;
  }
}
