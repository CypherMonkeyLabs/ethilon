const INR_PER_USD = 83.5;

export function methodRate(method) {
  return (method.low + method.high) / 2;
}

export function formatInr(n) {
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)} Cr`;
  return `₹${(n / 100000).toFixed(2)} L`;
}

export function formatUsd(n) {
  return `$${(n / INR_PER_USD).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export function computeBom(program, state) {
  const method = program.methods.find((m) => m.id === state.method) || program.methods[0];
  const preset = program.presets.find((p) => p.id === state.preset) || program.presets[1];
  const rate = methodRate(method);
  const rooms = program.rooms.filter((r) => r.kind !== "road");
  const builtSqft = rooms.reduce((a, r) => a + r.sqft, 0);
  const structure = builtSqft * rate * preset.factor;
  const civil = builtSqft * 220 * preset.factor;
  const mep = builtSqft * (preset.vrf ? 280 : 190) * preset.factor + (preset.stp ? 1800000 : 600000) + preset.solarKwp * 48000;
  const sports = 4200000 * preset.factor;
  const finishes = builtSqft * 260 * preset.factor;
  const subtotal = civil + structure + mep + sports + finishes;
  const contingencyGst = subtotal * 0.1 + subtotal * 1.1 * 0.18;
  const total = subtotal + contingencyGst;
  const buckets = {
    Civil: civil,
    Structure: structure,
    MEP: mep,
    "Sports Equipment": sports,
    Finishes: finishes,
    "Contingency 10% + GST 18%": contingencyGst,
  };
  const lines = rooms.map((room) => ({
    room_id: room.room_id,
    name: room.name,
    sqft: room.sqft,
    amount: room.sqft * rate * preset.factor,
  }));
  return {
    method,
    preset,
    rate,
    builtSqft,
    buckets,
    lines,
    total,
    months: preset.months,
    loadKw: program.rooms.reduce((a, r) => a + (r.mep?.kw || 0), 0),
  };
}

export function bomCsv(program, bom) {
  const rows = [
    ["The Ethilon educational BOM", program.meta.disclaimer],
    ["Preset", bom.preset.name],
    ["Method", bom.method.name],
    ["Rate INR/sqft", Math.round(bom.rate)],
    ["Built sqft", bom.builtSqft],
    [],
    ["Bucket", "Amount INR"],
    ...Object.entries(bom.buckets).map(([k, v]) => [k, Math.round(v)]),
    ["Total", Math.round(bom.total)],
    [],
    ["room_id", "name", "sqft", "amount INR"],
    ...bom.lines.map((l) => [l.room_id, l.name, l.sqft, Math.round(l.amount)]),
  ];
  return rows.map((r) => r.join(",")).join("\n");
}

export function assertSchemaCoverage(program, renderedIds) {
  const missing = program.rooms.map((r) => r.room_id).filter((id) => !renderedIds.has(id));
  const extra = [...renderedIds].filter((id) => !program.rooms.some((r) => r.room_id === id));
  return { ok: missing.length === 0 && extra.length === 0, missing, extra };
}
