// character-controller.js — the courier on foot: weighted acceleration,
// sprint stamina, a hop, and terrain that pushes back (deep river, flooded
// terraces, firm paths). Route choice starts with how the ground feels.

import { WORLD, terrainAt } from "./valley-world-map.js";

export function createCourier(x, y) {
  return {
    x, y, vx: 0, vy: 0, facing: 1, walkPhase: 0, moving: false,
    stamina: 1, hopT: 0, hopHeight: 0, splashCooldown: 0, stepAcc: 0,
  };
}

export function courierGroundSpeed(ground) {
  switch (ground) {
    case "road": case "bridge": case "plaza": return 1.12;
    case "path": return 1.05;
    case "terrace": return 0.55; // wading the flooded bunds is slow work
    case "coffee": case "tea": return 0.82;
    case "forest": return 0.72;
    default: return 0.92;
  }
}

export function updateCourierOnFoot(courier, input, dt, buildings, events) {
  const ground = terrainAt(courier.x, courier.y);
  const wantSprint = input.sprint && courier.stamina > 0.04;
  const sprinting = wantSprint && (input.ax !== 0 || input.ay !== 0);
  if (sprinting) courier.stamina = Math.max(0, courier.stamina - dt * 0.24);
  else courier.stamina = Math.min(1, courier.stamina + dt * 0.16);

  const topSpeed = 235 * courierGroundSpeed(ground) * (sprinting ? 1.55 : 1);
  const accel = ground === "terrace" ? 620 : 980;
  const friction = 7.5;
  courier.vx += input.ax * accel * dt;
  courier.vy += input.ay * accel * dt;
  const damp = Math.exp(-friction * dt * (input.ax === 0 && input.ay === 0 ? 1 : 0.32));
  courier.vx *= damp;
  courier.vy *= damp;
  const speed = Math.hypot(courier.vx, courier.vy);
  if (speed > topSpeed) {
    courier.vx = (courier.vx / speed) * topSpeed;
    courier.vy = (courier.vy / speed) * topSpeed;
  }

  if (input.hop && courier.hopT <= 0) { courier.hopT = 0.42; events.hopped = true; }
  if (courier.hopT > 0) {
    courier.hopT -= dt;
    courier.hopHeight = Math.sin((0.42 - Math.max(0, courier.hopT)) / 0.42 * Math.PI) * 26;
  } else courier.hopHeight = 0;

  moveWithValleyCollision(courier, dt, buildings, "foot", events);
  courier.moving = Math.hypot(courier.vx, courier.vy) > 24;
  if (courier.moving) {
    courier.walkPhase += dt * Math.hypot(courier.vx, courier.vy) * 0.055;
    if (Math.abs(courier.vx) > 8) courier.facing = courier.vx > 0 ? 1 : -1;
    courier.stepAcc += Math.hypot(courier.vx, courier.vy) * dt;
    if (courier.stepAcc > 74 && courier.hopT <= 0) {
      courier.stepAcc = 0;
      events.footstep = ground === "road" || ground === "path" || ground === "bridge" || ground === "plaza";
      if (ground === "terrace") events.splash = true;
    }
  }
  return { ground, sprinting };
}

export function moveWithValleyCollision(body, dt, buildings, mode, events) {
  // Axis-separated movement so the courier slides along walls and riverbanks
  // instead of sticking. mode: "foot" | "boat" | "cart".
  const tryAxis = (nx, ny) => {
    if (nx < 56 || ny < 70 || nx > WORLD.width - 56 || ny > WORLD.height - 56) return false;
    const ground = terrainAt(nx, ny);
    if (mode === "foot" && ground === "river") return false;
    if (mode === "boat" && ground !== "river" && ground !== "bridge") return false;
    if (mode === "cart" && ground === "river") return false;
    if (mode !== "boat") {
      for (const b of buildings) {
        if (Math.abs(nx - b.x) < b.w * 0.52 && Math.abs(ny - b.y) < b.h * 0.55) return false;
      }
    }
    return true;
  };
  const nx = body.x + body.vx * dt;
  if (tryAxis(nx, body.y)) body.x = nx;
  else { if (Math.abs(body.vx) > 120) events.bumped = true; body.vx = 0; }
  const ny = body.y + body.vy * dt;
  if (tryAxis(body.x, ny)) body.y = ny;
  else { if (Math.abs(body.vy) > 120) events.bumped = true; body.vy = 0; }
}

export function drawCourier(ctx, sx, sy, courier, carrying, time) {
  const bob = courier.moving ? Math.abs(Math.sin(courier.walkPhase)) * 4 : Math.sin(time * 2.2) * 1.2;
  const lift = courier.hopHeight;
  ctx.save();
  ctx.translate(sx, sy);
  // Ground shadow shrinks as the hop rises.
  ctx.beginPath();
  ctx.ellipse(0, 2, 17 - lift * 0.18, 7 - lift * 0.08, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(20,34,20,0.35)";
  ctx.fill();
  ctx.translate(0, -lift - bob);
  ctx.scale(courier.facing, 1);
  const swing = courier.moving ? Math.sin(courier.walkPhase) * 11 : 0;
  // Legs in indigo trousers, sandals.
  ctx.strokeStyle = "#2b3a67";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(swing, -2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(-swing, -2); ctx.stroke();
  ctx.fillStyle = "#6b4a2b";
  ctx.fillRect(swing - 6, -5, 13, 5);
  ctx.fillRect(-swing - 6, -5, 13, 5);
  // Batik-orange courier jacket with a cream sash.
  ctx.fillStyle = "#e4572e";
  ctx.beginPath();
  ctx.roundRect(-13, -52, 26, 36, 9);
  ctx.fill();
  ctx.fillStyle = "#f6e7c8";
  ctx.save();
  ctx.beginPath(); ctx.roundRect(-13, -52, 26, 36, 9); ctx.clip();
  ctx.translate(0, -34); ctx.rotate(-0.6); ctx.fillRect(-20, -5, 40, 10);
  ctx.restore();
  // Arms swing opposite the legs; the far arm holds the parcel up.
  ctx.strokeStyle = "#c94f2a";
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-9, -46); ctx.lineTo(-14 - swing * 0.7, -26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(9, -46); ctx.lineTo(16 + swing * 0.7, carrying ? -40 : -26); ctx.stroke();
  ctx.fillStyle = "#c98a5a";
  ctx.beginPath(); ctx.arc(16 + swing * 0.7, carrying ? -42 : -25, 5, 0, Math.PI * 2); ctx.fill();
  if (carrying) {
    ctx.save();
    ctx.translate(20 + swing * 0.7, -56);
    ctx.rotate(Math.sin(time * 3) * 0.06);
    ctx.fillStyle = "#d9a441";
    ctx.strokeStyle = "#7a5514";
    ctx.lineWidth = 2;
    ctx.fillRect(-13, -11, 26, 22);
    ctx.strokeRect(-13, -11, 26, 22);
    ctx.beginPath();
    ctx.moveTo(-13, 0); ctx.lineTo(13, 0);
    ctx.moveTo(0, -11); ctx.lineTo(0, 11);
    ctx.stroke();
    ctx.restore();
  }
  // Head, conical caping hat, determined courier face.
  ctx.fillStyle = "#d69a63";
  ctx.beginPath(); ctx.arc(0, -62, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#263238";
  ctx.beginPath(); ctx.arc(5, -63, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#8a5a33";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(4, -57, 4, 0.15 * Math.PI, 0.75 * Math.PI); ctx.stroke();
  ctx.fillStyle = "#e8c96a";
  ctx.strokeStyle = "#b8933d";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-24, -68);
  ctx.quadraticCurveTo(0, -92, 24, -68);
  ctx.quadraticCurveTo(0, -60, -24, -68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#b84a39";
  ctx.beginPath(); ctx.arc(0, -80, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawVillager(ctx, sx, sy, villager, time) {
  const bob = Math.abs(Math.sin(time * 5 + villager.seed)) * 2.5;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.beginPath();
  ctx.ellipse(0, 2, 13, 5.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(20,34,20,0.3)";
  ctx.fill();
  ctx.translate(0, -bob);
  ctx.fillStyle = villager.color;
  ctx.beginPath();
  ctx.roundRect(-10, -42, 20, 30, 8);
  ctx.fill();
  ctx.fillStyle = "#3d3d5c";
  ctx.fillRect(-8, -14, 6, 13);
  ctx.fillRect(2, -14, 6, 13);
  ctx.fillStyle = "#d69a63";
  ctx.beginPath(); ctx.arc(0, -52, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2b2b3a";
  ctx.beginPath(); ctx.arc(0, -57, 9.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(-9.5, -58, 19, 4);
  ctx.restore();
  // Name plate so task givers read at a glance.
  ctx.save();
  ctx.font = "800 15px system-ui, sans-serif";
  ctx.textAlign = "center";
  const w = ctx.measureText(villager.name).width + 16;
  ctx.fillStyle = "rgba(23,37,28,0.78)";
  ctx.beginPath(); ctx.roundRect(sx - w / 2, sy - 92, w, 22, 11); ctx.fill();
  ctx.fillStyle = "#fff6d8";
  ctx.fillText(villager.name, sx, sy - 76);
  ctx.restore();
}
