export function resolveWalk(x, z, radius, walls) {
  let px = x;
  let pz = z;
  for (const w of walls) {
    const dx = w.x2 - w.x1;
    const dz = w.z2 - w.z1;
    const len2 = dx * dx + dz * dz || 1;
    let t = ((px - w.x1) * dx + (pz - w.z1) * dz) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = w.x1 + dx * t;
    const cz = w.z1 + dz * t;
    const ox = px - cx;
    const oz = pz - cz;
    const dist = Math.hypot(ox, oz);
    if (dist < radius && dist > 1e-4) {
      const push = (radius - dist) / dist;
      px += ox * push;
      pz += oz * push;
    }
  }
  return { x: px, z: pz };
}
