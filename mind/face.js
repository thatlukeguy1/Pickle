// Pickle's face. There's no list of expressions: the face is worked out from how
// Pickle feels, so it can look a bit sleepy AND a bit cross at the same time.
// It draws on a 320 x 240 picture, the size of the real screen.

const mix = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));

/** Feelings in, face numbers out. */
export function faceFor(self, doing) {
  const { joy, nerves, needs } = self, asleep = doing === "nap", keen = doing === "inspect" || doing === "chase";
  return {
    open: asleep ? 0 : mix(mix(0.92, 0.45, needs.tired * 1.1 - 0.2), 1.08, nerves * 1.2),
    squint: asleep ? 0 : Math.max(0, joy - 0.25) * 0.9 * (1 - nerves),       // cheeks push the eyes up
    slant: asleep ? 0 : mix(0, -0.5, nerves) + Math.max(0, -joy) * -0.35 + (needs.bored > 0.8 && joy < 0 ? 0.35 : 0),
    pupil: mix(mix(0.42, 0.8, keen ? 1 : Math.max(0, joy)), 0.22, nerves * 1.3),   // wide = keen, thin = scared
    smile: asleep ? 0.25 : mix(0.15, 1, joy) - Math.max(0, -joy) * 1.1 - nerves * 0.6,
    gape: doing === "dance" ? 0.8 : nerves > 0.6 ? 0.45 : keen ? 0.15 : 0,
  };
}

/** Slide each number towards where it should be, so nothing jumps. */
export function ease(now, target, dt) {
  const k = 1 - Math.exp(-dt * 8);
  for (const key in target) now[key] = now[key] === undefined ? target[key] : now[key] + (target[key] - now[key]) * k;
  return now;
}

const SKIN = "#8fd08a", DARK = "#0b1510", EYE = "#ffd84d", RIM = "#f2a72e", MOUTH = "#ff9d57";

export function drawFace(c, f, { blink = 0, gaze = { x: 0, y: 0 }, talk = 0, time = 0, asleep = false } = {}) {
  c.fillStyle = DARK; c.fillRect(0, 0, 320, 240);
  const open = Math.max(0, f.open * (1 - blink));
  for (const side of [-1, 1]) {
    const x = 160 + side * 78, y = 96, w = 54, h = 66;
    c.save();
    c.beginPath(); c.ellipse(x, y, w, h, side * -0.1, 0, 7); c.clip();
    c.fillStyle = RIM; c.fillRect(x - 70, y - 80, 140, 160);
    c.fillStyle = EYE; c.beginPath(); c.ellipse(x, y + 3, w - 7, h - 7, side * -0.1, 0, 7); c.fill();
    const px = x + gaze.x * 17, py = y + 4 + gaze.y * 16;
    c.fillStyle = "#17120a"; c.beginPath(); c.ellipse(px, py, 8 + f.pupil * 30, 26 + f.pupil * 18, 0, 0, 7); c.fill();
    c.fillStyle = "#fff"; c.beginPath(); c.arc(px + 12, py - 17, 9, 0, 7); c.fill();
    c.beginPath(); c.arc(px - 9, py + 14, 4, 0, 7); c.fill();
    // lids are skin, so closing its eyes looks like a real animal's
    const lid = y - h + (1 - open) * h * 1.62, lean = f.slant * 42 * side;
    c.fillStyle = SKIN; c.beginPath(); c.moveTo(x - 80, y - 90); c.lineTo(x + 80, y - 90); c.lineTo(x + 80, lid + lean);
    c.quadraticCurveTo(x, lid + (open < 0.15 ? 12 : -6), x - 80, lid - lean); c.fill();
    c.strokeStyle = "#5fa364"; c.lineWidth = 6; c.stroke();
    if (f.squint > 0.02) {
      const low = y + h - f.squint * h * 0.75;
      c.beginPath(); c.moveTo(x - 80, y + 90); c.lineTo(x + 80, y + 90); c.lineTo(x + 80, low + 14);
      c.quadraticCurveTo(x, low - 14, x - 80, low + 14); c.fill();
    }
    if (open < 0.12) { c.fillStyle = SKIN; c.fillRect(x - 70, y + 18, 140, 80); c.strokeStyle = "#2e5c37"; c.lineWidth = 7; c.beginPath(); c.moveTo(x - 60, y + 16); c.quadraticCurveTo(x, y + 34, x + 60, y + 16); c.stroke(); }
    c.restore();
  }
  // snout: two nostrils that flare a little as it breathes
  const breath = Math.sin(time * (asleep ? 1.6 : 2.6)) * 0.8;
  c.fillStyle = SKIN;
  for (const side of [-1, 1]) { c.beginPath(); c.ellipse(160 + side * 13, 158, 4.5 + breath, 6 + breath, side * 0.35, 0, 7); c.fill(); }
  // mouth, with one wonky tooth
  const half = 46, my = 192, bend = f.smile * 24, gap = Math.max(f.gape, talk) * 30;
  c.lineCap = c.lineJoin = "round"; c.strokeStyle = MOUTH; c.lineWidth = 8;
  c.beginPath(); c.moveTo(160 - half, my - bend * 0.35); c.quadraticCurveTo(160, my + bend, 160 + half, my - bend * 0.35);
  if (gap > 3) { c.quadraticCurveTo(160, my + bend + gap * 2, 160 - half, my - bend * 0.35); c.fillStyle = "#c4512b"; c.fill(); }
  c.stroke();
  if (f.smile > -0.25) {
    const tx = 180, ty = my + bend * 0.27;
    c.fillStyle = "#fffdf4"; c.beginPath(); c.moveTo(tx - 8, ty); c.lineTo(tx + 8, ty - 1); c.lineTo(tx + 1, ty + 17); c.closePath(); c.fill();
  }
  if (asleep) {
    c.fillStyle = EYE; c.font = "700 30px system-ui, sans-serif";
    for (let i = 0; i < 3; i++) { const p = (time / 3 + i / 3) % 1; c.globalAlpha = Math.sin(p * Math.PI); c.fillText("z", 262 + p * 30, 60 - p * 50); }
    c.globalAlpha = 1;
  }
}
