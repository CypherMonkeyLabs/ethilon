import { vastuQuadrant } from "./units.js";

export function scoreRoom(room) {
  const quad = vastuQuadrant(room);
  const ideal = room.vastuIdeal || [];
  const zoneMatch = ideal.includes(quad) ? 50 : ideal.includes("CENTER") && quad === "CENTER" ? 50 : 22;
  const brahma = room.room_id === "brahmasthan-courtyard" ? 20 : quad === "CENTER" && room.kind === "indoor" ? 6 : 16;
  const mass = room.heightFt >= 20 ? (["S", "SW", "W"].includes(quad) ? 15 : 8) : 12;
  const orient = room.doors?.some((d) => d.side === "north" || d.side === "east") ? 15 : 10;
  const total = Math.max(0, Math.min(100, Math.round(zoneMatch + brahma + mass + orient)));
  return { quad, total, zoneMatch, brahma, mass, orient, band: total >= 80 ? "g" : total >= 55 ? "a" : "r" };
}

export function campusScore(program) {
  const scores = program.rooms.map((room) => ({ room, ...scoreRoom(room) }));
  const total = Math.round(scores.reduce((a, s) => a + s.total, 0) / scores.length);
  return { scores, total, band: total >= 80 ? "g" : total >= 55 ? "a" : "r" };
}

export function swapPreview(program, aId, bId) {
  const a = program.rooms.find((r) => r.room_id === aId);
  const b = program.rooms.find((r) => r.room_id === bId);
  if (!a || !b) return null;
  const before = scoreRoom(a).total + scoreRoom(b).total;
  const swappedA = { ...a, x: b.x, z: b.z, w: b.w, d: b.d };
  const swappedB = { ...b, x: a.x, z: a.z, w: a.w, d: a.d };
  const after = scoreRoom(swappedA).total + scoreRoom(swappedB).total;
  return { before, after, delta: after - before, a: a.name, b: b.name };
}
