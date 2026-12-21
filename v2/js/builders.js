import * as THREE from "three";
import { CATALOG_BY_TYPE } from "./catalog.js";

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r, h, s = 12) => new THREE.CylinderGeometry(r, r, h, s);

function canvasTex(paint, repeat = 2) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  paint(c.getContext("2d"), 256);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function makeMaterials() {
  const std = (color, extras = {}) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: extras.roughness ?? 0.62,
      metalness: extras.metalness ?? 0.04,
      ...extras,
    });
  const stuccoMap = canvasTex((ctx, s) => {
    ctx.fillStyle = "#f6e6d4";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 800; i += 1) {
      ctx.fillStyle = i % 2 ? "#f0dcc8" : "#fff4ea";
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }
  }, 3);
  const teakMap = canvasTex((ctx, s) => {
    ctx.fillStyle = "#c9844a";
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? "#b56d38" : "#d49258";
      ctx.fillRect(0, y, s, 3);
    }
  }, 2);
  const grassMap = canvasTex((ctx, s) => {
    ctx.fillStyle = "#8fd36a";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 700; i += 1) {
      ctx.fillStyle = i % 2 ? "#7cc45c" : "#a6e07e";
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 5);
    }
  }, 8);
  const courtMap = canvasTex((ctx, s) => {
    ctx.fillStyle = "#2f8f62";
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = "#f7f4ea";
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, s - 36, s - 36);
    ctx.beginPath();
    ctx.moveTo(s / 2, 18);
    ctx.lineTo(s / 2, s - 18);
    ctx.stroke();
  }, 1);
  return {
    plaster: std(0xfff4ea, { roughness: 0.78, map: stuccoMap }),
    concrete: std(0xe4e0d8, { roughness: 0.86 }),
    timber: std(0xe2b07a, { roughness: 0.55, map: teakMap }),
    oak: std(0xd9a066, { roughness: 0.5, map: teakMap }),
    white: std(0xfffdf8, { roughness: 0.4 }),
    mint: std(0xb8f0d8, { roughness: 0.55 }),
    peach: std(0xffcbb8, { roughness: 0.55 }),
    lilac: std(0xdcc8ff, { roughness: 0.55 }),
    sky: std(0xb9e3ff, { roughness: 0.45 }),
    coral: std(0xffb3a6, { roughness: 0.5 }),
    lemon: std(0xffe9a0, { roughness: 0.5 }),
    steel: std(0xd5dee6, { roughness: 0.28, metalness: 0.72 }),
    black: std(0x4a5560, { roughness: 0.4, metalness: 0.3 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xc8ecff,
      roughness: 0.08,
      metalness: 0.04,
      transmission: 0.7,
      thickness: 0.1,
      transparent: true,
      opacity: 0.55,
    }),
    water: new THREE.MeshPhysicalMaterial({
      color: 0x5fd0e4,
      roughness: 0.12,
      metalness: 0.08,
      transmission: 0.3,
      transparent: true,
      opacity: 0.88,
    }),
    lawn: std(0xb7e39a, { roughness: 0.9, map: grassMap }),
    leaf: std(0x8fd48a, { roughness: 0.7 }),
    palm: std(0x79c97a, { roughness: 0.68 }),
    soil: std(0xe7d3b0, { roughness: 0.92 }),
    path: std(0xf3e0c4, { roughness: 0.8 }),
    brick: std(0xf0b39a, { roughness: 0.74 }),
    stone: std(0xe8dcc8, { roughness: 0.8 }),
    stucco: std(0xfff1e4, { roughness: 0.82, map: stuccoMap }),
    solar: std(0x7eb6e8, { roughness: 0.22, metalness: 0.45 }),
    court: std(0xffffff, { roughness: 0.55, map: courtMap }),
    glow: new THREE.MeshStandardMaterial({
      color: 0xfff1c2,
      emissive: 0xffd27a,
      emissiveIntensity: 0.8,
      roughness: 0.3,
    }),
    wire: std(0xff8a6a, { roughness: 0.4 }),
    pipeHot: std(0xff9b8a, { roughness: 0.35, metalness: 0.2 }),
    pipeCold: std(0x7ec8f0, { roughness: 0.35, metalness: 0.2 }),
    duct: std(0xd9c8ff, { roughness: 0.45 }),
    select: new THREE.MeshStandardMaterial({
      color: 0xffe08a,
      emissive: 0xffc857,
      emissiveIntensity: 0.25,
      roughness: 0.4,
    }),
  };
}

function mesh(geo, mat, x, y, z, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

function add(group, geo, mat, x, y, z, cast = true) {
  const m = mesh(geo, mat, x, y, z, cast);
  group.add(m);
  return m;
}

function facadeMat(mats, facade) {
  switch (facade) {
    case "stucco":
      return mats.stucco;
    case "concrete":
      return mats.concrete;
    case "timber":
      return mats.timber;
    case "glass":
      return mats.glass;
    case "brick":
      return mats.brick;
    case "stone":
      return mats.stone;
    default: {
      const _never = facade;
      return mats.stucco;
    }
  }
}

export function buildFurniture(type, variant, mats) {
  const g = new THREE.Group();
  const spec = CATALOG_BY_TYPE[type];
  const wood = variant === "white" || variant === "cool" ? mats.white : mats.oak;
  const fabric =
    variant === "peach" ? mats.peach : variant === "lilac" ? mats.lilac : variant === "club" ? mats.coral : mats.mint;

  switch (type) {
    case "sofa": {
      const w = variant === "compact" ? 1.7 : 2.2;
      add(g, box(w, 0.38, 0.88), fabric, 0, 0.28, 0);
      add(g, box(w, 0.42, 0.18), fabric, 0, 0.62, -0.35);
      add(g, box(0.16, 0.32, 0.88), fabric, -w / 2 + 0.08, 0.5, 0);
      add(g, box(0.16, 0.32, 0.88), fabric, w / 2 - 0.08, 0.5, 0);
      break;
    }
    case "armchair":
      add(g, box(0.82, 0.36, 0.8), fabric, 0, 0.28, 0);
      add(g, box(0.82, 0.4, 0.16), fabric, 0, 0.6, -0.32);
      break;
    case "coffee":
      add(g, box(1.2, 0.06, 0.6), variant === "stone" ? mats.stone : mats.oak, 0, 0.38, 0);
      add(g, box(0.08, 0.34, 0.08), mats.oak, -0.5, 0.17, -0.22);
      add(g, box(0.08, 0.34, 0.08), mats.oak, 0.5, 0.17, 0.22);
      break;
    case "rug":
      add(g, box(2.4, 0.02, 1.6), fabric, 0, 0.02, 0, false);
      break;
    case "console":
      add(g, box(1.8, 0.5, 0.42), wood, 0, 0.28, 0);
      add(g, box(1.1, 0.62, 0.06), mats.black, 0, 0.95, -0.05);
      break;
    case "shelf":
      add(g, box(1.1, 1.9, 0.08), wood, 0, 0.95, -0.13);
      for (let i = 0; i < 4; i += 1) add(g, box(1.1, 0.04, 0.32), wood, 0, 0.25 + i * 0.45, 0);
      add(g, box(0.18, 0.28, 0.18), mats.coral, -0.3, 0.42, 0);
      add(g, box(0.16, 0.24, 0.16), mats.sky, 0.2, 0.86, 0);
      break;
    case "island":
      add(g, box(2.2, 0.86, 0.9), wood, 0, 0.43, 0);
      add(g, box(2.28, 0.06, 0.98), variant === "stone" ? mats.stone : mats.white, 0, 0.9, 0);
      break;
    case "cabinet":
      add(g, box(2.4, 0.9, 0.6), wood, 0, 0.45, 0);
      add(g, box(2.4, 0.7, 0.36), wood, 0, 1.85, -0.1);
      add(g, box(2.48, 0.05, 0.64), mats.white, 0, 0.92, 0);
      break;
    case "fridge":
      add(g, box(0.78, 1.8, 0.7), variant === "white" ? mats.white : mats.steel, 0, 0.9, 0);
      add(g, box(0.04, 0.5, 0.04), mats.black, 0.28, 1.1, 0.36);
      break;
    case "range":
      add(g, box(0.76, 0.88, 0.64), variant === "black" ? mats.black : mats.steel, 0, 0.44, 0);
      add(g, cyl(0.1, 0.03, 16), mats.black, -0.18, 0.9, -0.1, false);
      add(g, cyl(0.1, 0.03, 16), mats.black, 0.18, 0.9, 0.1, false);
      break;
    case "sink":
      add(g, box(0.9, 0.86, 0.6), mats.white, 0, 0.43, 0);
      add(g, box(0.7, 0.08, 0.42), mats.steel, 0, 0.88, 0);
      break;
    case "stool":
      add(g, cyl(0.16, 0.06, 16), fabric, 0, 0.72, 0);
      add(g, cyl(0.04, 0.7, 10), mats.oak, 0, 0.35, 0);
      break;
    case "bed": {
      const w = variant === "twin" ? 1.1 : 1.7;
      add(g, box(w, 0.28, 2.1), mats.oak, 0, 0.2, 0);
      add(g, box(w - 0.08, 0.16, 2.0), mats.white, 0, 0.4, 0);
      add(g, box(w, 0.5, 0.1), mats.lilac, 0, 0.5, -1.0);
      break;
    }
    case "nightstand":
      add(g, box(0.46, 0.5, 0.4), wood, 0, 0.25, 0);
      break;
    case "wardrobe":
      add(g, box(1.6, 2.1, 0.6), wood, 0, 1.05, 0);
      add(g, box(0.02, 1.8, 0.02), mats.steel, 0, 1.05, 0.31);
      break;
    case "desk":
      add(g, box(1.3, 0.05, 0.6), wood, 0, 0.74, 0);
      add(g, box(0.06, 0.72, 0.06), wood, -0.58, 0.36, -0.24);
      add(g, box(0.06, 0.72, 0.06), wood, 0.58, 0.36, 0.24);
      break;
    case "vanity":
      add(g, box(1.1, 0.8, 0.5), mats.white, 0, 0.4, 0);
      add(g, box(0.4, 0.08, 0.32), mats.sky, 0, 0.84, 0);
      add(g, box(0.9, 0.7, 0.04), mats.glass, 0, 1.3, -0.22, false);
      break;
    case "tub":
      add(g, box(1.6, 0.5, 0.75), mats.white, 0, 0.28, 0);
      add(g, box(1.4, 0.08, 0.55), mats.sky, 0, 0.5, 0, false);
      break;
    case "shower":
      add(g, box(1.1, 0.08, 1.1), mats.stone, 0, 0.04, 0, false);
      add(g, box(1.1, 2.05, 0.04), mats.glass, 0, 1.05, 0.53, false);
      add(g, box(0.04, 2.05, 1.1), mats.glass, 0.53, 1.05, 0, false);
      break;
    case "wc":
      add(g, box(0.38, 0.4, 0.5), mats.white, 0, 0.28, 0.04);
      add(g, box(0.38, 0.42, 0.16), mats.white, 0, 0.55, -0.22);
      break;
    case "standdesk":
      add(g, box(1.4, 0.05, 0.7), wood, 0, 1.02, 0);
      add(g, box(0.08, 1.0, 0.08), mats.steel, -0.6, 0.5, 0);
      add(g, box(0.08, 1.0, 0.08), mats.steel, 0.6, 0.5, 0);
      break;
    case "monitor":
      add(g, box(variant === "dual" ? 1.15 : 0.62, 0.38, 0.04), mats.black, 0, 1.28, 0);
      add(g, box(0.08, 0.22, 0.08), mats.steel, 0, 1.02, 0);
      break;
    case "chair":
      add(g, cyl(0.26, 0.08, 16), fabric, 0, 0.5, 0);
      add(g, box(0.5, 0.5, 0.08), fabric, 0, 0.82, -0.22);
      add(g, cyl(0.04, 0.42, 10), mats.steel, 0, 0.24, 0);
      break;
    case "meeting":
      add(g, box(2.2, 0.06, 1.0), wood, 0, 0.74, 0);
      add(g, box(0.1, 0.7, 0.1), wood, -0.9, 0.35, -0.38);
      add(g, box(0.1, 0.7, 0.1), wood, 0.9, 0.35, 0.38);
      break;
    case "door":
      add(g, box(0.95, 2.15, 0.08), variant === "glass" ? mats.glass : mats.oak, 0, 1.08, 0);
      add(g, box(0.04, 0.04, 0.08), mats.steel, 0.36, 1.05, 0.04);
      break;
    case "window":
      add(g, box(1.4, 1.3, 0.06), variant === "frost" ? mats.white : mats.glass, 0, 1.5, 0, false);
      add(g, box(1.48, 0.06, 0.08), mats.white, 0, 2.16, 0);
      add(g, box(1.48, 0.06, 0.08), mats.white, 0, 0.84, 0);
      break;
    case "tree":
      if (variant === "palm") {
        for (let s = 0; s < 5; s += 1) {
          const seg = add(g, cyl(0.11 + s * 0.01, 0.7, 7), mats.oak, Math.sin(s * 0.25) * 0.12, 0.35 + s * 0.68, 0);
          seg.rotation.z = 0.08;
        }
        for (let i = 0; i < 8; i += 1) {
          const leaf = add(g, new THREE.ConeGeometry(0.16, 1.7, 5), mats.palm, 0, 3.45, 0.55);
          leaf.rotation.y = (i / 8) * Math.PI * 2;
          leaf.rotation.x = 0.85;
        }
      } else {
        add(g, cyl(0.16, 1.7, 8), mats.oak, 0, 0.85, 0);
        add(g, new THREE.ConeGeometry(1.15, 1.8, 7), mats.leaf, 0, 2.45, 0);
        add(g, new THREE.ConeGeometry(0.85, 1.4, 7), mats.mint, 0.45, 2.85, 0.1);
        add(g, new THREE.ConeGeometry(0.7, 1.2, 7), mats.palm, -0.4, 2.7, -0.15);
      }
      g.userData.foliage = true;
      break;
    case "hedge":
      add(g, box(2.4, variant === "tall" ? 1.4 : 0.85, 0.5), mats.leaf, 0, variant === "tall" ? 0.7 : 0.42, 0);
      break;
    case "lawn":
      add(g, box(4, 0.04, 4), variant === "court" ? mats.mint : mats.lawn, 0, 0.02, 0, false);
      break;
    case "lounge":
      add(g, box(1.8, 0.22, 0.7), variant === "white" ? mats.white : mats.oak, 0, 0.28, 0);
      add(g, box(1.8, 0.4, 0.12), mats.peach, 0, 0.52, -0.3);
      break;
    case "pergola":
      for (const x of [-1.6, 1.6]) for (const z of [-1.4, 1.4]) add(g, box(0.12, 2.5, 0.12), mats.oak, x, 1.25, z);
      for (let i = -1.6; i <= 1.6; i += 0.4) add(g, box(0.08, 0.08, 3.1), mats.timber, i, 2.52, 0);
      break;
    case "pool": {
      const w = variant === "plunge" ? 4 : 8;
      const d = variant === "plunge" ? 3.2 : 4;
      add(g, box(w + 0.7, 0.22, d + 0.7), mats.stone, 0, 0.08, 0, false);
      add(g, box(w + 0.12, 0.28, d + 0.12), mats.sky, 0, 0.02, 0, false);
      const water = add(g, box(w, 0.08, d), mats.water, 0, 0.16, 0, false);
      water.userData.water = true;
      g.userData.water = water;
      break;
    }
    case "drive":
      add(g, box(5.4, 0.06, 5.2), mats.concrete, 0, 0.03, 0, false);
      if (variant === "covered") {
        add(g, box(0.12, 2.3, 0.12), mats.steel, -2.3, 1.15, -2.2);
        add(g, box(0.12, 2.3, 0.12), mats.steel, 2.3, 1.15, -2.2);
        add(g, box(5.2, 0.1, 5.0), mats.white, 0, 2.35, 0);
      }
      break;
    case "path":
      add(g, box(3.2, 0.05, 1.1), variant === "timber" ? mats.timber : mats.path, 0, 0.03, 0, false);
      break;
    case "fence":
      add(g, box(3.2, 0.08, 0.08), mats.white, 0, 1.25, 0);
      for (let i = -1.4; i <= 1.4; i += 0.35) add(g, box(0.06, 1.35, 0.06), mats.white, i, 0.68, 0);
      break;
    case "outdoorkitchen":
      add(g, box(2.2, 0.9, 0.7), mats.stone, 0, 0.45, 0);
      add(g, box(0.6, 0.08, 0.5), mats.black, variant === "pizza" ? 0.5 : -0.5, 0.94, 0);
      break;
    case "firepit":
      add(g, cyl(0.55, 0.28, 16), variant === "steel" ? mats.steel : mats.stone, 0, 0.16, 0);
      add(g, cyl(0.28, 0.08, 12), mats.coral, 0, 0.32, 0, false);
      break;
    case "solar":
      add(g, box(3.2, 0.08, 2.1), mats.solar, 0, 0.12, 0);
      add(g, box(3.3, 0.04, 0.06), mats.steel, 0, 0.06, 0);
      break;
    case "ev":
      add(g, box(0.28, 1.2, 0.18), mats.mint, 0, 0.7, 0);
      add(g, box(0.16, 0.16, 0.04), mats.glow, 0, 1.05, 0.1, false);
      break;
    case "hvac":
      add(g, box(0.9, 0.75, 0.38), mats.steel, 0, 0.4, 0);
      add(g, cyl(0.22, 0.04, 16), mats.black, 0, 0.4, 0.2, false).rotation.x = Math.PI / 2;
      break;
    case "panel":
      add(g, box(0.5, 0.8, 0.14), mats.lemon, 0, 1.3, 0);
      break;
    case "outlet":
      add(g, box(0.08, 0.08, 0.03), mats.white, 0, 0.35, 0, false);
      break;
    case "switch":
      add(g, box(0.08, 0.12, 0.03), mats.peach, 0, 1.2, 0, false);
      break;
    case "hub":
      add(g, box(0.16, 0.16, 0.05), mats.lilac, 0, 1.5, 0, false);
      break;
    case "inverter":
      add(g, box(0.5, 0.7, 0.2), mats.sky, 0, 1.2, 0);
      break;
    case "battery":
      add(g, box(0.6, 1.1, 0.28), mats.mint, 0, 0.55, 0);
      break;
    case "recessed":
      add(g, cyl(0.08, 0.04, 12), mats.glow, 0, 0, 0, false);
      break;
    case "pendant":
      add(g, cyl(0.01, 0.55, 6), mats.steel, 0, 0.2, 0, false);
      add(g, variant === "cone" ? new THREE.ConeGeometry(0.16, 0.2, 12) : new THREE.SphereGeometry(0.14, 12, 10), mats.glow, 0, -0.12, 0, false);
      break;
    case "sconce":
      add(g, box(0.1, 0.22, 0.12), mats.glow, 0, 1.7, 0, false);
      break;
    case "cove":
      add(g, box(2.2, 0.04, 0.06), mats.glow, 0, 0, 0, false);
      break;
    case "pathlight":
      add(g, cyl(0.04, 0.6, 8), mats.steel, 0, 0.3, 0);
      add(g, cyl(0.08, 0.08, 10), mats.glow, 0, 0.64, 0, false);
      break;
    default: {
      const _never = type;
      add(g, box(0.4, 0.4, 0.4), mats.peach, 0, 0.2, 0);
      void _never;
    }
  }

  g.userData.pickable = true;
  g.traverse((child) => {
    if (child.isMesh) child.userData.pickable = true;
  });
  if (spec) g.userData.label = spec.name;
  return g;
}

export function buildShell(project, mats) {
  const root = new THREE.Group();
  root.name = "structure";
  const { width: w, depth: d, stories, roof, facade } = project;
  const wallH = 3.15;
  const thick = 0.18;
  const mat = facadeMat(mats, facade);
  const floors = new THREE.Group();
  floors.name = "floors";
  const roofs = new THREE.Group();
  roofs.name = "roof";

  for (let s = 0; s < stories; s += 1) {
    const y0 = s * wallH;
    const floor = new THREE.Group();
    floor.userData.storey = s;
    add(floor, box(w, 0.12, d), mats.court, 0, y0 + 0.06, 0, false);
    const wallY = y0 + wallH / 2;
    add(floor, box(w, wallH, thick), mat, 0, wallY, -d / 2);
    add(floor, box(thick, wallH, d), mat, -w / 2, wallY, 0);
    add(floor, box(thick, wallH, d), mat, w / 2, wallY, 0);
    if (facade === "glass") {
      add(floor, box(w - 0.4, wallH - 0.3, 0.06), mats.glass, 0, wallY, d / 2, false);
    } else {
      add(floor, box((w - 1.2) / 2, wallH, thick), mat, -(w + 1.2) / 4, wallY, d / 2);
      add(floor, box((w - 1.2) / 2, wallH, thick), mat, (w + 1.2) / 4, wallY, d / 2);
      add(floor, box(1.2, 0.9, thick), mat, 0, y0 + wallH - 0.45, d / 2);
      add(floor, box(1.05, 2.15, 0.08), mats.glass, 0, y0 + 1.12, d / 2 + 0.02, false);
    }
    const winY = y0 + 1.7;
    for (const z of [-d * 0.28, d * 0.22]) {
      add(floor, box(0.06, 1.25, 1.5), mats.glass, w / 2 + 0.02, winY, z, false);
      add(floor, box(0.06, 1.25, 1.5), mats.glass, -w / 2 - 0.02, winY, z, false);
    }
    for (const x of [-w * 0.28, w * 0.28]) {
      add(floor, box(1.5, 1.25, 0.06), mats.glass, x, winY, -d / 2 - 0.02, false);
      if (facade !== "glass") add(floor, box(1.35, 1.2, 0.06), mats.glass, x, winY, d / 2 + 0.02, false);
    }
    add(floor, box(w + 0.2, 0.16, d + 0.2), mats.white, 0, y0 + 0.08, 0, false);
    if (roof !== "courtyard") {
      add(floor, box(thick, wallH, d * 0.42), mats.plaster, 0.2, wallY, -d * 0.18);
    }
    floors.add(floor);
  }

  const top = stories * wallH;
  if (roof === "flat" || roof === "solar") {
    add(roofs, box(w + 0.5, 0.16, d + 0.5), mats.white, 0, top + 0.1, 0);
    if (roof === "solar") {
      add(roofs, box(w * 0.55, 0.08, d * 0.4), mats.solar, 0, top + 0.24, 0);
    }
  } else if (roof === "gable") {
    const left = add(roofs, box(w + 0.6, 0.12, d * 0.62), mats.coral, 0, top + 0.7, -d * 0.22);
    left.rotation.x = 0.42;
    const right = add(roofs, box(w + 0.6, 0.12, d * 0.62), mats.peach, 0, top + 0.7, d * 0.22);
    right.rotation.x = -0.42;
  } else if (roof === "cantilever") {
    add(roofs, box(w + 3.2, 0.14, d + 2.4), mats.white, 0.8, top + 0.12, 0.35);
    add(roofs, box(w + 3.3, 0.08, 0.16), mats.teak, 0.8, top + 0.24, d / 2 + 1.15);
    for (let i = -w / 2 + 0.8; i < w / 2; i += 0.7) add(roofs, box(0.08, 1.6, 0.12), mats.timber, i, top - 0.7, d / 2 + 0.2);
  } else if (roof === "courtyard") {
    add(roofs, box(w + 0.4, 0.14, 1.4), mats.white, 0, top + 0.1, d / 2 - 0.5);
    add(roofs, box(w + 0.4, 0.14, 1.4), mats.white, 0, top + 0.1, -d / 2 + 0.5);
    add(roofs, box(1.4, 0.14, d - 2.2), mats.white, w / 2 - 0.5, top + 0.1, 0);
    add(roofs, box(1.4, 0.14, d - 2.2), mats.white, -w / 2 + 0.5, top + 0.1, 0);
  } else {
    const _never = roof;
    add(roofs, box(w + 0.4, 0.16, d + 0.4), mats.white, 0, top + 0.1, 0);
    void _never;
  }

  root.add(floors);
  root.add(roofs);
  root.userData.floors = floors;
  root.userData.roof = roofs;
  root.userData.wallH = wallH;
  return root;
}

export function buildCampus(mats) {
  const g = new THREE.Group();
  g.name = "campus";
  add(g, box(56, 0.08, 48), mats.lawn, 0, -0.04, 0, false);
  add(g, box(56, 0.2, 4.2), mats.concrete, 0, 0.02, -20.4, false);
  add(g, box(12, 0.04, 18), mats.court, -18, 0.03, 9, false);
  add(g, box(8.4, 0.05, 14), mats.water, -18, 0.06, 9, false);
  add(g, box(10, 0.04, 10), mats.peach, 18.5, 0.04, -9, false);
  add(g, new THREE.CircleGeometry(5.2, 28), mats.lemon, 18, 0.05, 9, false).rotation.x = -Math.PI / 2;
  add(g, box(9.2, 0.04, 16), mats.court, 18, 0.035, 9, false);
  for (let i = 0; i < 6; i += 1) {
    add(g, cyl(0.12, 3.4, 7), mats.oak, -22 + i * 2.2, 1.7, -14);
    for (let f = 0; f < 6; f += 1) {
      const leaf = add(g, new THREE.ConeGeometry(0.14, 1.5, 5), mats.palm, -22 + i * 2.2, 3.5, -13.4);
      leaf.rotation.y = (f / 6) * Math.PI * 2;
      leaf.rotation.x = 0.8;
    }
  }
  add(g, box(0.4, 4.6, 0.4), mats.stucco, -4.2, 2.3, -16.5);
  add(g, box(0.4, 4.6, 0.4), mats.stucco, 4.2, 2.3, -16.5);
  add(g, box(9.2, 0.45, 0.6), mats.white, 0, 4.7, -16.5);
  return g;
}

export function buildMep(project, mats) {
  const electrical = new THREE.Group();
  electrical.name = "electrical";
  const plumbing = new THREE.Group();
  plumbing.name = "plumbing";
  const w = project.width;
  const d = project.depth;
  const panel = project.objects.find((o) => o.type === "panel");
  const px = panel ? panel.x : -w / 2 + 0.4;
  const pz = panel ? panel.z : 0;

  const conduit = (points, mat, group) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.035, 6, false), mat);
    tube.castShadow = false;
    group.add(tube);
  };

  conduit(
    [
      [px, 2.4, pz],
      [px, 2.7, pz],
      [0, 2.7, pz],
      [0, 2.7, 0],
      [w / 2 - 0.4, 2.7, 0],
      [w / 2 - 0.4, 0.4, 0],
    ],
    mats.wire,
    electrical,
  );
  conduit(
    [
      [px, 2.7, pz],
      [px, 2.7, d / 2 - 0.4],
      [-w / 3, 2.7, d / 2 - 0.4],
    ],
    mats.lemon,
    electrical,
  );
  conduit(
    [
      [-w / 2 + 0.5, 0.25, -d / 2 + 0.5],
      [0, 0.25, -d / 2 + 0.5],
      [w / 2 - 0.6, 0.25, 0],
      [w / 2 - 0.6, 0.9, 1.2],
    ],
    mats.pipeCold,
    plumbing,
  );
  conduit(
    [
      [w / 2 - 0.8, 0.2, 1.4],
      [w / 2 + 1.4, 0.2, 1.4],
      [w / 2 + 1.4, 0.2, -d / 2 - 1.2],
    ],
    mats.pipeHot,
    plumbing,
  );
  add(plumbing, box(w * 0.5, 0.22, 0.32), mats.duct, 0, 2.85, 0, false);
  add(plumbing, box(0.32, 0.22, d * 0.4), mats.duct, 1.2, 2.85, -0.4, false);

  return { electrical, plumbing };
}

export function makeSky() {
  const uniforms = {
    top: { value: new THREE.Color(0x7ec8ff) },
    bottom: { value: new THREE.Color(0xfff6e4) },
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms,
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP; uniform vec3 top; uniform vec3 bottom; void main(){ float h = clamp(normalize(vP).y * 0.5 + 0.5, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.85)), 1.0); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), mat);
  sky.userData.uniforms = uniforms;
  return sky;
}

export function makeGrid(size = 40) {
  const grid = new THREE.GridHelper(size, size, 0xf0b7a4, 0xf6dcc8);
  grid.position.y = 0.01;
  grid.material.transparent = true;
  grid.material.opacity = 0.7;
  return grid;
}
