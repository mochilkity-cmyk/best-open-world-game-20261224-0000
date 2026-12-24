// terrain-painter.js — paints Lantern Terraces in oblique projection:
// flooded terrace mirrors, the winding river, dirt roads, stilt houses,
// market stalls and the tall landmarks that pull a courier forward.

import { WORLD, ROADS, FOOT_PATHS, TERRACE_FIELDS, DISTRICTS, riverCenterX, seededValleyRandom } from "./valley-world-map.js";

const GRASS_TONES = ["#6fae4e", "#65a348", "#77b657", "#5f9c44", "#71ad52"];

function cellHash(cx, cy) {
  let h = (cx * 374761393 + cy * 668265263) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}

export function paintValleyGround(ctx, project, view, time, sky) {
  // Meadow base in deterministic patchwork cells.
  const cell = 130;
  const x0 = Math.max(0, Math.floor(view.x0 / cell) * cell);
  const y0 = Math.max(0, Math.floor(view.y0 / cell) * cell);
  for (let gx = x0; gx < Math.min(WORLD.width, view.x1); gx += cell) {
    for (let gy = y0; gy < Math.min(WORLD.height, view.y1); gy += cell) {
      const a = project(gx, gy), b = project(gx + cell + 2, gy + cell + 2);
      ctx.fillStyle = GRASS_TONES[Math.floor(cellHash(gx / cell, gy / cell) * GRASS_TONES.length)];
      ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    }
  }
  paintTerraceMirrors(ctx, project, view, time, sky);
  paintCropRows(ctx, project, view);
  paintMarketPlaza(ctx, project);
  paintValleyRiver(ctx, project, view, time, sky);
  paintDirtRoads(ctx, project);
  paintFootPaths(ctx, project);
  paintValleyBridges(ctx, project, time);
  paintDistrictSigns(ctx, project, view);
}

function paintTerraceMirrors(ctx, project, view, time, sky) {
  for (const field of TERRACE_FIELDS) {
    if (field.x + field.w < view.x0 || field.x > view.x1 || field.y + field.h < view.y0 || field.y > view.y1) continue;
    const rows = 7;
    for (let r = 0; r < rows; r++) {
      const inset = r * 13;
      const fx = field.x + inset, fy = field.y + (field.h / rows) * r;
      const fw = field.w - inset * 2, fh = field.h / rows;
      const a = project(fx, fy), b = project(fx + fw, fy + fh);
      const water = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      water.addColorStop(0, r % 2 ? "#8fd0c2" : "#a5dcc8");
      water.addColorStop(0.55, "#cdeeda");
      water.addColorStop(1, "#7cc4ae");
      ctx.fillStyle = water;
      ctx.beginPath(); ctx.roundRect(a.x, a.y, b.x - a.x, b.y - a.y, 14); ctx.fill();
      ctx.strokeStyle = "#4e7d3a";
      ctx.lineWidth = 5;
      ctx.stroke();
      // Seedling rows standing in the mirror water.
      ctx.fillStyle = "#3f8f3f";
      const rand = seededValleyRandom(5000 + r * 97 + field.x);
      for (let i = 0; i < 46; i++) {
        const px = fx + 18 + rand() * (fw - 36);
        const py = fy + 8 + rand() * (fh - 14);
        const p = project(px, py);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 3, p.y - 8);
        ctx.lineTo(p.x + 3, p.y - 8);
        ctx.closePath();
        ctx.fill();
      }
      // Sky glint drifting across the flooded steps.
      ctx.save();
      ctx.globalAlpha = 0.16 + sky.lanternGlow * 0.1;
      ctx.fillStyle = "#ffffff";
      const glintX = a.x + ((time * 22 + r * 160) % Math.max(60, b.x - a.x));
      ctx.beginPath();
      ctx.ellipse(glintX, (a.y + b.y) / 2, 70, Math.max(4, (b.y - a.y) * 0.3), -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function paintCropRows(ctx, project, view) {
  const gardens = [
    { x: 2050, y: 560, r: 300, soil: "#6d4c2f", crop: "#2f6b35" },
    { x: 2220, y: 1330, r: 320, soil: "#7a5c36", crop: "#4c9455" },
  ];
  for (const garden of gardens) {
    if (garden.x + garden.r < view.x0 || garden.x - garden.r > view.x1) continue;
    const c = project(garden.x, garden.y);
    const edge = project(garden.x + garden.r, garden.y + garden.r);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, edge.x - c.x, edge.y - c.y, 0, 0, Math.PI * 2);
    ctx.fillStyle = garden.soil;
    ctx.globalAlpha = 0.5;
    ctx.fill();
    ctx.clip();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = garden.crop;
    ctx.lineWidth = 9;
    for (let i = -8; i <= 8; i++) {
      const a = project(garden.x - garden.r, garden.y + i * 38);
      const b = project(garden.x + garden.r, garden.y + i * 38 - 60);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.restore();
  }
}

function paintMarketPlaza(ctx, project) {
  const c = project(430, 1250);
  const edge = project(430 + 235, 1250 + 235);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, edge.x - c.x, edge.y - c.y, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#d9b77c";
  ctx.fill();
  ctx.strokeStyle = "#b8935a";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, (edge.x - c.x) * 0.62, (edge.y - c.y) * 0.62, 0, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(150,110,60,0.55)";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
}

function paintValleyRiver(ctx, project, view, time, sky) {
  const yStart = Math.max(0, view.y0 - 80), yEnd = Math.min(WORLD.height, view.y1 + 80);
  const trace = (halfWidth) => {
    ctx.beginPath();
    for (let y = yStart; y <= yEnd; y += 34) {
      const p = project(riverCenterX(y) - halfWidth, y);
      if (y === yStart) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    for (let y = yEnd; y >= yStart; y -= 34) {
      const p = project(riverCenterX(y) + halfWidth, y);
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
  };
  trace(98);
  ctx.fillStyle = "#e3cf9e"; // sandy banks
  ctx.fill();
  trace(82);
  const top = project(1300, yStart), bottom = project(1300, yEnd);
  const water = ctx.createLinearGradient(top.x, top.y, bottom.x, bottom.y);
  water.addColorStop(0, "#3d9db8");
  water.addColorStop(0.5, "#2e86ab");
  water.addColorStop(1, "#256d8f");
  ctx.fillStyle = water;
  ctx.fill();
  // Current streaks flowing south, plus lantern reflections at dusk.
  ctx.save();
  trace(82);
  ctx.clip();
  ctx.lineCap = "round";
  for (let i = 0; i < 42; i++) {
    const lane = -58 + (i % 7) * 19;
    const yy = yStart + ((i * 173 + time * 95) % Math.max(120, yEnd - yStart));
    const p = project(riverCenterX(yy) + lane, yy);
    ctx.strokeStyle = i % 5 === 0 && sky.lanternGlow > 0.25
      ? "rgba(255,190,90,0.75)" : "rgba(220,245,255,0.5)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + 4, p.y + 26);
    ctx.stroke();
  }
  ctx.restore();
}

function strokeWorldLine(ctx, project, line, width, style, dash = []) {
  ctx.beginPath();
  line.forEach(([x, y], i) => {
    const p = project(x, y);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

function paintDirtRoads(ctx, project) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const line of ROADS) {
    strokeWorldLine(ctx, project, line, 58, "#a37c4c");
    strokeWorldLine(ctx, project, line, 46, "#c8a06a");
    strokeWorldLine(ctx, project, line, 4, "rgba(244,230,196,0.75)", [22, 20]);
  }
  ctx.restore();
}

function paintFootPaths(ctx, project) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const line of FOOT_PATHS) {
    strokeWorldLine(ctx, project, line, 20, "rgba(227,207,158,0.9)");
    strokeWorldLine(ctx, project, line, 3, "rgba(120,90,50,0.7)", [8, 10]);
  }
  ctx.restore();
}

function paintValleyBridges(ctx, project, time) {
  for (const [bridgeY, stone] of [[430, false], [1180, true]]) {
    const cx = riverCenterX(bridgeY);
    const a = project(cx - 155, bridgeY - 40), b = project(cx + 155, bridgeY + 40);
    ctx.save();
    ctx.fillStyle = stone ? "#9aa3a8" : "#b08954";
    ctx.strokeStyle = stone ? "#6d767c" : "#7a5a33";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(a.x, a.y, b.x - a.x, b.y - a.y, 10); ctx.fill(); ctx.stroke();
    // Deck planks or stone joints.
    ctx.strokeStyle = stone ? "rgba(90,100,106,0.8)" : "rgba(110,80,44,0.85)";
    ctx.lineWidth = 3;
    for (let x = cx - 140; x <= cx + 140; x += 28) {
      const p1 = project(x, bridgeY - 38), p2 = project(x, bridgeY + 38);
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    }
    // Rails with hanging lanterns.
    for (const side of [-42, 42]) {
      const r1 = project(cx - 155, bridgeY + side), r2 = project(cx + 155, bridgeY + side);
      ctx.strokeStyle = stone ? "#7d868c" : "#8a6844";
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(r1.x, r1.y - 16); ctx.lineTo(r2.x, r2.y - 16); ctx.stroke();
      for (let x = cx - 130; x <= cx + 130; x += 65) {
        const p = project(x, bridgeY + side);
        ctx.strokeStyle = "#5d4429";
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 22); ctx.stroke();
        ctx.fillStyle = "#ffb84d";
        ctx.beginPath(); ctx.arc(p.x, p.y - 28, 7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#a63d40";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function paintDistrictSigns(ctx, project, view) {
  ctx.save();
  ctx.textAlign = "center";
  for (const district of DISTRICTS) {
    if (district.id === "market") continue; // the market gate carries its own sign
    if (district.x < view.x0 - 200 || district.x > view.x1 + 200) continue;
    if (district.y < view.y0 - 160 || district.y > view.y1 + 160) continue;
    const p = project(district.x, district.y - 150);
    ctx.font = "900 27px system-ui, sans-serif";
    const w = Math.max(ctx.measureText(district.name).width, 150) + 34;
    ctx.fillStyle = "rgba(23,37,28,0.72)";
    ctx.beginPath(); ctx.roundRect(p.x - w / 2, p.y - 26, w, 52, 14); ctx.fill();
    ctx.strokeStyle = district.color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#fff6d8";
    ctx.fillText(district.name, p.x, p.y - 2);
    ctx.font = "700 16px system-ui, sans-serif";
    ctx.fillStyle = "#ffe9a8";
    ctx.fillText(district.sub, p.x, p.y + 19);
  }
  ctx.restore();
}

export function drawValleyBuilding(ctx, project, building, time, lanternGlow) {
  const base = project(building.x, building.y);
  const w = building.w, tall = building.tall;
  ctx.save();
  ctx.translate(base.x, base.y);
  ctx.beginPath();
  ctx.ellipse(6, 4, w * 0.62, w * 0.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(20,34,20,0.28)";
  ctx.fill();
  if (building.kind === "stilt" || building.kind === "dockhouse") {
    ctx.strokeStyle = "#6b4a2b";
    ctx.lineWidth = 5;
    for (const lx of [-w * 0.36, w * 0.36]) {
      ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, -tall * 0.72); ctx.stroke();
    }
  }
  const wallTop = building.kind === "stall" ? -tall * 0.62 : -tall;
  ctx.fillStyle = building.wall;
  ctx.strokeStyle = "rgba(90,64,40,0.65)";
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(-w / 2, wallTop, w, -wallTop, 4); ctx.fill(); ctx.stroke();
  // Door and glowing windows.
  ctx.fillStyle = "#6b4a2b";
  ctx.fillRect(-6, -22, 12, 22);
  const lit = lanternGlow > 0.2 || building.seed > 0.55;
  ctx.fillStyle = lit ? "#ffd98a" : "#7fb2c9";
  ctx.fillRect(-w / 2 + 7, wallTop + 9, 11, 11);
  ctx.fillRect(w / 2 - 18, wallTop + 9, 11, 11);
  // Steep roof; market stalls get striped awnings instead.
  if (building.kind === "stall") {
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? "#f6ecd7" : building.roof;
      ctx.beginPath();
      ctx.moveTo(-w / 2 - 8 + i * (w + 16) / 6, wallTop);
      ctx.lineTo(-w / 2 - 8 + (i + 1) * (w + 16) / 6, wallTop);
      ctx.lineTo(-w / 2 + (i + 1) * w / 6, wallTop - 24);
      ctx.lineTo(-w / 2 + i * w / 6, wallTop - 24);
      ctx.closePath();
      ctx.fill();
    }
    // Goods crates in front of the stall.
    const goods = ["#e4572e", "#57a773", "#ffd23f", "#8e5ea2"];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = goods[Math.floor(building.seed * 10 + i) % goods.length];
      ctx.beginPath(); ctx.arc(-w / 3 + i * w / 3, 2, 7, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    ctx.fillStyle = building.roof;
    ctx.strokeStyle = "rgba(70,40,25,0.7)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-w / 2 - 10, wallTop + 2);
    ctx.lineTo(0, wallTop - tall * 0.72);
    ctx.lineTo(w / 2 + 10, wallTop + 2);
    ctx.quadraticCurveTo(0, wallTop + 12, -w / 2 - 10, wallTop + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,240,210,0.5)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, wallTop - tall * 0.72);
    ctx.lineTo(w / 2 + 10, wallTop + 2);
    ctx.stroke();
  }
  // A paper lantern by every door, brighter as dusk falls.
  const flicker = 0.85 + Math.sin(time * 6 + building.seed * 40) * 0.15;
  if (lanternGlow > 0.08) {
    const glow = ctx.createRadialGradient(w / 2 + 4, -26, 2, w / 2 + 4, -26, 44);
    glow.addColorStop(0, `rgba(255,190,90,${(0.55 * lanternGlow * flicker).toFixed(3)})`);
    glow.addColorStop(1, "rgba(255,190,90,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(w / 2 - 42, -72, 92, 92);
  }
  ctx.fillStyle = "#ffb84d";
  ctx.beginPath(); ctx.ellipse(w / 2 + 4, -26, 6, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#a63d40";
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

export function drawValleyTree(ctx, project, tree, time) {
  const p = project(tree.x, tree.y);
  const s = tree.size;
  const sway = Math.sin(time * 1.4 + tree.seed * 20) * 2.2;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.beginPath();
  ctx.ellipse(4, 3, 20 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(20,34,20,0.26)";
  ctx.fill();
  if (tree.kind === "coffee" || tree.kind === "tea") {
    ctx.fillStyle = tree.kind === "coffee" ? "#2f6b35" : "#4c9455";
    ctx.beginPath(); ctx.ellipse(sway * 0.4, -16 * s, 20 * s, 15 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = tree.kind === "coffee" ? "#c0392b" : "#bfe3b0";
    for (let i = 0; i < 6; i++) {
      const a = tree.seed * 9 + i * 1.05;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 13 * s + sway * 0.4, -16 * s + Math.sin(a) * 9 * s, 2.6 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tree.kind === "palm" || tree.kind === "banana") {
    ctx.strokeStyle = "#7a5a33";
    ctx.lineWidth = 6 * s;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(sway, -30 * s, sway * 1.6, -52 * s);
    ctx.stroke();
    ctx.strokeStyle = tree.kind === "palm" ? "#3f8f3f" : "#57a773";
    ctx.lineWidth = 5 * s;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + tree.seed;
      ctx.beginPath();
      ctx.moveTo(sway * 1.6, -52 * s);
      ctx.quadraticCurveTo(
        sway * 1.6 + Math.cos(a) * 26 * s, -52 * s + Math.sin(a) * 10 * s - 12 * s,
        sway * 1.6 + Math.cos(a) * 40 * s, -52 * s + Math.sin(a) * 16 * s + 8 * s);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = "#6b4a2b";
    ctx.fillRect(-4 * s, -26 * s, 8 * s, 26 * s);
    const greens = ["#2f6b35", "#3f8f3f", "#57a773"];
    for (let i = 0; i < 4; i++) {
      const a = tree.seed * 7 + i * 1.7;
      ctx.fillStyle = greens[i % greens.length];
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 15 * s + sway, -44 * s + Math.sin(a) * 11 * s, (19 - i * 2) * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,240,180,0.35)";
    ctx.beginPath(); ctx.arc(-8 * s + sway, -56 * s, 11 * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawLandmarkProps(ctx, project, time, lanternGlow) {
  drawLanternTower(ctx, project(1780, 300), time, lanternGlow);
  drawThreeStepFalls(ctx, project, time);
  drawGiantBanyan(ctx, project(850, 1480), time);
  drawOldWaterwheel(ctx, project(1110, 430), time);
  drawMarketGate(ctx, project(430, 1120), time, lanternGlow);
}

export function drawLanternTower(ctx, p, time, lanternGlow) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.beginPath(); ctx.ellipse(8, 6, 58, 17, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(20,34,20,0.3)"; ctx.fill();
  for (let tier = 0; tier < 4; tier++) {
    const w = 76 - tier * 13, y = -tier * 44;
    ctx.fillStyle = tier % 2 ? "#e8d3ae" : "#f2e3c6";
    ctx.strokeStyle = "rgba(90,64,40,0.7)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-w / 2, y - 44, w, 46, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = lanternGlow > 0.15 ? "#ffd98a" : "#7fb2c9";
    ctx.fillRect(-9, y - 34, 18, 20);
    ctx.fillStyle = "#a63d40";
    ctx.beginPath();
    ctx.moveTo(-w / 2 - 13, y - 42);
    ctx.lineTo(0, y - 68);
    ctx.lineTo(w / 2 + 13, y - 42);
    ctx.quadraticCurveTo(0, y - 32, -w / 2 - 13, y - 42);
    ctx.closePath(); ctx.fill();
  }
  const beacon = 0.7 + Math.sin(time * 2.6) * 0.3;
  const glow = ctx.createRadialGradient(0, -196, 4, 0, -196, 90);
  glow.addColorStop(0, `rgba(255,205,100,${(0.75 * beacon).toFixed(3)})`);
  glow.addColorStop(1, "rgba(255,205,100,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(-95, -291, 190, 190);
  ctx.fillStyle = "#ffd23f";
  ctx.beginPath(); ctx.arc(0, -196, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#a63d40"; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}

export function drawThreeStepFalls(ctx, project, time) {
  const p = project(330, 250);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = "#7d8a8f";
  ctx.beginPath();
  ctx.moveTo(-95, 30); ctx.lineTo(-70, -130); ctx.lineTo(60, -150); ctx.lineTo(95, 30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#93a3a8";
  ctx.beginPath();
  ctx.moveTo(-70, -130); ctx.lineTo(60, -150); ctx.lineTo(30, 30); ctx.lineTo(-40, 30);
  ctx.closePath(); ctx.fill();
  for (let step = 0; step < 3; step++) {
    const y = -128 + step * 52;
    const grad = ctx.createLinearGradient(0, y, 0, y + 52);
    grad.addColorStop(0, "#eaf7ff");
    grad.addColorStop(1, "#8fd0e8");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(-26 + step * 4, y, 52 - step * 6, 54, 10); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const fx = -18 + i * 12 + step * 3;
      const off = (time * 130 + i * 17) % 46;
      ctx.beginPath(); ctx.moveTo(fx, y + off); ctx.lineTo(fx, y + off + 12); ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(0, y + 56, 42, 10, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(234,247,255,0.8)";
    ctx.fill();
  }
  ctx.restore();
}

export function drawGiantBanyan(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.beginPath(); ctx.ellipse(10, 8, 95, 26, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(20,34,20,0.32)"; ctx.fill();
  ctx.strokeStyle = "#5d4429";
  ctx.lineCap = "round";
  for (const [dx, w] of [[-38, 13], [-12, 18], [16, 15], [42, 11]]) {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(dx, 0);
    ctx.quadraticCurveTo(dx * 0.6, -70, dx * 1.5, -118);
    ctx.stroke();
  }
  const greens = ["#2f6b35", "#3f8f3f", "#57a773", "#4c9455"];
  for (let i = 0; i < 9; i++) {
    const a = i * 0.72;
    ctx.fillStyle = greens[i % greens.length];
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 62 + Math.sin(time * 1.1 + i) * 2, -148 + Math.sin(a) * 30, 44 - (i % 3) * 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Red courier threads tied for finished deliveries.
  ctx.strokeStyle = "#d64541";
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const x = -52 + i * 20;
    ctx.beginPath();
    ctx.moveTo(x, -96);
    ctx.quadraticCurveTo(x + Math.sin(time * 3 + i) * 6, -70, x + 3, -48);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawOldWaterwheel(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.strokeStyle = "#6b4a2b";
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(-30, 10); ctx.lineTo(0, -52); ctx.lineTo(30, 10); ctx.stroke();
  ctx.translate(0, -52);
  ctx.rotate(time * 0.45);
  ctx.strokeStyle = "#8a6844";
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
    ctx.lineTo(Math.cos(a) * 52, Math.sin(a) * 52);
    ctx.stroke();
    ctx.fillStyle = "#c8a06a";
    ctx.save();
    ctx.translate(Math.cos(a) * 50, Math.sin(a) * 50);
    ctx.rotate(a);
    ctx.fillRect(-6, -9, 12, 18);
    ctx.restore();
  }
  ctx.fillStyle = "#5d4429";
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawMarketGate(ctx, p, time, lanternGlow) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = "#a63d40";
  ctx.fillRect(-118, -118, 16, 118);
  ctx.fillRect(102, -118, 16, 118);
  ctx.fillStyle = "#7e3226";
  ctx.beginPath(); ctx.roundRect(-142, -152, 284, 34, 10); ctx.fill();
  ctx.fillStyle = "#ffd23f";
  ctx.font = "900 24px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("PASAR LAMPION", 0, -128);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 9; i++) {
      const x = -104 + i * 26;
      const y = -104 + row * 30 + Math.sin(time * 2.4 + i * 0.9 + row) * 3;
      if (lanternGlow > 0.1) {
        const glow = ctx.createRadialGradient(x, y, 2, x, y, 30);
        glow.addColorStop(0, `rgba(255,190,90,${(0.5 * lanternGlow).toFixed(3)})`);
        glow.addColorStop(1, "rgba(255,190,90,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(x - 32, y - 32, 64, 64);
      }
      ctx.fillStyle = ["#ffb84d", "#ff8a5c", "#ffd23f", "#ff6b81"][(i + row) % 4];
      ctx.beginPath(); ctx.ellipse(x, y, 9, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#a63d40";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawGoldenFirefly(ctx, project, firefly, time) {
  if (firefly.taken) return;
  const hover = Math.sin(time * 3 + firefly.phase) * 7;
  const p = project(firefly.x, firefly.y);
  ctx.save();
  ctx.translate(p.x, p.y - 30 + hover);
  const pulse = 0.75 + Math.sin(time * 5 + firefly.phase) * 0.25;
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
  glow.addColorStop(0, `rgba(255,220,110,${(0.85 * pulse).toFixed(3)})`);
  glow.addColorStop(1, "rgba(255,220,110,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(-36, -36, 72, 72);
  ctx.fillStyle = "#ffe27a";
  ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath(); ctx.ellipse(-8, -6, 8, 4, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(8, -6, 8, 4, 0.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
