// landmark-lore.js — discovery: walking near a named place earns its story.
// Eight landmarks, each with a toast, a chime and score, reward the courier
// who leaves the golden ribbon and notices what the valley offers.

import { LANDMARKS } from "./valley-world-map.js";

export function createLandmarkJournal() {
  return { discovered: new Set(), toast: null, toastT: 0 };
}

export function checkLandmarkDiscovery(journal, player, onDiscover) {
  for (const landmark of LANDMARKS) {
    if (journal.discovered.has(landmark.id)) continue;
    if (Math.hypot(player.x - landmark.x, player.y - landmark.y) < landmark.r) {
      journal.discovered.add(landmark.id);
      journal.toast = landmark;
      journal.toastT = 5.2;
      onDiscover(landmark);
      return landmark;
    }
  }
  return null;
}

export function updateLandmarkToast(journal, dt) {
  if (journal.toastT > 0) journal.toastT -= dt;
  if (journal.toastT <= 0) journal.toast = null;
}

export function drawLandmarkToast(ctx, view, journal) {
  if (!journal.toast) return;
  const landmark = journal.toast;
  const alpha = Math.min(1, journal.toastT / 0.6, (5.2 - journal.toastT) / 0.35 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const w = 640, h = 104, x = (view.w - w) / 2, y = view.h - h - 104;
  ctx.fillStyle = "rgba(23,37,28,0.92)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = "#ffd23f";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#ffd23f";
  ctx.font = "900 21px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`${landmark.icon}  DISCOVERED · ${landmark.name}`, x + 26, y + 36);
  ctx.fillStyle = "#ffe9a8";
  ctx.font = "700 17px system-ui, sans-serif";
  ctx.fillText(landmark.sub, x + 26, y + 60);
  ctx.fillStyle = "#f6ecd7";
  ctx.font = "500 17px system-ui, sans-serif";
  wrapValleyText(ctx, landmark.lore, x + 26, y + 84, w - 52, 21, 1);
  ctx.restore();
}

export function wrapValleyText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const words = text.split(" ");
  let line = "", lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines) return lines;
      line = word;
    } else line = trial;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
  return lines + 1;
}

export function landmarkJournalLine(journal) {
  return `Landmarks ${journal.discovered.size}/${LANDMARKS.length}`;
}
