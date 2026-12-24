// minimap-hud.js — the courier's instruments: task banner, day clock, score,
// stamina and fuel bars, the corner minimap, and the full valley map (M)
// whose river, roads and districts match the ground exactly.

import { WORLD, DISTRICTS, LANDMARKS, TERRACE_FIELDS, riverCenterX } from "./valley-world-map.js";
import { drawMapRoads } from "./route-ribbon.js";
import { wrapValleyText } from "./landmark-lore.js";

export function formatValleyClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function hudPanel(ctx, x, y, w, h, radius = 16) {
  ctx.fillStyle = "rgba(23,37,28,0.86)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill();
  ctx.strokeStyle = "rgba(255,210,63,0.75)";
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

export function drawTaskBanner(ctx, view, state, target) {
  ctx.save();
  const w = 620, x = 22, y = 20;
  hudPanel(ctx, x, y, w, 104);
  ctx.fillStyle = "#ffd23f";
  ctx.font = "900 20px system-ui, sans-serif";
  ctx.textAlign = "left";
  const task = state.tasks[state.taskIndex];
  ctx.fillText(task ? `TASK ${state.taskIndex + 1}/6 · ${state.phase === "collect" ? "COLLECT" : "DELIVER"}` : "ALL TASKS DONE", x + 22, y + 34);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 30px system-ui, sans-serif";
  ctx.fillText(task ? `${task.icon} ${task.item} → ${target.name}` : "🏮 Festival saved!", x + 22, y + 70);
  ctx.fillStyle = "#ffe9a8";
  ctx.font = "700 19px system-ui, sans-serif";
  const dist = target ? Math.round(Math.hypot(target.x - state.player.x, target.y - state.player.y)) : 0;
  ctx.fillText(task ? `${target.place} · ${dist} m · follow the golden ribbon` : "The valley lights its lanterns", x + 22, y + 94);
  ctx.restore();
}

export function drawDayClockAndScore(ctx, view, state) {
  ctx.save();
  const w = 300, x = view.w - w - 22, y = 20;
  hudPanel(ctx, x, y, w, 118);
  ctx.textAlign = "right";
  ctx.fillStyle = state.timeLeft < 75 ? "#ff8a5c" : "#ffffff";
  ctx.font = "900 38px system-ui, sans-serif";
  ctx.fillText(`☀ ${formatValleyClock(state.timeLeft)}`, x + w - 20, y + 46);
  ctx.font = "800 20px system-ui, sans-serif";
  ctx.fillStyle = "#ffe9a8";
  ctx.fillText(`Score ${state.score} · ✨ ${state.fireflies.filter((f) => f.taken).length}/12`, x + w - 20, y + 76);
  ctx.fillStyle = "#cfe3c8";
  ctx.font = "700 17px system-ui, sans-serif";
  ctx.fillText(`Landmarks ${state.journal.discovered.size}/8 · M = map`, x + w - 20, y + 98);
  // Daylight bar draining toward dusk.
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath(); ctx.roundRect(x + 18, y + 104, w - 36, 8, 4); ctx.fill();
  ctx.fillStyle = "#ffd23f";
  ctx.beginPath(); ctx.roundRect(x + 18, y + 104, (w - 36) * Math.max(0, state.timeLeft / state.dayLength), 8, 4); ctx.fill();
  ctx.restore();
}

export function drawCourierMeters(ctx, view, state) {
  ctx.save();
  const x = 22, y = view.h - 152;
  hudPanel(ctx, x, y, 330, 74);
  ctx.textAlign = "left";
  ctx.font = "800 17px system-ui, sans-serif";
  ctx.fillStyle = "#ffe9a8";
  const modeLabel = state.mode === "boat" ? "⛵ Perahu Bambu — river only"
    : state.mode === "cart" ? "🛺 Gerobak Motor — roads are fast" : "🚶 On foot — paths & bunds";
  ctx.fillText(modeLabel, x + 18, y + 28);
  // Stamina (foot) or fuel (cart) bar.
  const frac = state.mode === "cart" ? state.vehicles.cart.fuel : state.player.stamina;
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath(); ctx.roundRect(x + 18, y + 40, 294, 14, 7); ctx.fill();
  ctx.fillStyle = frac < 0.22 ? "#ff8a5c" : state.mode === "cart" ? "#ffb84d" : "#7ed37e";
  ctx.beginPath(); ctx.roundRect(x + 18, y + 40, 294 * Math.max(0, Math.min(1, frac)), 14, 7); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 14px system-ui, sans-serif";
  ctx.fillText(state.mode === "cart" ? "FUEL" : "STAMINA · Shift sprint", x + 18, y + 68);
  ctx.restore();
}

export function drawControlsStrip(ctx, view, state) {
  ctx.save();
  ctx.font = "700 17px system-ui, sans-serif";
  ctx.textAlign = "center";
  const label = "WASD move · Shift sprint · Space hop · E talk/deliver · F boat/cart · M map · P pause · R restart";
  const w = ctx.measureText(label).width + 36;
  hudPanel(ctx, (view.w - w) / 2, view.h - 46, w, 34, 17);
  ctx.fillStyle = "#f6ecd7";
  ctx.fillText(label, view.w / 2, view.h - 23);
  ctx.restore();
}

export function drawInteractPrompt(ctx, view, prompt) {
  if (!prompt) return;
  ctx.save();
  ctx.font = "900 24px system-ui, sans-serif";
  ctx.textAlign = "center";
  const w = ctx.measureText(prompt).width + 48;
  const x = (view.w - w) / 2, y = view.h - 168;
  ctx.fillStyle = "#ffd23f";
  ctx.beginPath(); ctx.roundRect(x, y, w, 46, 23); ctx.fill();
  ctx.strokeStyle = "#5c4303";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#3a2c04";
  ctx.fillText(prompt, view.w / 2, y + 31);
  ctx.restore();
}

function paintMapBase(ctx, rect) {
  const toMap = (x, y) => ({
    x: rect.x + (x / WORLD.width) * rect.w,
    y: rect.y + (y / WORLD.height) * rect.h,
  });
  ctx.save();
  ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 14); ctx.clip();
  ctx.fillStyle = "#79b657";
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  // Terrace mirrors.
  for (const field of TERRACE_FIELDS) {
    const a = toMap(field.x, field.y), b = toMap(field.x + field.w, field.y + field.h);
    ctx.fillStyle = "#a5dcc8";
    ctx.beginPath(); ctx.roundRect(a.x, a.y, b.x - a.x, b.y - a.y, 8); ctx.fill();
    ctx.strokeStyle = "#4e7d3a";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Coffee and tea gardens.
  for (const [gx, gy, color] of [[2050, 560, "#6d4c2f"], [2220, 1330, "#4c9455"]]) {
    const c = toMap(gx, gy);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, rect.w * 0.1, rect.h * 0.13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // The river, drawn from the same centre-line function as the ground.
  ctx.beginPath();
  for (let y = 0; y <= WORLD.height; y += 40) {
    const p = toMap(riverCenterX(y) - 82, y);
    if (y === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  for (let y = WORLD.height; y >= 0; y -= 40) {
    const p = toMap(riverCenterX(y) + 82, y);
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.fillStyle = "#2e86ab";
  ctx.fill();
  drawMapRoads(ctx, toMap, rect.w / WORLD.width);
  // Bridges.
  for (const bridgeY of [430, 1180]) {
    const a = toMap(riverCenterX(bridgeY) - 155, bridgeY - 40);
    const b = toMap(riverCenterX(bridgeY) + 155, bridgeY + 40);
    ctx.fillStyle = "#c8a06a";
    ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
  }
  ctx.restore();
  return toMap;
}

export function drawMinimap(ctx, view, state, target, time) {
  const w = 252, h = 172, x = view.w - w - 22, y = view.h - h - 58;
  ctx.save();
  hudPanel(ctx, x - 8, y - 34, w + 16, h + 46, 16);
  ctx.fillStyle = "#ffe9a8";
  ctx.font = "900 17px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("🗺 LANTERN TERRACES", x, y - 12);
  const toMap = paintMapBase(ctx, { x, y, w, h });
  // District dots.
  for (const district of DISTRICTS) {
    const p = toMap(district.x, district.y);
    ctx.fillStyle = district.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.6; ctx.stroke();
  }
  // Vehicles.
  for (const vehicle of [state.vehicles.boat, state.vehicles.cart]) {
    const p = toMap(vehicle.x, vehicle.y);
    ctx.fillStyle = vehicle.kind === "boat" ? "#bfe6f2" : "#ffb84d";
    ctx.fillRect(p.x - 5, p.y - 4, 10, 8);
    ctx.strokeStyle = "#263238"; ctx.lineWidth = 1.6; ctx.strokeRect(p.x - 5, p.y - 4, 10, 8);
  }
  // Task diamond and courier arrow.
  if (target) {
    const p = toMap(target.x, target.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = "#ffd23f";
    ctx.strokeStyle = "#5c4303"; ctx.lineWidth = 2;
    const s = 8 + Math.sin(time * 4.2) * 1.6;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.strokeRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }
  const me = toMap(state.player.x, state.player.y);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#b84a39";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(me.x, me.y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#b84a39";
  ctx.beginPath(); ctx.arc(me.x, me.y, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawFullValleyMap(ctx, view, state, target, legs, time) {
  ctx.save();
  ctx.fillStyle = "rgba(18,30,22,0.88)";
  ctx.fillRect(0, 0, view.w, view.h);
  const rect = { x: 90, y: 146, w: 880, h: 492 };
  hudPanel(ctx, 64, 40, 1152, 622, 22);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 36px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("🗺 Map of Lantern Terraces", 96, 88);
  ctx.fillStyle = "#ffe9a8";
  ctx.font = "700 19px system-ui, sans-serif";
  ctx.fillText("Golden ribbon = suggested route · dashed = footpath · brown = cart road · blue = boat river", 96, 120);
  const toMap = paintMapBase(ctx, rect);
  // Suggested route legs in gold.
  if (legs && legs.length > 1) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const [width, style] of [[11, "rgba(43,32,10,0.6)"], [7, "#ffd23f"]]) {
      ctx.beginPath();
      legs.forEach((leg, i) => {
        const p = toMap(leg.x, leg.y);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.setLineDash([16, 11]);
      ctx.lineDashOffset = -time * 40;
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }
  // Named districts with labels.
  ctx.textAlign = "center";
  for (const district of DISTRICTS) {
    const p = toMap(district.x, district.y);
    ctx.fillStyle = district.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill();
    if (district.id === "tower-hill") continue; // the task label names this hill
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.font = "900 19px system-ui, sans-serif";
    const w = ctx.measureText(district.name).width + 18;
    const labelY = district.id === "coffee" ? p.y + 20 : p.y - 42;
    ctx.fillStyle = "rgba(23,37,28,0.85)";
    ctx.beginPath(); ctx.roundRect(p.x - w / 2, labelY, w, 26, 13); ctx.fill();
    ctx.fillStyle = "#fff6d8";
    ctx.fillText(district.name, p.x, labelY + 19);
  }
  // Landmarks: discovered gold, undiscovered hollow.
  ctx.font = "900 19px system-ui, sans-serif";
  for (const landmark of LANDMARKS) {
    if (landmark.id === "volcano") continue;
    const p = toMap(landmark.x, landmark.y);
    const found = state.journal.discovered.has(landmark.id);
    ctx.fillStyle = found ? "#ffd23f" : "rgba(255,255,255,0.25)";
    ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#5c4303"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#3a2c04";
    ctx.fillText(landmark.icon, p.x, p.y + 7);
    if (found && landmark.id !== "market-gate") {
      ctx.font = "700 15px system-ui, sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "rgba(23,37,28,0.9)";
      ctx.lineWidth = 4;
      ctx.strokeText(landmark.name, p.x, p.y + 30);
      ctx.fillText(landmark.name, p.x, p.y + 30);
      ctx.font = "900 19px system-ui, sans-serif";
    }
  }
  // Fireflies, vehicles, target, courier.
  for (const firefly of state.fireflies) {
    if (firefly.taken) continue;
    const p = toMap(firefly.x, firefly.y);
    ctx.fillStyle = "#ffe27a";
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
  }
  for (const vehicle of [state.vehicles.boat, state.vehicles.cart]) {
    const p = toMap(vehicle.x, vehicle.y);
    ctx.font = "22px system-ui, sans-serif";
    ctx.fillText(vehicle.kind === "boat" ? "⛵" : "🛺", p.x, p.y + 8);
  }
  if (target) {
    const p = toMap(target.x, target.y);
    ctx.save();
    ctx.translate(p.x, p.y - 16 - Math.sin(time * 3.4) * 4);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = "#ffd23f";
    ctx.strokeStyle = "#5c4303"; ctx.lineWidth = 3;
    ctx.fillRect(-13, -13, 26, 26);
    ctx.strokeRect(-13, -13, 26, 26);
    ctx.restore();
    ctx.font = "900 20px system-ui, sans-serif";
    ctx.fillStyle = "#ffd23f";
    ctx.strokeStyle = "rgba(23,37,28,0.95)";
    ctx.lineWidth = 5;
    const label = `${target.verb}: ${target.name} · ${target.place}`;
    ctx.strokeText(label, p.x, p.y - 46);
    ctx.fillText(label, p.x, p.y - 46);
  }
  const me = toMap(state.player.x, state.player.y);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#b84a39";
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(me.x, me.y, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#b84a39";
  ctx.beginPath(); ctx.arc(me.x, me.y, 5, 0, Math.PI * 2); ctx.fill();
  ctx.font = "900 18px system-ui, sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "rgba(23,37,28,0.95)";
  ctx.lineWidth = 5;
  ctx.strokeText("YOU · courier", me.x, me.y + 36);
  ctx.fillText("YOU · courier", me.x, me.y + 36);
  // Side ledger: tasks, discoveries, route advice.
  const lx = 1000;
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd23f";
  ctx.font = "900 23px system-ui, sans-serif";
  ctx.fillText("Delivery ledger", lx, 150);
  ctx.font = "700 18px system-ui, sans-serif";
  state.tasks.forEach((task, i) => {
    const done = i < state.taskIndex;
    const active = i === state.taskIndex;
    ctx.fillStyle = done ? "#7ed37e" : active ? "#ffffff" : "rgba(246,236,215,0.55)";
    ctx.fillText(`${done ? "✓" : active ? "◆" : "○"} ${task.item}`, lx, 188 + i * 43);
    ctx.font = "600 15px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,233,168,0.85)";
    ctx.fillText(`   ${task.giver} → ${task.receiver}`, lx, 208 + i * 43);
    ctx.font = "700 18px system-ui, sans-serif";
  });
  const task = state.tasks[state.taskIndex];
  if (task) {
    ctx.fillStyle = "#ffd23f";
    ctx.font = "900 20px system-ui, sans-serif";
    ctx.fillText("Route advice", lx, 478);
    ctx.fillStyle = "#f6ecd7";
    ctx.font = "500 17px system-ui, sans-serif";
    wrapValleyText(ctx, task.hint, lx, 506, 190, 23, 3);
  }
  ctx.fillStyle = "#ffe9a8";
  ctx.font = "800 18px system-ui, sans-serif";
  ctx.fillText(`✨ Fireflies ${state.fireflies.filter((f) => f.taken).length}/12`, lx, 590);
  ctx.fillText(`♜ Landmarks ${state.journal.discovered.size}/8`, lx, 620);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 20px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("M or Esc — back to the valley", view.w / 2, view.h - 26);
  ctx.restore();
}
