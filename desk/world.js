// The pretend desk: where everything is, and what Pickle's sensors would tell it.
// Distances are centimetres. x goes right, y goes away from you, angles are radians.
import { wrap } from "../mind/mind.js";

export const DESK = { left: -31, right: 31, front: 0, back: 36 };
const START = [
  { id: "mug", name: "blue mug", kind: "mug", x: -20, y: 27, r: 3.6, color: "#4f7fd9" },
  { id: "plant", name: "plant", kind: "plant", x: 23, y: 28, r: 4.2, color: "#d9694a" },
  { id: "books", name: "pile of books", kind: "books", x: 3, y: 31, r: 6, color: "#b04f7a" },
  { id: "ball", name: "red ball", kind: "ball", x: 17, y: 9, r: 1.9, color: "#e5484d", vx: 0, vy: 0 },
];

export function newWorld() {
  return { x: -4, y: 15, angle: -Math.PI / 2, things: START.map((t) => ({ ...t })), dark: false, forward: 0, turn: 0, near: null };
}

const COLORS = ["#8a63d2", "#e58f3c", "#3da5a0", "#d65a8a", "#5b8def", "#c9a227"];
export function addThing(world, name) {
  let seed = 0; for (const ch of name) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  let best = { gap: -1 };
  for (let i = 0; i < 60; i++) {                       // look for the emptiest spot
    const x = -25 + Math.random() * 50, y = 6 + Math.random() * 25;
    const gap = Math.min(Math.hypot(x - world.x, y - world.y) - 8, ...world.things.map((t) => Math.hypot(t.x - x, t.y - y) - t.r - 4));
    if (gap > best.gap) best = { gap, x, y };
  }
  const thing = { id: "new-" + name.toLowerCase(), name, kind: ["box", "toy", "tower"][seed % 3], x: best.x ?? 0, y: best.y ?? 10, r: 3, color: COLORS[seed % COLORS.length] };
  world.things = [...world.things.filter((t) => t.id !== thing.id), thing];
  return thing;
}

/** Bearing (left is positive) and distance from Pickle to a point. */
export function towards(world, x, y) {
  return { bearing: wrap(Math.atan2(y - world.y, x - world.x) - world.angle), dist: Math.hypot(x - world.x, y - world.y) };
}

export function senses(world, hour) {
  return {
    hour, dark: world.dark,
    person: towards(world, 0, 1),
    things: world.things.map((t) => { const p = towards(world, t.x, t.y); return { id: t.id, name: t.name, kind: t.kind, bearing: p.bearing, dist: p.dist }; }),
  };
}

const onDesk = (x, y) => x > DESK.left && x < DESK.right && y > DESK.front && y < DESK.back;
/** The four sensors underneath, two in the front feet and two at the back. True means no desk below. */
export function edges(world) {
  const at = (ahead, side) => {
    const c = Math.cos(world.angle), s = Math.sin(world.angle);
    return !onDesk(world.x + c * ahead - s * side, world.y + s * ahead + c * side);
  };
  return { left: at(6.3, 3.9), right: at(6.3, -3.9), rearLeft: at(-4.6, 2.6), rearRight: at(-4.6, -2.6) };
}

export function moveWorld(world, dt, wheels) {
  const k = 1 - Math.exp(-dt * 9);                     // motors take a moment to speed up
  world.forward += (wheels.forward - world.forward) * k;
  world.turn += (wheels.turn - world.turn) * k;
  world.angle = wrap(world.angle + world.turn * dt);
  world.x += Math.cos(world.angle) * world.forward * dt;
  world.y += Math.sin(world.angle) * world.forward * dt;
  world.near = null;
  let closest = 10;
  for (const t of world.things) {
    let dx = world.x - t.x, dy = world.y - t.y, d = Math.hypot(dx, dy) || 0.01, gap = d - t.r - 5;
    if (gap < 0) {
      if (t.kind === "ball") {                          // boot it
        const push = 14 + Math.abs(world.forward) * 1.6;
        t.vx = (-dx / d) * push; t.vy = (-dy / d) * push; t.x += (dx / d) * gap; t.y += (dy / d) * gap;
      } else { world.x -= (dx / d) * gap; world.y -= (dy / d) * gap; }
    }
    if (d - t.r < closest) { closest = d - t.r; world.near = t; }
    if (t.kind === "ball") {
      t.x += t.vx * dt; t.y += t.vy * dt; const slow = Math.exp(-dt * 0.9); t.vx *= slow; t.vy *= slow;
      for (const o of world.things) if (o !== t) {
        const ox = t.x - o.x, oy = t.y - o.y, od = Math.hypot(ox, oy) || 0.01, g = od - o.r - t.r;
        if (g < 0) { t.x -= (ox / od) * g; t.y -= (oy / od) * g; const v = Math.hypot(t.vx, t.vy) * 0.6; t.vx = (ox / od) * v; t.vy = (oy / od) * v; }
      }
      const e = 2.5;                                    // a raised rim keeps the ball on
      if (t.x < DESK.left + e) { t.x = DESK.left + e; t.vx = Math.abs(t.vx) * 0.7; }
      if (t.x > DESK.right - e) { t.x = DESK.right - e; t.vx = -Math.abs(t.vx) * 0.7; }
      if (t.y < DESK.front + e) { t.y = DESK.front + e; t.vy = Math.abs(t.vy) * 0.7; }
      if (t.y > DESK.back - e) { t.y = DESK.back - e; t.vy = -Math.abs(t.vy) * 0.7; }
    }
  }
}
