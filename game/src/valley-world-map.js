// valley-world-map.js — the one deterministic map of Lantern Terraces.
// Every district, road, bridge, building, tree and landmark lives here, seeded
// so the valley is identical on every load and the minimap matches the ground.

export const WORLD = { width: 2600, height: 1700, name: "Lantern Terraces" };

export function seededValleyRandom(seed) {
  let state = seed >>> 0;
  return function nextValleyRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export const DISTRICTS = [
  { id: "market", name: "Pasar Lampion", sub: "Lantern Market", x: 430, y: 1250, color: "#e4572e" },
  { id: "terraces", name: "Sawah Bertingkat", sub: "Flooded Terraces", x: 640, y: 520, color: "#57a773" },
  { id: "stilt", name: "Desa Panggung", sub: "Stilt Village", x: 960, y: 760, color: "#c98a3d" },
  { id: "dock", name: "Dermaga Bambu", sub: "Bamboo Dock", x: 1210, y: 930, color: "#2e86ab" },
  { id: "coffee", name: "Kebun Kopi", sub: "Coffee Gardens", x: 2050, y: 560, color: "#7a4a2b" },
  { id: "tea", name: "Bukit Teh", sub: "Tea Hill Hamlet", x: 2220, y: 1330, color: "#3f7d4e" },
  { id: "tower-hill", name: "Bukit Menara", sub: "Lantern Tower Hill", x: 1780, y: 300, color: "#8e5ea2" },
];

export const LANDMARKS = [
  { id: "volcano", name: "Gunung Laras", sub: "the sleeping volcano", x: 1300, y: 60, r: 420, icon: "▲",
    lore: "Gunung Laras has slept for ninety years. Its ash made every terrace in the valley fertile." },
  { id: "tower", name: "Menara Lampion", sub: "Lantern Tower", x: 1780, y: 300, r: 150, icon: "♜",
    lore: "Keepers light the Menara Lampion at dusk so boats can find the Dermaga Bambu in the dark." },
  { id: "falls", name: "Air Terjun Tiga", sub: "Three-Step Falls", x: 330, y: 250, r: 170, icon: "≋",
    lore: "Three white steps pour off the north cliff and feed the highest flooded terrace." },
  { id: "beringin", name: "Beringin Raksasa", sub: "the Giant Banyan", x: 850, y: 1480, r: 160, icon: "♣",
    lore: "Couriers tie a red thread on the Beringin Raksasa for every delivery finished before dark." },
  { id: "wheel", name: "Kincir Air Tua", sub: "the Old Waterwheel", x: 1110, y: 430, r: 140, icon: "✿",
    lore: "The old waterwheel lifts river water into the terrace channels, one creaking bucket at a time." },
  { id: "bridge-north", name: "Jembatan Bambu Utara", sub: "North Bamboo Bridge", x: 1330, y: 430, r: 150, icon: "═",
    lore: "Rebuilt every spring from a single bamboo grove. It sings under a loaded cart." },
  { id: "bridge-south", name: "Jembatan Batu Selatan", sub: "South Stone Bridge", x: 1260, y: 1180, r: 150, icon: "═",
    lore: "River stones, lime and patience. The stone bridge has never washed away." },
  { id: "market-gate", name: "Gerbang Pasar", sub: "Market Gate", x: 430, y: 1120, r: 140, icon: "⌂",
    lore: "Two hundred paper lanterns hang over the market gate, one for every stall below." },
];

export const ROADS = [
  [[140, 1250], [430, 1250], [850, 1240], [1120, 1180], [1420, 1180], [1780, 1160], [2220, 1330]],
  [[1420, 1180], [1780, 1160], [2050, 900], [2220, 620], [2050, 560]],
  [[300, 430], [700, 430], [1110, 430], [1550, 430], [1780, 340], [2050, 560]],
  [[430, 1250], [560, 950], [700, 700], [700, 430]],
  [[960, 760], [1160, 930], [1120, 1180]],
  [[2050, 900], [2220, 1330]],
];

export const FOOT_PATHS = [
  [[430, 1120], [640, 820], [640, 520], [430, 300], [330, 250]],
  [[850, 1480], [1120, 1180]],
  [[1780, 300], [2050, 560]],
  [[960, 760], [1110, 430]],
  [[640, 520], [960, 760]],
  [[2050, 560], [2220, 900], [2220, 1330]],
];

export function riverCenterX(y) {
  return 1310 + Math.sin(y / 330) * 130 + Math.sin(y / 137) * 36;
}

export function isOnBridge(x, y) {
  const cx = riverCenterX(y);
  if (Math.abs(x - cx) > 150) return false;
  return Math.abs(y - 430) < 42 || Math.abs(y - 1180) < 46;
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const qx = ax + dx * t, qy = ay + dy * t;
  return Math.hypot(px - qx, py - qy);
}

export function distanceToLines(x, y, lines) {
  let best = Infinity;
  for (const line of lines) {
    for (let i = 0; i + 1 < line.length; i++) {
      const d = distanceToSegment(x, y, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]);
      if (d < best) best = d;
    }
  }
  return best;
}

export const TERRACE_FIELDS = [
  { x: 300, y: 360, w: 680, h: 330 },
  { x: 1560, y: 640, w: 420, h: 260 },
  { x: 380, y: 900, w: 360, h: 220 },
];

export function terrainAt(x, y) {
  if (x < 40 || y < 40 || x > WORLD.width - 40 || y > WORLD.height - 40) return "cliff";
  if (isOnBridge(x, y)) return "bridge";
  if (Math.abs(x - riverCenterX(y)) < 82) return "river";
  if (distanceToLines(x, y, ROADS) < 36) return "road";
  if (distanceToLines(x, y, FOOT_PATHS) < 17) return "path";
  for (const f of TERRACE_FIELDS) {
    if (x > f.x && x < f.x + f.w && y > f.y && y < f.y + f.h) return "terrace";
  }
  if (Math.hypot(x - 430, y - 1250) < 230) return "plaza";
  if (Math.hypot(x - 2050, y - 560) < 300) return "coffee";
  if (Math.hypot(x - 2220, y - 1330) < 320) return "tea";
  if (y < 210 || x < 170 || x > 2440 || y > 1560) return "forest";
  return "grass";
}

export function buildValleyBuildings() {
  const rand = seededValleyRandom(20261224);
  const buildings = [];
  const roofColors = ["#b84a39", "#c96f2e", "#8e5ea2", "#2e86ab", "#a63d40", "#d9a441", "#5d7a3a"];
  const wallColors = ["#f2e3c6", "#e8d3ae", "#f6ecd7", "#e5cfa8", "#efe0c0"];
  const clusters = [
    { x: 430, y: 1250, n: 26, spread: 210, kind: "stall" },
    { x: 960, y: 760, n: 16, spread: 170, kind: "stilt" },
    { x: 2050, y: 560, n: 14, spread: 190, kind: "house" },
    { x: 2220, y: 1330, n: 14, spread: 180, kind: "house" },
    { x: 1160, y: 930, n: 7, spread: 110, kind: "dockhouse" },
    { x: 1780, y: 360, n: 6, spread: 120, kind: "house" },
    { x: 640, y: 760, n: 6, spread: 130, kind: "house" },
  ];
  for (const cluster of clusters) {
    let placed = 0, guard = 0;
    while (placed < cluster.n && guard++ < 400) {
      const x = cluster.x + (rand() - 0.5) * 2 * cluster.spread;
      const y = cluster.y + (rand() - 0.5) * 2 * cluster.spread * 0.72;
      const ground = terrainAt(x, y);
      if (ground === "river" || ground === "road" || ground === "bridge" || ground === "cliff") continue;
      if (buildings.some((b) => Math.hypot(b.x - x, b.y - y) < 74)) continue;
      buildings.push({
        x, y, kind: cluster.kind,
        w: 44 + rand() * 30, h: 34 + rand() * 22, tall: 26 + rand() * 30,
        roof: roofColors[Math.floor(rand() * roofColors.length)],
        wall: wallColors[Math.floor(rand() * wallColors.length)],
        seed: rand(),
      });
      placed++;
    }
  }
  return buildings;
}

export function buildValleyTrees(buildings) {
  const rand = seededValleyRandom(987654);
  const trees = [];
  let guard = 0;
  while (trees.length < 340 && guard++ < 6000) {
    const x = 70 + rand() * (WORLD.width - 140);
    const y = 120 + rand() * (WORLD.height - 220);
    const ground = terrainAt(x, y);
    if (ground === "river" || ground === "road" || ground === "bridge" || ground === "plaza") continue;
    if (ground === "terrace" && rand() < 0.82) continue;
    if (buildings.some((b) => Math.hypot(b.x - x, b.y - y) < 52)) continue;
    const kind = ground === "coffee" ? "coffee" : ground === "tea" ? "tea"
      : rand() < 0.16 ? "banana" : rand() < 0.3 ? "palm" : "canopy";
    trees.push({ x, y, kind, size: 0.75 + rand() * 0.8, seed: rand() });
  }
  return trees;
}

export function buildGoldenFireflies() {
  const spots = [
    [330, 330], [850, 1400], [1110, 520], [640, 430], [1520, 760], [1780, 210],
    [2320, 760], [2050, 760], [250, 820], [960, 600], [1500, 1400], [2220, 1150],
  ];
  return spots.map(([x, y], i) => ({ id: i, x, y, taken: false, phase: i * 1.37 }));
}

export function buildValleyVillagers() {
  const homes = [
    ["Sari", 430, 1180, "#e4572e"], ["Bimo", 500, 1320, "#2e86ab"], ["Rara", 360, 1330, "#8e5ea2"],
    ["Danu", 960, 700, "#c98a3d"], ["Wulan", 1020, 820, "#57a773"], ["Eko", 1230, 890, "#a63d40"],
    ["Tari", 2050, 500, "#7a4a2b"], ["Joko", 2120, 640, "#3f7d4e"], ["Maya", 2220, 1270, "#d9a441"],
    ["Agus", 2160, 1400, "#5d7a3a"], ["Laras", 1780, 380, "#b84a39"], ["Pandu", 640, 600, "#2e6f5e"],
  ];
  return homes.map(([name, x, y, color], i) => ({
    name, homeX: x, homeY: y, x, y, color, seed: i * 2.399, speed: 22 + (i % 4) * 6,
  }));
}

export const VEHICLE_HOME = {
  boat: { x: riverCenterX(930), y: 930, name: "Perahu Bambu", sub: "bamboo river boat" },
  cart: { x: 700, y: 1240, name: "Gerobak Motor", sub: "motor cart" },
};
