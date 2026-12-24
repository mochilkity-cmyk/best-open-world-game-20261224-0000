// courier-tasks.js — the chained delivery ledger of Lantern Terraces.
// Six named villagers hand the courier a parcel; each delivery unlocks the
// next, and the route choice (footpath, road cart, river boat) is the game.

export const COURIER_TASKS = [
  {
    id: "seed-rice", item: "Seed Rice", icon: "🌾",
    giver: "Sari", giverAt: [430, 1180], giverPlace: "Pasar Lampion",
    receiver: "Pandu", receiverAt: [640, 600], receiverPlace: "Sawah Bertingkat",
    ask: "Pandu's top terrace is ready for planting. Carry this seed rice up the footpath before the water rises.",
    thanks: "Just in time — the terrace water is perfect today. Take these lantern wicks to Danu at the stilt village.",
    hint: "Footpath north from the Market Gate is fastest on foot.",
    reward: 120,
  },
  {
    id: "lantern-wicks", item: "Lantern Wicks", icon: "🏮",
    giver: "Pandu", giverAt: [640, 600], giverPlace: "Sawah Bertingkat",
    receiver: "Danu", receiverAt: [960, 700], receiverPlace: "Desa Panggung",
    ask: "Danu relights every stilt-house lantern tonight. The wicks must stay dry — mind the river bank.",
    thanks: "Dry wicks, bright village. Wulan has fresh river fish for the dock keeper Eko.",
    hint: "The terrace bunds are slow; the east footpath is firm ground.",
    reward: 140,
  },
  {
    id: "river-fish", item: "River Fish", icon: "🐟",
    giver: "Wulan", giverAt: [1020, 820], giverPlace: "Desa Panggung",
    receiver: "Eko", receiverAt: [1230, 890], receiverPlace: "Dermaga Bambu",
    ask: "This morning's catch for Eko at the dock. Short walk, but he pays in boat fuel and gossip.",
    thanks: "Still flipping! Take the Perahu Bambu north — Laras at the tower needs lamp oil before dusk.",
    hint: "Eko keeps the bamboo boat. Press F beside it to cast off.",
    reward: 100,
  },
  {
    id: "lamp-oil", item: "Lamp Oil", icon: "🪔",
    giver: "Eko", giverAt: [1230, 890], giverPlace: "Dermaga Bambu",
    receiver: "Laras", receiverAt: [1780, 380], receiverPlace: "Menara Lampion",
    ask: "Lamp oil for the tower keeper. Sail north under the bamboo bridge, then climb Bukit Menara.",
    thanks: "The tower will shine tonight. Tari's coffee seedlings must reach Bukit Teh — the cart road is long but fast.",
    hint: "Boat north, land at the north bridge, then the hill road east.",
    reward: 220,
  },
  {
    id: "coffee-seedlings", item: "Coffee Seedlings", icon: "🌱",
    giver: "Tari", giverAt: [2050, 500], giverPlace: "Kebun Kopi",
    receiver: "Maya", receiverAt: [2220, 1270], receiverPlace: "Bukit Teh",
    ask: "Twelve coffee seedlings for Maya's tea hill. Fragile roots — the Gerobak Motor loves a smooth road.",
    thanks: "Not one leaf bent. Last run: festival lanterns back to Sari at Pasar Lampion before the sky goes dark.",
    hint: "Cart on the east road beats the tea footpath — if your fuel holds.",
    reward: 240,
  },
  {
    id: "festival-lanterns", item: "Festival Lanterns", icon: "✨",
    giver: "Maya", giverAt: [2220, 1270], giverPlace: "Bukit Teh",
    receiver: "Sari", receiverAt: [430, 1180], receiverPlace: "Pasar Lampion",
    ask: "The festival lanterns, finished at last. Cross the whole valley — stone bridge, cart, boat, your call.",
    thanks: "Every lantern home before dark. The valley lights up because of you, courier.",
    hint: "West on the south road over Jembatan Batu Selatan is the classic run.",
    reward: 300,
  },
];

export function currentTaskTarget(task, phase) {
  // phase "collect" walks to the giver, "deliver" walks to the receiver.
  if (!task) return null;
  if (phase === "collect") {
    return { x: task.giverAt[0], y: task.giverAt[1], name: task.giver, place: task.giverPlace, verb: "Collect" };
  }
  return { x: task.receiverAt[0], y: task.receiverAt[1], name: task.receiver, place: task.receiverPlace, verb: "Deliver" };
}

export function taskLedgerLine(taskIndex, phase) {
  const task = COURIER_TASKS[taskIndex];
  if (!task) return "All deliveries complete";
  const target = currentTaskTarget(task, phase);
  return `${target.verb} ${task.item} — ${target.name} · ${target.place}`;
}
