// valley-game.js — Lantern Terraces: a terraced-valley courier open world.
// Cross flooded terraces, a winding river and seven named districts on foot,
// by bamboo boat and by motor cart, delivering six parcels before dusk while
// discovering landmarks and golden fireflies off the golden route ribbon.

import {
  WORLD, VEHICLE_HOME, buildValleyBuildings, buildValleyTrees,
  buildGoldenFireflies, buildValleyVillagers, terrainAt, riverCenterX,
} from "./valley-world-map.js";
import { COURIER_TASKS, currentTaskTarget } from "./courier-tasks.js";
import { suggestedRouteLegs, drawRouteRibbon, drawTaskEdgeArrow } from "./route-ribbon.js";
import { createCourier, updateCourierOnFoot, drawCourier, drawVillager } from "./character-controller.js";
import {
  createValleyVehicles, updateBoatCrossing, updateCartCrossing,
  drawBambooBoat, drawMotorCart, refuelCartAtDock,
} from "./vehicle-crossing.js";
import {
  paintValleyGround, drawValleyBuilding, drawValleyTree, drawGoldenFirefly,
  drawLanternTower, drawThreeStepFalls, drawGiantBanyan,
  drawOldWaterwheel, drawMarketGate,
} from "./terrain-painter.js";
import {
  createLandmarkJournal, checkLandmarkDiscovery,
  updateLandmarkToast, drawLandmarkToast, wrapValleyText,
} from "./landmark-lore.js";
import {
  drawTaskBanner, drawDayClockAndScore, drawCourierMeters,
  drawControlsStrip, drawInteractPrompt, drawMinimap, drawFullValleyMap,
  formatValleyClock,
} from "./minimap-hud.js";
import { DAY_LENGTH_SECONDS, drawValleySky, applyDuskShade } from "./day-cycle.js";
import { ValleySoundWeaver } from "./sound-weaver.js";

const VIEW = { w: 1280, h: 720, horizon: 118, groundCenterY: 419, tilt: 0.78 };
const canvas = document.getElementById("lantern-valley");
const ctx = canvas.getContext("2d");
const sound = new ValleySoundWeaver();

const buildings = buildValleyBuildings();
const trees = buildValleyTrees(buildings);

function freshValleyState() {
  return {
    screen: "title", // title | playing | paused | map | dialog | won | lost
    player: createCourier(640, 1235),
    vehicles: createValleyVehicles(VEHICLE_HOME),
    mode: "foot", // foot | boat | cart
    tasks: COURIER_TASKS,
    taskIndex: 0,
    phase: "collect",
    carrying: false,
    score: 0,
    dayLength: DAY_LENGTH_SECONDS,
    timeLeft: DAY_LENGTH_SECONDS,
    elapsed: 0,
    fireflies: buildGoldenFireflies(),
    villagers: buildValleyVillagers(),
    journal: createLandmarkJournal(),
    camera: { x: 620, y: 1180 },
    dialog: null,
    particles: [],
    message: null,
    messageT: 0,
    refuelNoteT: 0,
  };
}

let state = freshValleyState();
const keys = new Set();
const mouse = { x: VIEW.w / 2, y: VIEW.h / 2, down: false };
let lastTimestamp = 0;
let shotMode = null;

function projectValley(x, y) {
  return {
    x: x - state.camera.x + VIEW.w / 2,
    y: VIEW.groundCenterY + (y - state.camera.y) * VIEW.tilt,
  };
}

function cameraViewRect() {
  return {
    x0: state.camera.x - 720, x1: state.camera.x + 720,
    y0: state.camera.y - 520, y1: state.camera.y + 520,
  };
}

function dayPhaseNow() {
  return 0.14 + 0.82 * (1 - Math.max(0, state.timeLeft) / state.dayLength);
}

function activeTarget() {
  return currentTaskTarget(state.tasks[state.taskIndex], state.phase);
}

function showValleyMessage(text) {
  state.message = text;
  state.messageT = 3.4;
}

function burstParticles(x, y, colors, count = 34, power = 150) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.sin(i * 12.9898) * 0.4;
    const speed = power * (0.35 + ((i * 37) % 10) / 14);
    state.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 70,
      life: 0.9 + ((i * 13) % 10) / 16, maxLife: 1.4,
      color: colors[i % colors.length], size: 3 + (i % 4),
    });
  }
}

function readCourierInput() {
  let ax = 0, ay = 0;
  if (keys.has("a") || keys.has("arrowleft")) ax -= 1;
  if (keys.has("d") || keys.has("arrowright")) ax += 1;
  if (keys.has("w") || keys.has("arrowup")) ay -= 1;
  if (keys.has("s") || keys.has("arrowdown")) ay += 1;
  if (ax === 0 && ay === 0 && mouse.down && state.screen === "playing") {
    // Hold the mouse to steer toward the pointer — keyboard stays primary.
    const worldX = state.camera.x + (mouse.x - VIEW.w / 2);
    const worldY = state.camera.y + (mouse.y - VIEW.groundCenterY) / VIEW.tilt;
    const dx = worldX - state.player.x, dy = worldY - state.player.y;
    const len = Math.hypot(dx, dy);
    if (len > 36) { ax = dx / len; ay = dy / len; }
  }
  const len = Math.hypot(ax, ay);
  if (len > 1) { ax /= len; ay /= len; }
  return {
    ax, ay,
    sprint: keys.has("shift"),
    hop: keys.has(" "),
  };
}

function nearestVillager(maxDist = 135) {
  let best = null, bestDist = maxDist;
  for (const villager of state.villagers) {
    const d = Math.hypot(villager.x - state.player.x, villager.y - state.player.y);
    if (d < bestDist) { best = villager; bestDist = d; }
  }
  return best;
}

function interactPromptText() {
  if (state.screen !== "playing") return null;
  const target = activeTarget();
  const villager = nearestVillager();
  if (state.mode === "foot" && villager) {
    if (target && villager.name === target.name) {
      return state.phase === "collect"
        ? `E — Collect ${state.tasks[state.taskIndex].item} from ${villager.name}`
        : `E — Deliver ${state.tasks[state.taskIndex].item} to ${villager.name}`;
    }
    return `E — Talk to ${villager.name}`;
  }
  if (state.mode === "foot") {
    if (Math.hypot(state.vehicles.boat.x - state.player.x, state.vehicles.boat.y - state.player.y) < 180) {
      return "F — Board the Perahu Bambu boat";
    }
    if (Math.hypot(state.vehicles.cart.x - state.player.x, state.vehicles.cart.y - state.player.y) < 105) {
      return "F — Drive the Gerobak Motor cart";
    }
  }
  if (state.mode === "boat") return "F — Step ashore at the nearest bank";
  if (state.mode === "cart") return "F — Park the cart and walk";
  return null;
}

function openValleyDialog(speaker, place, text, onClose) {
  state.dialog = { speaker, place, text, onClose };
  state.screen = "dialog";
}

function talkToVillager(villager) {
  const task = state.tasks[state.taskIndex];
  const target = activeTarget();
  sound.unlockValleyAudio();
  if (task && target && villager.name === target.name && state.phase === "collect") {
    openValleyDialog(villager.name, task.giverPlace, task.ask, () => {
      state.phase = "deliver";
      state.carrying = true;
      sound.playCollectChime();
      showValleyMessage(`Collected ${task.item} — deliver to ${task.receiver} at ${task.receiverPlace}`);
    });
    return;
  }
  if (task && target && villager.name === target.name && state.phase === "deliver") {
    openValleyDialog(villager.name, task.receiverPlace, task.thanks, () => {
      state.carrying = false;
      state.score += task.reward;
      state.taskIndex += 1;
      state.phase = "collect";
      sound.playDeliverFanfare();
      burstParticles(state.player.x, state.player.y - 40,
        ["#ffd23f", "#ff8a5c", "#7ed37e", "#ff6b81", "#bfe6f2"], 46, 190);
      if (state.taskIndex >= state.tasks.length) {
        state.score += Math.round(state.timeLeft) * 2;
        state.screen = "won";
        sound.playWinChoir();
      } else {
        const next = state.tasks[state.taskIndex];
        showValleyMessage(`+${task.reward} · Next: collect ${next.item} from ${next.giver} at ${next.giverPlace}`);
      }
    });
    return;
  }
  const flavour = {
    Sari: "Festival lanterns hang over every stall tonight — if the courier run finishes before dusk.",
    Bimo: "Cart tip: the Gerobak Motor sips fuel on roads and gulps it in the flooded terraces.",
    Rara: "Golden fireflies hide off the ribbon. Twelve of them, if your eyes are sharp.",
    Danu: "Stilt houses, dry feet. The river can rise all it likes.",
    Wulan: "Boat tip: the current pushes south. Rowing north is work; drifting home is a holiday.",
    Eko: "Dock keeper's promise: park the cart by my fuel drums and I will top it up free.",
    Tari: "Coffee seedlings hate bumpy shortcuts. Smooth road, happy roots.",
    Joko: "The tower beacon guides boats home. Laras keeps it lit every single night.",
    Maya: "Tea hill wind smells of rain and jasmine. Best office in the valley.",
    Agus: "Footpaths are dashed on the map. Couriers who read maps arrive before dark.",
    Laras: "From the tower I can see every lantern in the valley wake up at dusk.",
    Pandu: "Terrace bunds are slow going, but the mirror water is worth the wade.",
  };
  openValleyDialog(villager.name, "Lantern Terraces", flavour[villager.name] || "Safe roads, courier.", null);
}

function toggleVehicle() {
  sound.unlockValleyAudio();
  const player = state.player;
  if (state.mode === "boat") {
    const cx = riverCenterX(player.y);
    const bankX = player.x < cx ? cx - 108 : cx + 108;
    player.x = bankX;
    player.vx = 0; player.vy = 0;
    state.mode = "foot";
    sound.playSplash();
    showValleyMessage("Ashore. The Perahu Bambu waits on the river.");
    return;
  }
  if (state.mode === "cart") {
    player.x = state.vehicles.cart.x + 52;
    player.y = state.vehicles.cart.y + 30;
    if (terrainAt(player.x, player.y) === "river") player.x = state.vehicles.cart.x - 52;
    player.vx = 0; player.vy = 0;
    state.mode = "foot";
    showValleyMessage("Cart parked. Fuel gauge remembers where you left it.");
    return;
  }
  const boat = state.vehicles.boat, cart = state.vehicles.cart;
  const boatDist = Math.hypot(boat.x - player.x, boat.y - player.y);
  const cartDist = Math.hypot(cart.x - player.x, cart.y - player.y);
  if (boatDist < 180 && boatDist <= cartDist) {
    state.mode = "boat";
    player.x = boat.x; player.y = boat.y;
    sound.playBoatCreak();
    showValleyMessage("Perahu Bambu — WASD to row. The current pushes south.");
  } else if (cartDist < 105) {
    state.mode = "cart";
    player.x = cart.x; player.y = cart.y;
    sound.playCartPutter();
    showValleyMessage(cart.fuel > 0.05
      ? "Gerobak Motor — fast on roads, thirsty off them."
      : "The cart is out of fuel! Park it by the market or dock drums to refuel.");
  } else {
    sound.playDeniedBuzz();
    showValleyMessage("No vehicle close enough — stand beside the boat or cart, then press F.");
  }
}

function updateValley(dt) {
  if (state.screen !== "playing") return;
  state.elapsed += dt;
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.screen = "lost";
    sound.playLoseDusk();
    return;
  }
  const input = readCourierInput();
  const events = {};
  if (state.mode === "foot") {
    updateCourierOnFoot(state.player, input, dt, buildings, events);
  } else if (state.mode === "boat") {
    updateBoatCrossing(state.vehicles.boat, input, dt, events);
    state.player.x = state.vehicles.boat.x;
    state.player.y = state.vehicles.boat.y;
    state.player.facing = state.vehicles.boat.vx >= 0 ? 1 : -1;
    state.player.moving = Math.hypot(state.vehicles.boat.vx, state.vehicles.boat.vy) > 30;
  } else {
    const cartState = updateCartCrossing(state.vehicles.cart, input, dt, buildings, events);
    state.player.x = state.vehicles.cart.x;
    state.player.y = state.vehicles.cart.y;
    state.player.facing = state.vehicles.cart.vx >= 0 ? 1 : -1;
    state.player.moving = cartState.speed > 30;
    if (!cartState.hasFuel && (input.ax !== 0 || input.ay !== 0)) {
      showValleyMessage("Out of fuel — hop out (F) and push on foot, or refuel at market/dock drums.");
    }
    // Free refuel drums at the market and the dock reward route planning.
    const nearDrums = Math.hypot(state.player.x - 430, state.player.y - 1250) < 240
      || Math.hypot(state.player.x - 1160, state.player.y - 930) < 190;
    if (nearDrums && state.vehicles.cart.fuel < 0.98) {
      refuelCartAtDock(state.vehicles.cart, dt * 0.35);
      if (state.refuelNoteT <= 0) {
        showValleyMessage("⛽ Refuelling free at the drums…");
        state.refuelNoteT = 4;
      }
    }
  }
  if (events.footstep !== undefined) sound.playFootstep(events.footstep);
  if (events.splash) sound.playSplash();
  if (events.putter) sound.playCartPutter();
  if (events.wake) sound.playSplash();
  if (events.bumped) sound.playDeniedBuzz();

  // Villagers stroll deterministic loops around their homes.
  const t = state.elapsed;
  for (const villager of state.villagers) {
    villager.x = villager.homeX + Math.sin(t * 0.14 * villager.speed / 22 + villager.seed) * 62;
    villager.y = villager.homeY + Math.cos(t * 0.11 * villager.speed / 22 + villager.seed * 1.7) * 40;
    if (terrainAt(villager.x, villager.y) === "river") villager.x = villager.homeX;
  }

  // Golden fireflies reward leaving the ribbon.
  for (const firefly of state.fireflies) {
    if (!firefly.taken && Math.hypot(firefly.x - state.player.x, firefly.y - state.player.y) < 52) {
      firefly.taken = true;
      state.score += 60;
      sound.playFireflySparkle();
      burstParticles(firefly.x, firefly.y - 24, ["#ffe27a", "#ffd23f", "#ffffff"], 22, 110);
      showValleyMessage(`✨ Golden firefly! +60 · ${state.fireflies.filter((f) => f.taken).length}/12`);
    }
  }

  checkLandmarkDiscovery(state.journal, state.player, (landmark) => {
    state.score += 80;
    sound.playDiscoveryBell();
    burstParticles(landmark.x, landmark.y - 60, ["#ffd23f", "#ffffff", "#bfe6f2"], 30, 140);
  });
  updateLandmarkToast(state.journal, dt);
  if (state.messageT > 0) state.messageT -= dt;
  if (state.refuelNoteT > 0) state.refuelNoteT -= dt;

  for (const particle of state.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 260 * dt;
    particle.vx *= Math.exp(-1.6 * dt);
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  // Camera follows with velocity lookahead so landmarks pull forward.
  const lookX = state.player.vx * 0.32, lookY = state.player.vy * 0.32;
  const goalX = Math.max(560, Math.min(WORLD.width - 560, state.player.x + lookX));
  const goalY = Math.max(430, Math.min(WORLD.height - 380, state.player.y + lookY));
  const ease = 1 - Math.exp(-4.2 * dt);
  state.camera.x += (goalX - state.camera.x) * ease;
  state.camera.y += (goalY - state.camera.y) * ease;

  sound.updateValleyMusic(dt, true);
}

function drawValleyWorld(time) {
  const sky = drawValleySky(ctx, VIEW, dayPhaseNow(), state.camera.x, time);
  const view = cameraViewRect();
  // The ground plane ends at the horizon: sky, volcano and ridge stay
  // visible above it in every district, pulling the courier north.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, VIEW.horizon - 6, VIEW.w, VIEW.h - VIEW.horizon + 6);
  ctx.clip();
  paintValleyGround(ctx, projectValley, view, time, sky);

  const target = activeTarget();
  if (target && state.screen !== "title") {
    drawRouteRibbon(ctx, projectValley, suggestedRouteLegs(state.player, target), time);
  }

  // Depth-sorted entities: buildings, trees, villagers, vehicles, courier.
  const drawables = [];
  for (const building of buildings) {
    if (building.x > view.x0 - 90 && building.x < view.x1 + 90 && building.y > view.y0 - 90 && building.y < view.y1 + 90) {
      drawables.push({ y: building.y, draw: () => drawValleyBuilding(ctx, projectValley, building, time, sky.lanternGlow) });
    }
  }
  for (const tree of trees) {
    if (tree.x > view.x0 - 70 && tree.x < view.x1 + 70 && tree.y > view.y0 - 70 && tree.y < view.y1 + 70) {
      drawables.push({ y: tree.y, draw: () => drawValleyTree(ctx, projectValley, tree, time) });
    }
  }
  // Tall landmarks depth-sort at their own feet so trees never eat the gate.
  drawables.push({ y: 300, draw: () => drawLanternTower(ctx, projectValley(1780, 300), time, sky.lanternGlow) });
  drawables.push({ y: 250, draw: () => drawThreeStepFalls(ctx, projectValley, time) });
  drawables.push({ y: 1480, draw: () => drawGiantBanyan(ctx, projectValley(850, 1480), time) });
  drawables.push({ y: 430, draw: () => drawOldWaterwheel(ctx, projectValley(1110, 430), time) });
  drawables.push({ y: 1120, draw: () => drawMarketGate(ctx, projectValley(430, 1120), time, sky.lanternGlow) });
  for (const villager of state.villagers) {
    drawables.push({
      y: villager.y,
      draw: () => {
        const p = projectValley(villager.x, villager.y);
        drawVillager(ctx, p.x, p.y, villager, time);
        if (target && villager.name === target.name) {
          ctx.save();
          ctx.font = "900 30px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#ffd23f";
          ctx.strokeStyle = "#5c4303";
          ctx.lineWidth = 5;
          const bobY = p.y - 118 - Math.sin(time * 4) * 5;
          ctx.strokeText("!", p.x, bobY);
          ctx.fillText("!", p.x, bobY);
          ctx.restore();
        }
      },
    });
  }
  const boat = state.vehicles.boat, cart = state.vehicles.cart;
  drawables.push({
    y: boat.y,
    draw: () => {
      const p = projectValley(boat.x, boat.y);
      drawBambooBoat(ctx, p.x, p.y, boat, time, state.mode === "boat");
      if (state.mode === "boat") drawCourier(ctx, p.x, p.y - 18, state.player, state.carrying, time);
    },
  });
  drawables.push({
    y: cart.y,
    draw: () => {
      const p = projectValley(cart.x, cart.y);
      drawMotorCart(ctx, p.x, p.y, cart, time, state.mode === "cart");
      if (state.mode === "cart") drawCourier(ctx, p.x + 14, p.y - 16, state.player, state.carrying, time);
    },
  });
  if (state.mode === "foot") {
    drawables.push({
      y: state.player.y + 1,
      draw: () => {
        const p = projectValley(state.player.x, state.player.y);
        // Golden ring under the courier so the character reads at a glance.
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 3, 30 + Math.sin(time * 4.2) * 3, 13, 0, 0, Math.PI * 2);
        ctx.strokeStyle = "#ffd23f";
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
        drawCourier(ctx, p.x, p.y, state.player, state.carrying, time);
      },
    });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const drawable of drawables) drawable.draw();

  for (const firefly of state.fireflies) drawGoldenFirefly(ctx, projectValley, firefly, time);

  for (const particle of state.particles) {
    const p = projectValley(particle.x, particle.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, particle.life / particle.maxLife));
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
  applyDuskShade(ctx, VIEW, sky);
  return { sky, target };
}

function drawValleyHud(time, target) {
  drawTaskBanner(ctx, VIEW, state, target);
  drawDayClockAndScore(ctx, VIEW, state);
  drawCourierMeters(ctx, VIEW, state);
  drawMinimap(ctx, VIEW, state, target, time);
  drawControlsStrip(ctx, VIEW, state);
  if (target) drawTaskEdgeArrow(ctx, VIEW, state.player, target, time);
  drawInteractPrompt(ctx, VIEW, interactPromptText());
  drawLandmarkToast(ctx, VIEW, state.journal);
  if (state.message && state.messageT > 0) {
    ctx.save();
    ctx.font = "800 21px system-ui, sans-serif";
    ctx.textAlign = "center";
    const w = ctx.measureText(state.message).width + 44;
    ctx.fillStyle = "rgba(23,37,28,0.9)";
    ctx.beginPath(); ctx.roundRect((VIEW.w - w) / 2, 142, w, 42, 21); ctx.fill();
    ctx.strokeStyle = "#ffd23f";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#fff6d8";
    ctx.fillText(state.message, VIEW.w / 2, 170);
    ctx.restore();
  }
}

function drawTitleScreen(time) {
  ctx.save();
  ctx.fillStyle = "rgba(18,30,22,0.45)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 860, h = 520, x = (VIEW.w - w) / 2, y = 92;
  ctx.fillStyle = "rgba(23,37,28,0.94)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 26); ctx.fill();
  ctx.strokeStyle = "#ffd23f";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffb84d";
  ctx.font = "900 30px system-ui, sans-serif";
  ctx.fillText("🏮  A TERRACED-VALLEY COURIER OPEN WORLD  🏮", VIEW.w / 2, y + 58);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 72px system-ui, sans-serif";
  ctx.fillText("LANTERN TERRACES", VIEW.w / 2, y + 132);
  ctx.fillStyle = "#ffe9a8";
  ctx.font = "800 27px system-ui, sans-serif";
  ctx.fillText("Six parcels · seven districts · one river · before dusk", VIEW.w / 2, y + 176);
  ctx.fillStyle = "#f6ecd7";
  ctx.font = "500 22px system-ui, sans-serif";
  const lines = [
    "You are the valley courier. Collect each parcel, choose your route —",
    "footpath, Gerobak Motor cart road, or Perahu Bambu river boat —",
    "and deliver all six before the lanterns light at dusk.",
    "Discover 8 landmarks and 12 golden fireflies off the golden ribbon.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, y + 226 + i * 32));
  ctx.font = "800 21px system-ui, sans-serif";
  ctx.fillStyle = "#cfe3c8";
  ctx.fillText("WASD / arrows move · Shift sprint · Space hop · mouse hold steers", VIEW.w / 2, y + 378);
  ctx.fillText("E talk / collect / deliver · F boat & cart · M full map · P pause · R restart", VIEW.w / 2, y + 410);
  const pulse = 1 + Math.sin(time * 4) * 0.03;
  ctx.save();
  ctx.translate(VIEW.w / 2, y + 466);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = "#ffd23f";
  ctx.beginPath(); ctx.roundRect(-230, -30, 460, 60, 30); ctx.fill();
  ctx.fillStyle = "#3a2c04";
  ctx.font = "900 28px system-ui, sans-serif";
  ctx.fillText("▶  ENTER — START DELIVERING", 0, 10);
  ctx.restore();
  ctx.restore();
}

function drawDialogScreen() {
  if (!state.dialog) return;
  ctx.save();
  ctx.fillStyle = "rgba(18,30,22,0.35)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 880, h = 216, x = (VIEW.w - w) / 2, y = VIEW.h - h - 56;
  ctx.fillStyle = "rgba(255,248,230,0.97)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = "#b84a39";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = "#b84a39";
  ctx.font = "900 30px system-ui, sans-serif";
  ctx.fillText(`${state.dialog.speaker} · ${state.dialog.place}`, x + 34, y + 50);
  ctx.fillStyle = "#33302a";
  ctx.font = "500 25px system-ui, sans-serif";
  wrapValleyText(ctx, state.dialog.text, x + 34, y + 94, w - 68, 34, 3);
  ctx.fillStyle = "#7a5514";
  ctx.font = "900 21px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("E / Enter — continue ▸", x + w - 30, y + h - 24);
  ctx.restore();
}

function drawEndScreen(won) {
  ctx.save();
  ctx.fillStyle = won ? "rgba(30,26,48,0.45)" : "rgba(18,24,40,0.62)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 820, h = 470, x = (VIEW.w - w) / 2, y = 118;
  ctx.fillStyle = "rgba(23,37,28,0.95)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 26); ctx.fill();
  ctx.strokeStyle = won ? "#ffd23f" : "#8a9bb5";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.font = "900 58px system-ui, sans-serif";
  ctx.fillStyle = won ? "#ffd23f" : "#cfe0f2";
  ctx.fillText(won ? "🏮 FESTIVAL SAVED!" : "🌙 DUSK FELL", VIEW.w / 2, y + 86);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 26px system-ui, sans-serif";
  ctx.fillText(won
    ? "Every parcel delivered — the valley lights its lanterns for you."
    : "The lanterns lit without the last parcels. The valley believes in tomorrow.", VIEW.w / 2, y + 132);
  const rows = [
    ["Deliveries", `${Math.min(state.taskIndex, 6)}/6`],
    ["Golden fireflies", `${state.fireflies.filter((f) => f.taken).length}/12`],
    ["Landmarks discovered", `${state.journal.discovered.size}/8`],
    ["Daylight left", formatValleyClock(state.timeLeft)],
    ["FINAL SCORE", `${state.score}`],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 196 + i * 44;
    ctx.font = i === rows.length - 1 ? "900 32px system-ui, sans-serif" : "700 24px system-ui, sans-serif";
    ctx.fillStyle = i === rows.length - 1 ? "#ffd23f" : "#f6ecd7";
    ctx.textAlign = "left";
    ctx.fillText(label, x + 150, ry);
    ctx.textAlign = "right";
    ctx.fillText(value, x + w - 150, ry);
  });
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd23f";
  ctx.beginPath(); ctx.roundRect(VIEW.w / 2 - 220, y + h - 76, 440, 56, 28); ctx.fill();
  ctx.fillStyle = "#3a2c04";
  ctx.font = "900 26px system-ui, sans-serif";
  ctx.fillText("R / Enter — NEW DELIVERY DAY", VIEW.w / 2, y + h - 39);
  ctx.restore();
}

function drawPausedScreen() {
  ctx.save();
  ctx.fillStyle = "rgba(18,30,22,0.6)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 64px system-ui, sans-serif";
  ctx.fillText("⏸ PAUSED", VIEW.w / 2, 330);
  ctx.fillStyle = "#ffe9a8";
  ctx.font = "800 26px system-ui, sans-serif";
  ctx.fillText("P / Esc — resume · M — map · R — restart the day", VIEW.w / 2, 386);
  ctx.restore();
}

function renderValley(time) {
  const { target } = drawValleyWorld(time);
  if (state.screen === "title") {
    drawTitleScreen(time);
    return;
  }
  if (state.screen === "playing" || state.screen === "paused" || state.screen === "dialog") {
    drawValleyHud(time, target);
  }
  if (state.screen === "map") {
    const legs = target ? suggestedRouteLegs(state.player, target) : [];
    drawFullValleyMap(ctx, VIEW, state, target, legs, time);
  } else if (state.screen === "dialog") {
    drawDialogScreen();
  } else if (state.screen === "paused") {
    drawPausedScreen();
  } else if (state.screen === "won") {
    drawEndScreen(true);
  } else if (state.screen === "lost") {
    drawEndScreen(false);
  }
}

function restartValleyDay() {
  const keepScreen = "playing";
  state = freshValleyState();
  state.screen = keepScreen;
  showValleyMessage("New day — collect Seed Rice from Sari at Pasar Lampion");
}

function handleValleyKey(key) {
  sound.unlockValleyAudio();
  if (key === "r" && state.screen !== "title") { restartValleyDay(); return; }
  if (state.screen === "title" && (key === "enter" || key === " ")) {
    state.screen = "playing";
    showValleyMessage("Collect Seed Rice from Sari — follow the golden ribbon");
    return;
  }
  if ((state.screen === "won" || state.screen === "lost") && key === "enter") {
    restartValleyDay();
    return;
  }
  if (state.screen === "dialog" && (key === "e" || key === "enter" || key === " ")) {
    const onClose = state.dialog.onClose;
    state.dialog = null;
    if (state.screen === "dialog") state.screen = "playing";
    if (onClose) onClose();
    return;
  }
  if (key === "m" && (state.screen === "playing" || state.screen === "map" || state.screen === "paused")) {
    state.screen = state.screen === "map" ? "playing" : "map";
    return;
  }
  if ((key === "p" || key === "escape") && (state.screen === "playing" || state.screen === "paused" || state.screen === "map")) {
    state.screen = state.screen === "paused" ? "playing" : state.screen === "map" ? "playing" : "paused";
    return;
  }
  if (state.screen !== "playing") return;
  if (key === "e") {
    if (state.mode !== "foot") {
      showValleyMessage("Hop out first (F) — villagers prefer talking face to face.");
      return;
    }
    const villager = nearestVillager();
    if (villager) talkToVillager(villager);
    else showValleyMessage("Nobody to talk to here — follow the golden ribbon.");
  }
  if (key === "f") toggleVehicle();
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  if (!keys.has(key)) handleValleyKey(key);
  keys.add(key);
  if (event.key === "Shift") keys.add("shift");
});
window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
  if (event.key === "Shift") keys.delete("shift");
});
canvas.addEventListener("pointermove", (event) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = (event.clientX - rect.left) / rect.width * VIEW.w;
  mouse.y = (event.clientY - rect.top) / rect.height * VIEW.h;
});
canvas.addEventListener("pointerdown", (event) => {
  sound.unlockValleyAudio();
  mouse.down = true;
  canvas.setPointerCapture(event.pointerId);
  if (state.screen === "title") handleValleyKey("enter");
  else if (state.screen === "dialog") handleValleyKey("e");
  else if (state.screen === "won" || state.screen === "lost") restartValleyDay();
});
window.addEventListener("pointerup", () => { mouse.down = false; });

// Deterministic screenshot scenes (?shot=cover|map|boat|win): real gameplay
// states with a fixed clock, so stills render the same frame every load.
// Normal play never uses them.
function applyShotScene(name) {
  shotMode = name;
  state.screen = "playing";
  if (name === "cover") {
    state.taskIndex = 0; state.phase = "deliver"; state.carrying = true;
    state.player.x = 605; state.player.y = 1072; state.player.facing = 1;
    state.player.moving = true; state.player.walkPhase = 1.2;
    state.camera.x = 590; state.camera.y = 1095;
    state.timeLeft = 318; state.score = 340;
    state.journal.discovered.add("market-gate");
    state.fireflies.slice(0, 3).forEach((f) => { f.taken = true; });
  } else if (name === "map") {
    state.taskIndex = 3; state.phase = "deliver"; state.carrying = true;
    state.player.x = 1160; state.player.y = 930;
    state.camera.x = 1160; state.camera.y = 930;
    state.timeLeft = 262; state.score = 780;
    ["market-gate", "beringin", "wheel", "bridge-south"].forEach((id) => state.journal.discovered.add(id));
    state.fireflies.slice(0, 5).forEach((f) => { f.taken = true; });
    state.screen = "map";
  } else if (name === "boat") {
    state.taskIndex = 3; state.phase = "deliver"; state.carrying = true;
    state.mode = "boat";
    state.vehicles.boat.x = riverCenterX(735);
    state.vehicles.boat.y = 735;
    state.vehicles.boat.vy = -190;
    state.vehicles.boat.angle = -Math.PI / 2;
    state.player.x = state.vehicles.boat.x;
    state.player.y = 735;
    state.camera.x = state.player.x - 60;
    state.camera.y = 700;
    state.timeLeft = 205; state.score = 860;
    ["market-gate", "beringin", "wheel"].forEach((id) => state.journal.discovered.add(id));
    state.fireflies.slice(0, 6).forEach((f) => { f.taken = true; });
  } else if (name === "win") {
    state.taskIndex = 6; state.phase = "collect"; state.carrying = false;
    state.player.x = 470; state.player.y = 1195; state.player.facing = 1;
    state.camera.x = 520; state.camera.y = 1140;
    state.timeLeft = 150; state.score = 2140;
    burstParticles(430, 1080, ["#ffd23f", "#ff8a5c", "#ff6b81", "#bfe6f2"], 60, 230);
    burstParticles(620, 1160, ["#ffd23f", "#7ed37e", "#ffffff"], 40, 180);
    for (const particle of state.particles) {
      particle.x += particle.vx * 0.55;
      particle.y += particle.vy * 0.55 + 40;
      particle.life = particle.maxLife * 0.8;
    }
    ["market-gate", "beringin", "wheel", "bridge-north", "bridge-south", "tower", "falls"]
      .forEach((id) => state.journal.discovered.add(id));
    state.fireflies.slice(0, 10).forEach((f) => { f.taken = true; });
    state.screen = "won";
  }
}

const shotParam = new URLSearchParams(window.location.search).get("shot");
if (shotParam) applyShotScene(shotParam);

function valleyFrame(timestamp) {
  const dt = Math.min(0.05, lastTimestamp ? (timestamp - lastTimestamp) / 1000 : 0.016);
  lastTimestamp = timestamp;
  if (shotMode) {
    renderValley(12.5);
  } else {
    updateValley(dt);
    renderValley(state.elapsed + (state.screen === "title" ? timestamp / 1000 : 0));
  }
  requestAnimationFrame(valleyFrame);
}
requestAnimationFrame(valleyFrame);

// Play-test hook: lets automated checks read state and warp the courier to a
// villager, then drive the real keyboard path for collect/deliver/vehicle.
window.__valley = {
  get state() { return state; },
  warp(x, y) {
    state.player.x = x; state.player.y = y;
    state.player.vx = 0; state.player.vy = 0;
    state.camera.x = Math.max(560, Math.min(WORLD.width - 560, x));
    state.camera.y = Math.max(430, Math.min(WORLD.height - 380, y));
  },
  summary() {
    return {
      screen: state.screen, mode: state.mode, taskIndex: state.taskIndex,
      phase: state.phase, carrying: state.carrying, score: state.score,
      timeLeft: Math.round(state.timeLeft),
      player: [Math.round(state.player.x), Math.round(state.player.y)],
      fuel: Number(state.vehicles.cart.fuel.toFixed(3)),
      fireflies: state.fireflies.filter((f) => f.taken).length,
      landmarks: state.journal.discovered.size,
    };
  },
};
