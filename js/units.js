export const FT = 0.3048;
export const SITE_CX = 210;
export const SITE_CZ = 190;

export function ft(n) {
  return n * FT;
}

export function worldXZ(xFt, zFt) {
  return {
    x: (xFt - SITE_CX) * FT,
    z: (zFt - SITE_CZ) * FT,
  };
}

export function roomCenter(room) {
  return worldXZ(room.x + room.w / 2, room.z + room.d / 2);
}

export function roomSize(room) {
  return { w: ft(room.w), d: ft(room.d), h: ft(room.heightFt || 12) };
}

export function vastuQuadrant(room) {
  const cx = room.x + room.w / 2;
  const cz = room.z + room.d / 2;
  const dx = cx - SITE_CX;
  const dz = cz - SITE_CZ;
  if (Math.hypot(dx, dz) < 48) return "CENTER";
  const ang = (Math.atan2(dx, dz) * 180) / Math.PI;
  const a = (ang + 360) % 360;
  if (a >= 337.5 || a < 22.5) return "N";
  if (a < 67.5) return "NE";
  if (a < 112.5) return "E";
  if (a < 157.5) return "SE";
  if (a < 202.5) return "S";
  if (a < 247.5) return "SW";
  if (a < 292.5) return "W";
  return "NW";
}

export function assetUrl(path) {
  const root = window.ETHILON_ASSET_ROOT || "./";
  return `${root}${path.replace(/^\.\//, "")}`;
}
