// day-cycle.js — one valley day from morning gold to lantern-lit dusk.
// The courier races the light: the sky, sun and lantern glow all read from
// a single dayPhase so screenshots and play share the same clock.

export const DAY_LENGTH_SECONDS = 480; // the delivery day: 8 minutes of light

export function skyPalette(dayPhase) {
  // dayPhase 0 = dawn, 0.45 = midday, 0.85 = dusk, 1 = nightfall (lose).
  const stops = [
    { at: 0.0, top: "#7fb2d9", mid: "#f6c177", low: "#ffe3b3", sun: "#fff3c4", dark: 0.08 },
    { at: 0.35, top: "#5ea9dd", mid: "#a8d8ea", low: "#e8f4d8", sun: "#fffbe8", dark: 0.0 },
    { at: 0.62, top: "#6fa8cf", mid: "#c9d9a8", low: "#f7d9a0", sun: "#ffe9a8", dark: 0.05 },
    { at: 0.85, top: "#4a5a8a", mid: "#e07856", low: "#ffb37a", sun: "#ff9e5e", dark: 0.22 },
    { at: 1.0, top: "#232946", mid: "#4a4a72", low: "#8a6a7a", sun: "#e8e4f0", dark: 0.42 },
  ];
  let a = stops[0], b = stops[stops.length - 1];
  for (let i = 0; i + 1 < stops.length; i++) {
    if (dayPhase >= stops[i].at && dayPhase <= stops[i + 1].at) { a = stops[i]; b = stops[i + 1]; break; }
  }
  const t = (dayPhase - a.at) / Math.max(0.0001, b.at - a.at);
  const mix = (ca, cb) => {
    const pa = [1, 3, 5].map((i) => parseInt(ca.slice(i, i + 2), 16));
    const pb = [1, 3, 5].map((i) => parseInt(cb.slice(i, i + 2), 16));
    const rgb = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
    return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
  };
  return {
    top: mix(a.top, b.top), mid: mix(a.mid, b.mid), low: mix(a.low, b.low),
    sun: mix(a.sun, b.sun), dark: a.dark + (b.dark - a.dark) * t,
    lanternGlow: Math.max(0, (dayPhase - 0.55) / 0.45),
    sunAngle: Math.PI * (0.08 + dayPhase * 0.84),
  };
}

export function drawValleySky(ctx, view, dayPhase, cameraX, time) {
  const sky = skyPalette(dayPhase);
  const horizon = 118;
  const grad = ctx.createLinearGradient(0, 0, 0, horizon + 30);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.62, sky.mid);
  grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.w, horizon + 30);

  // Sun travelling its arc; at dusk it sinks behind Gunung Laras.
  const sunX = view.w * (0.14 + dayPhase * 0.72);
  const sunY = horizon - Math.sin(sky.sunAngle) * 86;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 110);
  glow.addColorStop(0, sky.sun);
  glow.addColorStop(0.25, "rgba(255,236,180,0.55)");
  glow.addColorStop(1, "rgba(255,236,180,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 120, sunY - 120, 240, 240);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 24, 0, Math.PI * 2);
  ctx.fillStyle = sky.sun;
  ctx.fill();

  // Drifting clouds, parallaxed against the camera so the horizon feels far.
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  for (let i = 0; i < 7; i++) {
    const baseX = ((i * 340 + time * (4 + i)) - cameraX * 0.08) % (view.w + 320);
    const x = baseX < -160 ? baseX + view.w + 320 : baseX - 160;
    const y = 22 + (i % 3) * 26;
    const s = 0.8 + (i % 4) * 0.22;
    ctx.beginPath();
    ctx.ellipse(x, y, 58 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 34 * s, y + 4, 42 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 36 * s, y + 5, 38 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gunung Laras, the volcano that anchors every view north, plus ridge lines.
  const volcanoX = view.w * 0.52 - (cameraX - 1300) * 0.05;
  drawMountainSilhouette(ctx, volcanoX, horizon + 26, 560, 128, "#5d6f8e", "#eef2f5");
  drawMountainSilhouette(ctx, volcanoX - 520, horizon + 26, 420, 84, "#6d8266", null);
  drawMountainSilhouette(ctx, volcanoX + 540, horizon + 26, 460, 92, "#647a5e", null);
  // A thin smoke curl from the crater.
  ctx.save();
  ctx.strokeStyle = "rgba(240,240,245,0.65)";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const x = volcanoX + Math.sin(t * 5 + time * 0.7) * 12 * t + t * 34;
    const y = horizon - 104 - t * 52;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
  return sky;
}

function drawMountainSilhouette(ctx, cx, baseY, width, height, color, snow) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - width / 2, baseY);
  ctx.lineTo(cx - width * 0.16, baseY - height * 0.72);
  ctx.lineTo(cx - width * 0.045, baseY - height);
  ctx.lineTo(cx + width * 0.045, baseY - height);
  ctx.lineTo(cx + width * 0.2, baseY - height * 0.66);
  ctx.lineTo(cx + width / 2, baseY);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  // Lit eastern face.
  ctx.beginPath();
  ctx.moveTo(cx, baseY - height);
  ctx.lineTo(cx + width * 0.2, baseY - height * 0.66);
  ctx.lineTo(cx + width / 2, baseY);
  ctx.lineTo(cx + width * 0.08, baseY);
  ctx.closePath();
  ctx.fillStyle = "rgba(255,220,170,0.20)";
  ctx.fill();
  if (snow) {
    ctx.beginPath();
    ctx.moveTo(cx - width * 0.075, baseY - height * 0.88);
    ctx.lineTo(cx - width * 0.045, baseY - height);
    ctx.lineTo(cx + width * 0.045, baseY - height);
    ctx.lineTo(cx + width * 0.08, baseY - height * 0.87);
    ctx.lineTo(cx + width * 0.03, baseY - height * 0.82);
    ctx.lineTo(cx - width * 0.02, baseY - height * 0.85);
    ctx.closePath();
    ctx.fillStyle = snow;
    ctx.fill();
  }
  ctx.restore();
}

export function applyDuskShade(ctx, view, sky) {
  if (sky.dark <= 0.01) return;
  ctx.fillStyle = `rgba(24,28,58,${sky.dark.toFixed(3)})`;
  ctx.fillRect(0, 0, view.w, view.h);
}
