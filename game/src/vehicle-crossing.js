// vehicle-crossing.js — the two ways to cross Lantern Terraces faster than
// feet: the Perahu Bambu boat (river only, current-assisted) and the Gerobak
// Motor cart (fast on roads, thirsty for fuel, hopeless in flooded terraces).

import { terrainAt, riverCenterX } from "./valley-world-map.js";
import { moveWithValleyCollision } from "./character-controller.js";

export function createValleyVehicles(home) {
  return {
    boat: { kind: "boat", name: home.boat.name, x: home.boat.x, y: home.boat.y, vx: 0, vy: 0, angle: -Math.PI / 2, wake: 0 },
    cart: { kind: "cart", name: home.cart.name, x: home.cart.x, y: home.cart.y, vx: 0, vy: 0, angle: 0, fuel: 1, putterAcc: 0 },
  };
}

export function updateBoatCrossing(boat, input, dt, events) {
  // The river current always tugs south; rowing north against it is honest
  // work, drifting south with it is a gift. Banks stop the hull.
  const current = 46;
  boat.vx += input.ax * 520 * dt;
  boat.vy += input.ay * 560 * dt + current * dt * 0.55;
  const damp = Math.exp(-1.5 * dt);
  boat.vx *= damp;
  boat.vy *= damp;
  const speed = Math.hypot(boat.vx, boat.vy);
  const top = input.ay > 0 ? 360 : 300;
  if (speed > top) { boat.vx = boat.vx / speed * top; boat.vy = boat.vy / speed * top; }
  moveWithValleyCollision(boat, dt, [], "boat", events);
  // Keep the hull off the banks even where a bridge deck crosses overhead.
  const cx = riverCenterX(boat.y);
  boat.x = Math.max(cx - 58, Math.min(cx + 58, boat.x));
  if (speed > 30) {
    boat.angle = Math.atan2(boat.vy, boat.vx);
    boat.wake += dt * speed;
    if (boat.wake > 90) { boat.wake = 0; events.wake = true; }
  }
  return speed;
}

export function updateCartCrossing(cart, input, dt, buildings, events) {
  const ground = terrainAt(cart.x, cart.y);
  const onRoad = ground === "road" || ground === "bridge" || ground === "plaza";
  const flooded = ground === "terrace";
  const hasFuel = cart.fuel > 0.001;
  const topSpeed = !hasFuel ? 0 : onRoad ? 430 : flooded ? 95 : 210;
  const accel = onRoad ? 760 : 460;
  if (hasFuel) {
    cart.vx += input.ax * accel * dt;
    cart.vy += input.ay * accel * dt;
  }
  const damp = Math.exp(-(onRoad ? 1.1 : 2.4) * dt);
  cart.vx *= damp;
  cart.vy *= damp;
  const speed = Math.hypot(cart.vx, cart.vy);
  if (speed > topSpeed && topSpeed > 0) {
    cart.vx = cart.vx / speed * topSpeed;
    cart.vy = cart.vy / speed * topSpeed;
  }
  moveWithValleyCollision(cart, dt, buildings, "cart", events);
  const driving = (input.ax !== 0 || input.ay !== 0) && hasFuel;
  if (driving) {
    cart.fuel = Math.max(0, cart.fuel - dt * (onRoad ? 0.011 : 0.02));
    cart.putterAcc += dt;
    if (cart.putterAcc > 0.16) { cart.putterAcc = 0; events.putter = true; }
  }
  if (speed > 26) cart.angle = Math.atan2(cart.vy, cart.vx);
  return { speed, onRoad, flooded, hasFuel };
}

export function refuelCartAtDock(cart, amount = 0.65) {
  cart.fuel = Math.min(1, cart.fuel + amount);
  return cart.fuel;
}

export function drawBambooBoat(ctx, sx, sy, boat, time, occupied) {
  ctx.save();
  ctx.translate(sx, sy);
  // Wake rings spreading from the hull.
  ctx.strokeStyle = "rgba(255,255,255,0.4)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const r = 26 + ((time * 26 + i * 22) % 52);
    ctx.beginPath();
    ctx.ellipse(0, 6, r, r * 0.36, 0, 0, Math.PI * 2);
    ctx.globalAlpha = 0.5 - i * 0.14;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.rotate(boat.angle + Math.PI / 2);
  ctx.translate(0, Math.sin(time * 2.1) * 2);
  // Long bamboo hull with upturned prow and stern.
  ctx.fillStyle = "#8a6844";
  ctx.strokeStyle = "#5d4429";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.quadraticCurveTo(20, -30, 17, 18);
  ctx.quadraticCurveTo(15, 46, 0, 56);
  ctx.quadraticCurveTo(-15, 46, -17, 18);
  ctx.quadraticCurveTo(-20, -30, 0, -58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#c8a06a";
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.quadraticCurveTo(13, -24, 11, 16);
  ctx.quadraticCurveTo(10, 38, 0, 46);
  ctx.quadraticCurveTo(-10, 38, -11, 16);
  ctx.quadraticCurveTo(-13, -24, 0, -48);
  ctx.closePath();
  ctx.fill();
  // Woven canopy amidships and a lantern at the prow.
  ctx.fillStyle = "#b84a39";
  ctx.beginPath();
  ctx.roundRect(-15, -14, 30, 30, 8);
  ctx.fill();
  ctx.strokeStyle = "#7e3226";
  ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.moveTo(i * 9, -14); ctx.lineTo(i * 9, 16); ctx.stroke();
  }
  ctx.fillStyle = "#ffd23f";
  ctx.beginPath(); ctx.arc(0, -50, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#7a5514";
  ctx.stroke();
  if (!occupied) {
    ctx.rotate(-(boat.angle + Math.PI / 2));
    drawVehicleNamePlate(ctx, "Perahu Bambu · F", -76);
  }
  ctx.restore();
}

export function drawMotorCart(ctx, sx, sy, cart, time, occupied) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.beginPath();
  ctx.ellipse(0, 4, 34, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(20,34,20,0.32)";
  ctx.fill();
  ctx.rotate(cart.angle);
  const bounce = Math.hypot(cart.vx, cart.vy) > 40 ? Math.sin(time * 26) * 1.6 : 0;
  ctx.translate(0, bounce);
  // Wheels.
  ctx.fillStyle = "#263238";
  for (const [wx, wy] of [[22, 15], [22, -15], [-24, 15], [-24, -15]]) {
    ctx.beginPath(); ctx.arc(wx, wy, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#90a4ae";
    ctx.beginPath(); ctx.arc(wx, wy, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#263238";
  }
  // Teal cab and open cargo bed stacked with parcels and a lantern pole.
  ctx.fillStyle = "#2e86ab";
  ctx.strokeStyle = "#1d5a74";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(2, -19, 34, 38, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#bfe6f2";
  ctx.beginPath(); ctx.roundRect(16, -14, 15, 28, 5); ctx.fill();
  ctx.fillStyle = "#8a6844";
  ctx.beginPath(); ctx.roundRect(-38, -20, 38, 40, 5); ctx.fill();
  ctx.strokeStyle = "#5d4429";
  ctx.stroke();
  const parcels = [[-30, -12, "#d9a441"], [-16, 2, "#c96f2e"], [-28, 8, "#57a773"]];
  for (const [px, py, color] of parcels) {
    ctx.fillStyle = color;
    ctx.fillRect(px, py, 15, 13);
    ctx.strokeStyle = "rgba(60,40,10,0.6)";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(px, py, 15, 13);
  }
  ctx.strokeStyle = "#5d4429";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-36, -18); ctx.lineTo(-36, -44); ctx.stroke();
  ctx.fillStyle = "#ffd23f";
  ctx.beginPath(); ctx.arc(-36, -48, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#7a5514";
  ctx.lineWidth = 2;
  ctx.stroke();
  if (!occupied) {
    ctx.rotate(-cart.angle);
    drawVehicleNamePlate(ctx, "Gerobak Motor · F", -66);
  }
  ctx.restore();
}

function drawVehicleNamePlate(ctx, label, y) {
  ctx.save();
  ctx.font = "800 16px system-ui, sans-serif";
  ctx.textAlign = "center";
  const w = ctx.measureText(label).width + 20;
  ctx.fillStyle = "rgba(23,37,28,0.82)";
  ctx.beginPath(); ctx.roundRect(-w / 2, y - 17, w, 25, 12); ctx.fill();
  ctx.strokeStyle = "#ffd23f";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#fff6d8";
  ctx.fillText(label, 0, y);
  ctx.restore();
}
