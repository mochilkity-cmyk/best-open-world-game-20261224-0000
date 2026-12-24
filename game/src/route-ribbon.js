// route-ribbon.js — wayfinding: the golden ribbon on the ground, the edge
// arrow toward the task, and the suggested route legs drawn on the full map.

import { ROADS, FOOT_PATHS, riverCenterX } from "./valley-world-map.js";

export function suggestedRouteLegs(from, target) {
  // A readable suggested route: snap to the nearest road/path waypoint chain
  // by picking the bridge that keeps the river crossing honest.
  const legs = [{ x: from.x, y: from.y }];
  const fromWest = from.x < riverCenterX(from.y);
  const targetWest = target.x < riverCenterX(target.y);
  if (fromWest !== targetWest) {
    const bridgeY = Math.abs(from.y - 430) + Math.abs(target.y - 430)
      < Math.abs(from.y - 1180) + Math.abs(target.y - 1180) ? 430 : 1180;
    legs.push({ x: riverCenterX(bridgeY) - 190, y: bridgeY });
    legs.push({ x: riverCenterX(bridgeY) + 190, y: bridgeY });
  }
  legs.push({ x: target.x, y: target.y });
  return legs;
}

export function drawRouteRibbon(ctx, project, legs, time, color = "#ffd23f") {
  if (legs.length < 2) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Dark casing first so the ribbon reads over bright terraces and water.
  for (const [width, style, dash] of [
    [13, "rgba(43,32,10,0.55)", []],
    [8, color, [16, 13]],
    [3, "#fff6d8", [16, 13]],
  ]) {
    ctx.beginPath();
    legs.forEach((leg, i) => {
      const p = project(leg.x, leg.y);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    ctx.setLineDash(dash);
    ctx.lineDashOffset = -time * 46;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Pulsing destination ring with the parcel diamond.
  const end = project(legs[legs.length - 1].x, legs[legs.length - 1].y);
  const pulse = 1 + Math.sin(time * 4.2) * 0.16;
  ctx.beginPath();
  ctx.ellipse(end.x, end.y, 30 * pulse, 15 * pulse, 0, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.save();
  ctx.translate(end.x, end.y - 58 - Math.sin(time * 3.4) * 6);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = color;
  ctx.strokeStyle = "#5c4303";
  ctx.lineWidth = 3;
  ctx.fillRect(-13, -13, 26, 26);
  ctx.strokeRect(-13, -13, 26, 26);
  ctx.restore();
  ctx.restore();
}

export function drawTaskEdgeArrow(ctx, view, player, target, time) {
  const dx = target.x - player.x, dy = target.y - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 420) return;
  const angle = Math.atan2(dy * 0.78, dx);
  const cx = view.w / 2, cy = view.h / 2;
  const rx = view.w / 2 - 86, ry = view.h / 2 - 96;
  const x = cx + Math.cos(angle) * rx;
  const y = cy + Math.sin(angle) * ry;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = "#ffd23f";
  ctx.strokeStyle = "#5c4303";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(26 + Math.sin(time * 5) * 4, 0);
  ctx.lineTo(-14, -15);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-14, 15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.font = "800 19px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff6d8";
  ctx.strokeStyle = "rgba(30,24,6,0.85)";
  ctx.lineWidth = 5;
  const label = `${Math.round(dist)} m`;
  ctx.strokeText(label, x, y + 38);
  ctx.fillText(label, x, y + 38);
  ctx.restore();
}

export function drawMapRoads(ctx, toMap, scale) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const line of FOOT_PATHS) {
    ctx.beginPath();
    line.forEach(([x, y], i) => {
      const p = toMap(x, y);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = "rgba(244,230,196,0.85)";
    ctx.lineWidth = Math.max(2, 7 * scale);
    ctx.setLineDash([6, 6]);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const line of ROADS) {
    ctx.beginPath();
    line.forEach(([x, y], i) => {
      const p = toMap(x, y);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = "#8a6844";
    ctx.lineWidth = Math.max(3, 15 * scale);
    ctx.stroke();
    ctx.strokeStyle = "#c8a06a";
    ctx.lineWidth = Math.max(2, 9 * scale);
    ctx.stroke();
  }
  ctx.restore();
}
