import * as THREE from "three";

const cache = new Map();

function canvas(size, paint) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  paint(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function noise(ctx, size, alpha = 0.08) {
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 255 * alpha;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

function cached(key, factory) {
  if (!cache.has(key)) cache.set(key, factory());
  return cache.get(key);
}

export function texStucco() {
  return cached("stucco", () =>
    canvas(256, (ctx, s) => {
      ctx.fillStyle = "#f6e6d4";
      ctx.fillRect(0, 0, s, s);
      noise(ctx, s, 0.12);
    }),
  );
}

export function texTeak() {
  return cached("teak", () =>
    canvas(256, (ctx, s) => {
      ctx.fillStyle = "#c9844a";
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 7) {
        ctx.fillStyle = y % 14 === 0 ? "#b56d38" : "#d49258";
        ctx.fillRect(0, y, s, 3);
      }
      noise(ctx, s, 0.08);
    }),
  );
}

export function texTravertine() {
  return cached("trav", () =>
    canvas(256, (ctx, s) => {
      ctx.fillStyle = "#efe2cc";
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "#e0d0b4";
      for (let i = 0; i < s; i += 32) {
        ctx.strokeRect(i, 0, 32, s);
        ctx.strokeRect(0, i, s, 32);
      }
      noise(ctx, s, 0.1);
    }),
  );
}

export function texGrass() {
  return cached("grass", () =>
    canvas(256, (ctx, s) => {
      ctx.fillStyle = "#8fd36a";
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i += 1) {
        ctx.fillStyle = i % 2 ? "#7cc45c" : "#a6e07e";
        ctx.fillRect(Math.random() * s, Math.random() * s, 2, 5);
      }
    }),
  );
}

export function texAsphalt() {
  return cached("asphalt", () =>
    canvas(256, (ctx, s) => {
      ctx.fillStyle = "#6d7380";
      ctx.fillRect(0, 0, s, s);
      noise(ctx, s, 0.18);
      ctx.fillStyle = "#f4f1e8";
      ctx.fillRect(s * 0.46, 0, 10, s);
    }),
  );
}

export function texPoolTile() {
  return cached("pooltile", () =>
    canvas(256, (ctx, s) => {
      for (let y = 0; y < s; y += 16) {
        for (let x = 0; x < s; x += 16) {
          const t = (x + y) / 32;
          ctx.fillStyle = t % 2 ? "#4ec4dc" : "#2aa0c4";
          ctx.fillRect(x, y, 15, 15);
        }
      }
    }),
  );
}

export function texCourt(kind) {
  return cached(`court-${kind}`, () =>
    canvas(512, (ctx, s) => {
      const base = kind === "pickleball" ? "#3aa0c8" : kind === "basketball" ? "#d9844a" : kind === "volleyball-sand" ? "#e8c98a" : "#2f8f62";
      const accent = kind === "badminton" ? "#2a6f9a" : kind === "tennis" ? "#2f7a52" : base;
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, s, s);
      if (kind === "badminton" || kind === "tennis") {
        ctx.fillStyle = accent;
        ctx.fillRect(s * 0.08, s * 0.08, s * 0.84, s * 0.84);
      }
      ctx.strokeStyle = "#f7f4ea";
      ctx.lineWidth = 6;
      ctx.strokeRect(28, 28, s - 56, s - 56);
      ctx.beginPath();
      ctx.moveTo(s / 2, 28);
      ctx.lineTo(s / 2, s - 28);
      ctx.stroke();
      if (kind === "badminton") {
        ctx.strokeRect(s * 0.22, 28, s * 0.56, s - 56);
        ctx.beginPath();
        ctx.moveTo(28, s * 0.38);
        ctx.lineTo(s - 28, s * 0.38);
        ctx.moveTo(28, s * 0.62);
        ctx.lineTo(s - 28, s * 0.62);
        ctx.stroke();
      }
      if (kind === "tennis") {
        ctx.strokeRect(s * 0.18, 28, s * 0.64, s - 56);
        ctx.strokeRect(s * 0.18, s * 0.28, s * 0.64, s * 0.44);
      }
      if (kind === "pickleball") {
        ctx.fillStyle = "#2f86b0";
        ctx.fillRect(s * 0.28, s * 0.38, s * 0.44, s * 0.24);
        ctx.strokeRect(s * 0.28, s * 0.38, s * 0.44, s * 0.24);
      }
      if (kind === "basketball") {
        ctx.beginPath();
        ctx.arc(s / 2, s / 2, 48, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeRect(s * 0.32, 28, s * 0.36, s * 0.22);
        ctx.strokeRect(s * 0.32, s * 0.72, s * 0.36, s * 0.22);
      }
      if (kind === "volleyball" || kind === "volleyball-sand") {
        ctx.beginPath();
        ctx.moveTo(28, s / 2);
        ctx.lineTo(s - 28, s / 2);
        ctx.stroke();
      }
    }),
  );
}

export function texWaterNormal() {
  return cached("waterN", () => {
    const tex = canvas(256, (ctx, s) => {
      const img = ctx.createImageData(s, s);
      for (let y = 0; y < s; y += 1) {
        for (let x = 0; x < s; x += 1) {
          const i = (y * s + x) * 4;
          const nx = Math.sin(x * 0.18) * 40 + Math.sin((x + y) * 0.07) * 20;
          const ny = Math.cos(y * 0.16) * 40 + Math.cos((x - y) * 0.09) * 18;
          img.data[i] = 128 + nx;
          img.data[i + 1] = 128 + ny;
          img.data[i + 2] = 255;
          img.data[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    });
    tex.colorSpace = THREE.NoColorSpace;
    return tex;
  });
}

export function applyRepeat(tex, x, y) {
  const t = tex.clone();
  t.repeat.set(x, y);
  t.needsUpdate = true;
  return t;
}
