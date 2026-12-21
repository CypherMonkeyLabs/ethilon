import { CATALOG_BY_TYPE, METHODS, QUALITY } from "./catalog.js";

const SQFT = 10.7639;

export function enclosedArea(project) {
  const storey = Math.max(1, project.stories || 1);
  return project.width * project.depth * storey;
}

export function formatArea(m2) {
  return {
    m2: m2.toFixed(1),
    sqft: Math.round(m2 * SQFT).toLocaleString("en-IN"),
  };
}

function methodOf(project) {
  return METHODS.find((m) => m.id === project.method) || METHODS[1];
}

function qualityOf(project) {
  return QUALITY.find((q) => q.id === project.quality) || QUALITY[1];
}

function facadeFactor(facade) {
  switch (facade) {
    case "stucco":
      return 1;
    case "concrete":
      return 1.06;
    case "timber":
      return 1.12;
    case "glass":
      return 1.28;
    case "brick":
      return 1.1;
    case "stone":
      return 1.22;
    default: {
      const _never = facade;
      return 1 + (_never ? 0 : 0);
    }
  }
}

function roofFactor(roof) {
  switch (roof) {
    case "flat":
      return 1;
    case "gable":
      return 1.08;
    case "cantilever":
      return 1.14;
    case "solar":
      return 1.18;
    case "courtyard":
      return 1.16;
    default: {
      const _never = roof;
      return 1 + (_never ? 0 : 0);
    }
  }
}

export function electricalLoad(project) {
  let watts = 1800;
  for (const item of project.objects) {
    switch (item.type) {
      case "fridge":
        watts += 180;
        break;
      case "range":
        watts += 2400;
        break;
      case "hvac":
        watts += 2200;
        break;
      case "ev":
        watts += 7200;
        break;
      case "recessed":
        watts += 12;
        break;
      case "pendant":
        watts += 18;
        break;
      case "sconce":
        watts += 10;
        break;
      case "cove":
        watts += 24;
        break;
      case "pathlight":
        watts += 8;
        break;
      case "monitor":
        watts += 40;
        break;
      case "solar":
        watts -= 0;
        break;
      default:
        watts += item.layer === "furniture" ? 8 : 0;
    }
  }
  const circuits = Math.max(6, Math.ceil(watts / 1800));
  const amps = watts / 230;
  const solar = project.objects.filter((o) => o.type === "solar").length * 3200;
  return {
    watts: Math.round(watts),
    amps: amps.toFixed(1),
    circuits,
    solarWatts: solar,
    netWatts: Math.max(0, Math.round(watts - solar * 0.35)),
  };
}

export function computeBudget(project) {
  const areaM2 = enclosedArea(project);
  const area = formatArea(areaM2);
  const method = methodOf(project);
  const quality = qualityOf(project);
  const sqft = areaM2 * SQFT;
  const structure = sqft * method.costPerSqft * quality.factor;
  const shell = structure * 0.28 * facadeFactor(project.facade) * roofFactor(project.roof);
  const groups = {
    Structure: structure,
    "Shell / Facade": shell,
    Electrical: 0,
    Lighting: 0,
    "Plumbing / HVAC": 0,
    "Indoor Furniture": 0,
    "Outdoor / Landscape": 0,
  };

  const lines = [];
  for (const item of project.objects) {
    const spec = CATALOG_BY_TYPE[item.type];
    if (!spec) continue;
    const cost = spec.cost * quality.factor * ((item.sx + item.sy + item.sz) / 3);
    let bucket = "Indoor Furniture";
    if (spec.layer === "electrical") bucket = "Electrical";
    else if (spec.layer === "lighting") bucket = "Lighting";
    else if (spec.layer === "plumbing") bucket = "Plumbing / HVAC";
    else if (spec.layer === "outdoor") bucket = "Outdoor / Landscape";
    else if (spec.layer === "structure") bucket = "Shell / Facade";
    groups[bucket] += cost;
    lines.push({
      group: bucket,
      name: spec.name,
      variant: item.variant,
      qty: 1,
      amount: cost,
    });
  }

  groups.Electrical += 85000 * quality.factor;
  groups["Plumbing / HVAC"] += 120000 * quality.factor + (project.stories > 1 ? 35000 : 0);
  groups.Lighting += 28000 * quality.factor;

  const subtotal = Object.values(groups).reduce((a, b) => a + b, 0);
  const contingency = subtotal * 0.1;
  const total = subtotal + contingency;
  const load = electricalLoad(project);

  return {
    areaM2,
    area,
    method,
    quality,
    groups,
    lines,
    contingency,
    total,
    load,
    timeline: method.months + (project.stories > 1 ? 2 : 0),
  };
}

export function budgetCsv(project, budget) {
  const rows = [
    ["The Ethilon open lab estimate", "Illustrative educational figures, not a quote"],
    ["Preset", project.preset],
    ["Method", budget.method.label],
    ["Quality", budget.quality.label],
    ["Area m2", budget.area.m2],
    ["Area sq ft", budget.area.sqft],
    [],
    ["Group", "Amount INR"],
    ...Object.entries(budget.groups).map(([k, v]) => [k, Math.round(v)]),
    ["Contingency 10%", Math.round(budget.contingency)],
    ["Total", Math.round(budget.total)],
    [],
    ["Item", "Variant", "Group", "Amount INR"],
    ...budget.lines.map((l) => [l.name, l.variant, l.group, Math.round(l.amount)]),
  ];
  return rows.map((r) => r.join(",")).join("\n");
}

export function specSheetHtml(project, budget) {
  const money = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>Ethilon lab spec sheet</title>
  <style>
    body{font:14px/1.5 Georgia,serif;background:#fff8f0;color:#2a3a42;padding:32px}
    h1{font-size:28px} table{border-collapse:collapse;width:100%;margin:12px 0}
    td,th{border-bottom:1px solid #f0d9c8;padding:6px;text-align:left}
    .note{color:#6a7c84}
  </style></head><body>
  <h1>The Ethilon · Open 3D Architecture Lab</h1>
  <p class="note">Community sandbox spec sheet for Khammam. Educational study only.</p>
  <p>${project.preset} · ${budget.method.label} · ${budget.quality.label} · ${budget.area.sqft} sq ft / ${budget.area.m2} m²</p>
  <p>Envelope ${project.facade}, roof ${project.roof}, ${project.stories} storey. Timeline about ${budget.timeline} months. Energy ${budget.method.energy}.</p>
  <table><thead><tr><th>Group</th><th>Amount</th></tr></thead><tbody>
  ${Object.entries(budget.groups).map(([k, v]) => `<tr><td>${k}</td><td>${money(v)}</td></tr>`).join("")}
  <tr><td>Contingency 10%</td><td>${money(budget.contingency)}</td></tr>
  <tr><td><b>Total</b></td><td><b>${money(budget.total)}</b></td></tr>
  </tbody></table>
  <p>Electrical study load ${budget.load.watts} W · ${budget.load.amps} A · ${budget.load.circuits} circuits.</p>
  <p class="note">${budget.method.tradeoff}</p>
  </body></html>`;
}
