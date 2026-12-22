// Draws the desk. A tiny 3D engine: every shape is a list of flat pieces, sorted
// so the far ones are painted first. The camera looks down from where you sit.
import { DESK } from "./world.js";

const TILT = 0.68, SIN = Math.sin(TILT), COS = Math.cos(TILT);     // how steeply we look down
const SUN = norm([-0.45, -0.55, 0.85]);
function norm(v) { const l = Math.hypot(...v); return v.map((n) => n / l); }

export function view(width, height) {
  const scale = Math.min(width / 65, height / 43);
  return { scale, cx: width / 2, floor: height - scale * 4.6 };
}
export const project = (v, x, y, z = 0) => [v.cx + x * v.scale, v.floor - (y * SIN + z * COS) * v.scale];
export const unproject = (v, px, py) => [(px - v.cx) / v.scale, (v.floor - py) / v.scale / SIN];

function shade(hex, light) {
  const n = parseInt(hex.slice(1), 16), f = (c) => Math.round(Math.max(0, Math.min(255, light < 1 ? c * light : c + (255 - c) * (light - 1))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** Collects pieces in one thing's own directions, then paints them. */
class Shape {
  constructor(x, y, angle = 0, z = 0, size = 1) { Object.assign(this, { x, y, z, size, c: Math.cos(angle), s: Math.sin(angle), bits: [] }); }
  at([f, l, u]) { f *= this.size; l *= this.size; return [this.x + f * this.c - l * this.s, this.y + f * this.s + l * this.c, this.z + u * this.size]; }
  add(bit, middle, lift = 0) { bit.depth = middle[1] * COS - middle[2] * SIN - lift; this.bits.push(bit); }
  flat(points, color, lift = 0, twoSided = false) {
    const p = points.map((q) => this.at(q)), [a, b, c] = p;
    let n = norm([(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])]);
    if (-n[1] * COS + n[2] * SIN <= 0) { if (!twoSided) return; n = n.map((q) => -q); }   // facing away from us
    const sun = Math.max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]);
    const mid = [0, 1, 2].map((i) => p.reduce((t, q) => t + q[i], 0) / p.length);
    this.add({ points: p, fill: shade(color, 0.62 + sun * 0.5) }, mid, lift);
  }
  ball(f, l, u, r, color, lift = 0) { const m = this.at([f, l, u]); this.add({ ball: m, r: r * this.size, color }, m, r * 0.6 + lift); }
  /** A stack of rings: [radius, height] from the bottom up. */
  turned(f, l, rings, color, n = 22) {
    const ring = ([r, u]) => Array.from({ length: n }, (_, i) => [f + r * Math.cos(i / n * 6.2832), l + r * Math.sin(i / n * 6.2832), u]);
    for (let k = 0; k + 1 < rings.length; k++) { const a = ring(rings[k]), b = ring(rings[k + 1]); for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.flat([a[i], a[j], b[j], b[i]], color); } }
    this.flat(ring(rings.at(-1)), color, 0.2);
  }
  box(f0, l0, u0, f1, l1, u1, color, top = color) {
    const p = (f, l, u) => [f, l, u];
    this.flat([p(f0, l0, u1), p(f1, l0, u1), p(f1, l1, u1), p(f0, l1, u1)], top);
    this.flat([p(f1, l0, u0), p(f1, l1, u0), p(f1, l1, u1), p(f1, l0, u1)], color);
    this.flat([p(f0, l1, u0), p(f0, l0, u0), p(f0, l0, u1), p(f0, l1, u1)], color);
    this.flat([p(f0, l0, u0), p(f1, l0, u0), p(f1, l0, u1), p(f0, l0, u1)], color);
    this.flat([p(f1, l1, u0), p(f0, l1, u0), p(f0, l1, u1), p(f1, l1, u1)], color);
  }
  paint(c, v) {
    this.bits.sort((a, b) => b.depth - a.depth);
    c.lineJoin = "round"; c.lineWidth = 0.8;
    for (const b of this.bits) {
      if (b.paint) { b.paint(c, v); continue; }
      if (b.ball) {
        const [x, y] = project(v, ...b.ball), r = b.r * v.scale, g = c.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r);
        g.addColorStop(0, shade(b.color, 1.25)); g.addColorStop(0.6, b.color); g.addColorStop(1, shade(b.color, 0.72));
        c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); continue;
      }
      c.beginPath(); b.points.forEach((q, i) => { const [x, y] = project(v, ...q); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      c.closePath(); c.fillStyle = c.strokeStyle = b.fill; c.fill(); c.stroke();
    }
  }
}

function shadow(c, v, x, y, r, dim = 0.22) {
  const [px, py] = project(v, x + r * 0.25, y + r * 0.12);
  c.fillStyle = `rgba(60,28,20,${dim})`; c.beginPath(); c.ellipse(px, py, r * 1.12 * v.scale, r * 1.05 * SIN * v.scale, 0, 0, 7); c.fill();
}

// Pickle's outline from the front: a round-topped arch, as in the 3D design.
const ARCH = [];
for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; ARCH.push([4.9 * Math.cos(a), 4.7 + 4.5 * Math.sin(a) ** 0.92]); }
ARCH.push([-4.9, 2.2], [-4.2, 1.2], [4.2, 1.2], [4.9, 2.2]);
const GREEN = "#8fd08a", ORANGE = "#ff9d57", CREAM = "#fbf1e2", LENS = "#262a30";

function pickle(world, pose) {
  const b = new Shape(world.x, world.y, world.angle, pose.hop);
  const squash = 1 - pose.breath * 0.012, ring = (f, k) => ARCH.map(([l, u]) => [f, l * k, 5 + (u - 5) * k * squash]);
  const rings = [ring(-4.5, 0.74), ring(-4.1, 0.9), ring(-3.2, 1), ring(2.9, 1), ring(3.7, 0.97), ring(4.2, 0.9)];
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < ARCH.length; i++) { const j = (i + 1) % ARCH.length; b.flat([rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]], GREEN); }
  b.flat([...rings[0]].reverse(), GREEN);
  b.flat(rings.at(-1), GREEN);
  b.flat(ring(4.24, 0.79), LENS, 1);
  // its screen: with this kind of camera, tilting a flat picture is just a slant, so the real face can be pasted on
  if (Math.sin(world.angle) < 0.25) {
    const corner = (l, u) => b.at([4.3, l, u]);
    const p0 = corner(-2.95, 7.15), p1 = corner(2.95, 7.15), p2 = corner(-2.95, 2.75), front = -Math.sin(world.angle) * COS;
    if (front > 0.02) b.add({ paint(c, v) {
      const a = project(v, ...p1), r = project(v, ...p0), d = project(v, ...corner(2.95, 2.75));
      // seen from the front, its left side is on our right
      c.save(); c.transform((a[0] - r[0]) / 320, (a[1] - r[1]) / 320, (project(v, ...p2)[0] - r[0]) / 240, (project(v, ...p2)[1] - r[1]) / 240, r[0], r[1]);
      c.beginPath(); c.roundRect(0, 0, 320, 240, 22); c.clip(); c.drawImage(pose.face, 0, 0, 320, 240); c.restore();
    } }, corner(0, 5), 3);
  }
  // spines
  for (const [f, base, tall] of [[1.6, 2.6, 2.1], [-0.6, 1.9, 1.6], [-2.3, 1.3, 1.1], [-3.5, 0.9, 0.8]]) {
    const top = 9.05 - Math.max(0, -f - 2.6) * 0.35, side = (l) => [[f + base / 2, l, top], [f + base * 0.1, l, top + tall * 0.8], [f - base * 0.25, l, top + tall], [f - base / 2, l, top]];
    const A = side(-0.45), B = side(0.45);
    b.flat(A, ORANGE, 2, true); b.flat(B, ORANGE, 2, true);
    for (let i = 0; i < 3; i++) b.flat([A[i], A[i + 1], B[i + 1], B[i]], ORANGE, 2.2, true);
  }
  for (const s of [-1, 1]) {
    // wheels
    const rim = (r, l) => Array.from({ length: 18 }, (_, i) => [-0.8 + r * Math.cos(i / 18 * 6.2832 * s), l, 2.1 + r * Math.sin(i / 18 * 6.2832 * s)]);
    const inner = rim(2.1, s * 4.5), outer = rim(2.1, s * 5.3);
    for (let i = 0; i < 18; i++) { const j = (i + 1) % 18; b.flat([inner[i], outer[i], outer[j], inner[j]], CREAM, 0.4, true); }
    b.flat(outer, CREAM, 1.5, true); b.flat(rim(1.45, s * 5.34), ORANGE, 2, true);
    for (let i = 0; i < 5; i++) { const a = i * 1.2566 + pose.roll; b.flat(Array.from({ length: 8 }, (_, k) => [-0.8 + 0.75 * Math.cos(a) + 0.36 * Math.cos(k * 0.785), s * 5.38, 2.1 + 0.75 * Math.sin(a) + 0.36 * Math.sin(k * 0.785)]), "#d97b3a", 2.4, true); }
    // feet, with three toes
    b.ball(4.6, s * 3.7, 1.0, 1.25, ORANGE, 1.5);
    for (const t of [-1, 0, 1]) b.ball(5.7, s * 3.7 + t * 0.85, 0.7, 0.62, ORANGE, 2);
    // tiny arms
    const wave = pose.wave * 1.1;
    b.ball(2.2, s * 5.0, 5.2, 0.6, "#7fc27b", 1); b.ball(2.9, s * 5.35, 5.0 + wave * 0.5, 0.5, "#7fc27b", 1.2);
    b.ball(3.5, s * 5.45, 4.9 + wave, 0.34, "#7fc27b", 1.4); b.ball(3.3, s * 5.7, 4.7 + wave, 0.3, "#7fc27b", 1.4);
  }
  // tail
  for (let i = 0; i < 6; i++) b.ball(-4.6 - i * 0.55, pose.wag * i * 0.22, 3.1 + i * i * 0.07, 1.25 - i * 0.16, "#7fc27b", -0.5);
  // the brow over its face
  for (let i = -5; i <= 5; i++) b.ball(4.35, i * 0.62, 8.35 - i * i * 0.05, 0.34, "#7fc27b", 2.5);
  return b;
}

function thing(t) {
  const b = new Shape(t.x, t.y, 0);
  if (t.kind === "mug") {
    for (let i = 0; i <= 8; i++) { const a = -1.4 + i * 0.35; b.ball(3.3 + Math.cos(a) * 1.7, 0, 4 + Math.sin(a) * 2, 0.42, t.color); }
    b.turned(0, 0, [[3, 0], [3.4, 0.6], [3.4, 7.6]], t.color); b.turned(0, 0, [[2.95, 7.62], [2.9, 7.63]], "#5a3320");
  } else if (t.kind === "plant") {
    b.turned(0, 0, [[2.7, 0], [3.6, 5], [3.9, 5.1], [3.9, 6]], t.color); b.turned(0, 0, [[3.3, 6.02], [3.2, 6.05]], "#4b3226");
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, out = 2 + (i % 3) * 1.3, up = 9 + (i * 7 % 5), w = 1.1, f = Math.cos(a), l = Math.sin(a);
      b.flat([[f * 0.5, l * 0.5, 6], [f * out - l * w, l * out + f * w, up * 0.8], [f * (out + 1.4), l * (out + 1.4), up + 1.6], [f * out + l * w, l * out - f * w, up * 0.8]], i % 2 ? "#3f9a5c" : "#58b66f", 0, true);
    }
  } else if (t.kind === "books") {
    b.box(-7, -3.4, 0, 7, 3.4, 1.9, t.color); b.box(-6.2, -3.2, 1.95, 6, 3.1, 3.5, "#2f6f8f"); b.box(-5.6, -2.9, 3.55, 6.2, 2.9, 5, "#f0b429");
  } else if (t.kind === "ball") b.ball(0, 0, t.r, t.r, t.color);
  else if (t.kind === "toy") { b.ball(0, 0, 2.6, 2.6, t.color); b.ball(0, -0.3, 6, 1.9, t.color); b.ball(-1.3, 0, 7.6, 0.7, t.color); b.ball(1.3, 0, 7.6, 0.7, t.color); b.ball(-0.7, -1.7, 6.3, 0.25, "#20242a", 1); b.ball(0.7, -1.7, 6.3, 0.25, "#20242a", 1); }
  else if (t.kind === "tower") b.turned(0, 0, [[2.6, 0], [2.8, 0.5], [2.8, 5.5], [1.6, 6.6], [1.6, 8]], t.color);
  else { b.box(-2.8, -2.6, 0, 2.8, 2.6, 5, t.color); b.box(-0.5, -2.65, 0, 0.5, 2.65, 5.06, "#fff3d6"); }
  return b;
}

const SKY = [[0, "#1c2350", "#34356f"], [5.5, "#3a3a78", "#c77a86"], [8, "#7cc4e8", "#fbd9a6"], [13, "#5cb7ea", "#cfeaf5"], [17, "#6aa9e0", "#ffcf8a"], [19.5, "#6b4c94", "#ff8f6b"], [22, "#1c2350", "#34356f"], [24, "#1c2350", "#34356f"]];
function blend(a, b, t) { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), m = (s) => Math.round(((A >> s) & 255) + (((B >> s) & 255) - ((A >> s) & 255)) * t); return `rgb(${m(16)},${m(8)},${m(0)})`; }

export function drawDesk(c, width, height, world, pose, hour) {
  const v = view(width, height), k = v.scale;
  const day = Math.max(0, Math.min(1, Math.min((hour - 5.5) / 2.5, (21.5 - hour) / 2.5))), lit = world.dark ? 0.12 + day * 0.25 : 1;
  c.fillStyle = "#f08a5d"; c.fillRect(0, 0, width, height);                      // the wall
  const [, back] = project(v, 0, DESK.back + 1.2);
  // window
  const i = Math.max(0, SKY.findIndex((s) => s[0] > hour) - 1), a = SKY[i], b = SKY[i + 1] ?? a, t = (hour - a[0]) / ((b[0] - a[0]) || 1);
  const wx = v.cx - 27 * k, ww = 54 * k, wt = back - 20 * k, wh = 17.5 * k, sky = c.createLinearGradient(0, wt, 0, wt + wh);
  sky.addColorStop(0, blend(a[1], b[1], t)); sky.addColorStop(1, blend(a[2], b[2], t));
  c.fillStyle = "#fff3e0"; c.fillRect(wx - k, wt - k, ww + 2 * k, wh + 2 * k); c.fillStyle = sky; c.fillRect(wx, wt, ww, wh);
  c.save(); c.beginPath(); c.rect(wx, wt, ww, wh); c.clip();
  const orb = day > 0.02 ? (hour - 5.5) / 16 : ((hour + 24 - 21.5) % 24) / 8;
  c.fillStyle = day > 0.02 ? "#fff0b8" : "#f3efe0"; c.beginPath(); c.arc(wx + ww * orb, wt + wh * (0.85 - Math.sin(orb * Math.PI) * 0.6), (day > 0.02 ? 2.6 : 1.9) * k, 0, 7); c.fill();
  c.fillStyle = blend("#2b2d5c", "#79b48d", day); c.beginPath(); c.moveTo(wx, wt + wh); for (let x = 0; x <= 20; x++) c.lineTo(wx + ww * x / 20, wt + wh * (0.86 - 0.07 * Math.sin(x * 0.55) - 0.04 * Math.sin(x * 1.3))); c.lineTo(wx + ww, wt + wh); c.fill();
  c.restore();
  c.fillStyle = "#fff3e0"; c.fillRect(v.cx - 0.5 * k, wt, k, wh);
  // desk top and front edge
  const L = DESK.left - 1.2, R = DESK.right + 1.2, [x0, y0] = project(v, L, DESK.back + 1.2), [x1, y1] = project(v, R, DESK.front - 1.2);
  c.fillStyle = "#c98a5a"; c.beginPath(); c.roundRect(x0, y0, x1 - x0, y1 - y0 + 2.6 * k, 1.6 * k); c.fill();
  c.fillStyle = "#f3cf9c"; c.beginPath(); c.roundRect(x0, y0, x1 - x0, y1 - y0, 1.6 * k); c.fill();
  c.strokeStyle = "#e6b97f"; c.lineWidth = Math.max(1, 0.18 * k);
  for (let y = 4; y < DESK.back; y += 6.4) { c.beginPath(); for (let x = L + 1.5; x <= R - 1.5; x += 2) { const p = project(v, x, y + 0.7 * Math.sin(x * 0.16 + y)); c.lineTo(...p); } c.stroke(); }
  // play mat
  c.fillStyle = "#ee7f66"; { const [mx, my] = project(v, 0, 13); c.beginPath(); c.ellipse(mx, my, 14 * k, 9.5 * SIN * k, 0, 0, 7); c.fill(); c.strokeStyle = "#fbd3b5"; c.lineWidth = 0.5 * k; c.beginPath(); c.ellipse(mx, my, 12.6 * k, 8.2 * SIN * k, 0, 0, 7); c.stroke(); }
  for (const o of world.things) shadow(c, v, o.x, o.y, o.kind === "books" ? 6.6 : o.r);
  shadow(c, v, world.x, world.y, 5.8 - pose.hop * 0.5, 0.26);
  const all = [...world.things.map((o) => ({ y: o.y, make: () => thing(o) })), { y: world.y, make: () => pickle(world, pose) }].sort((p, q) => q.y - p.y);
  for (const o of all) o.make().paint(c, v);
  for (const f of pose.bits) {                                                   // hearts, crumbs, noise words
    const [px, py] = project(v, f.x, f.y, f.z); c.globalAlpha = Math.min(1, f.life * 1.6); c.fillStyle = f.color;
    if (f.heart) { const s = 1.1 * k; c.beginPath(); c.moveTo(px, py + s); c.bezierCurveTo(px - s * 1.7, py - s * 0.3, px - s * 0.7, py - s * 1.4, px, py - s * 0.4); c.bezierCurveTo(px + s * 0.7, py - s * 1.4, px + s * 1.7, py - s * 0.3, px, py + s); c.fill(); }
    else { c.font = `800 ${Math.max(13, 2.3 * k)}px "Baloo 2", system-ui, sans-serif`; c.textAlign = "center"; c.lineWidth = 5; c.strokeStyle = "#fff8ea"; c.lineJoin = "round"; c.strokeText(f.text, px, py); c.fillText(f.text, px, py); }
    c.globalAlpha = 1;
  }
  const night = (1 - day) * 0.34 + (1 - lit) * 0.45;
  if (night > 0.01) {
    c.fillStyle = `rgba(22,20,62,${night})`; c.fillRect(0, 0, width, height);
    if (night > 0.2 && Math.sin(world.angle) < 0.1) {                            // its screen still glows
      const [gx, gy] = project(v, world.x + Math.cos(world.angle) * 5, world.y + Math.sin(world.angle) * 5, 5), g = c.createRadialGradient(gx, gy, 0, gx, gy, 11 * k);
      g.addColorStop(0, "rgba(255,216,77,.30)"); g.addColorStop(1, "rgba(255,216,77,0)"); c.fillStyle = g; c.fillRect(0, 0, width, height);
    }
  }
}
