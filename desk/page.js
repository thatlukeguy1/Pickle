// Joins it all up: the mind decides, the reflexes check, the pretend desk moves,
// and the page draws it.
import { Mind, hatch, NEEDS, TRAITS } from "../mind/mind.js";
import { Reflex } from "../mind/reflex.js";
import { faceFor, ease, drawFace } from "../mind/face.js";
import { noise } from "../mind/voice.js";
import { talkPrompt } from "../mind/talk.js";
import { DESK, newWorld, senses, edges, moveWorld, addThing } from "./world.js";
import { drawDesk, view, project, unproject } from "./draw.js";

const $ = (id) => document.getElementById(id), KEY = "pickle-life-1", calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const el = (tag, ...kids) => { const e = document.createElement(tag); e.append(...kids); return e; };

// ------------------------------------------------------------- remembering between visits
let world = newWorld(), mind, hour = 9, quick = true;
try {
  const old = JSON.parse(localStorage.getItem(KEY));
  if (old?.self?.version === 1) {
    mind = new Mind(old.self); hour = old.hour; quick = old.quick;
    world.things = old.things; world.x = old.x; world.y = old.y; world.angle = old.angle; world.dark = !!old.dark;
  }
} catch { /* nothing saved, or not allowed to look: hatch a new one */ }
mind ??= new Mind(hatch());
function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ self: mind.self, hour, quick, things: world.things, x: world.x, y: world.y, angle: world.angle, dark: world.dark })); } catch { /* it just won't remember */ }
}
setInterval(save, 4000); addEventListener("pagehide", save);

// ------------------------------------------------------------- sounds and speech
let audio = null, soundOn = false, saidUntil = 0, talking = 0;
const WORDS = { chirp: "mrrp?", trill: "prrrip!", purr: "prrrr", grumble: "hrmf", squeak: "eep!", yawn: "aaaoowh" };
const bits = [];
function float(text, color = "#2c6b3f") { bits.push({ text, color, life: 1.4, x: world.x + 3, y: world.y, z: 14 }); }
function heart() { for (let i = 0; i < 3; i++) bits.push({ heart: true, color: "#e8436a", life: 1.2 + i * 0.2, x: world.x - 3 + i * 3, y: world.y, z: 11 + i * 1.4 }); }
function say(text, seconds = 7) { $("said").textContent = text; saidUntil = performance.now() + seconds * 1000; }

// ------------------------------------------------------------- one frame
const deskC = $("desk").getContext("2d"), screenC = $("screen").getContext("2d");
const reflex = new Reflex(), face = {}, pose = { face: $("screen"), breath: 0, wag: 0, hop: 0, roll: 0, wave: 0, bits };
let W = 0, H = 0, last = performance.now(), time = 0, spare = 0, blinkAt = 2, held = null, wasReflex = false, wheels = { forward: 0, turn: 0 };
const STEP = 1 / 30;
function size() { const r = $("desk").getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; $("desk").width = W * d; $("desk").height = H * d; deskC.setTransform(d, 0, 0, d, 0, 0); }
new ResizeObserver(size).observe($("stage")); size();

function tick() {
  if (quick) hour = (hour + STEP / 30) % 24; else { const n = new Date(); hour = n.getHours() + n.getMinutes() / 60; }
  const now = edges(world), wish = mind.step(STEP, quick ? STEP / 30 : STEP / 3600, senses(world, hour));
  wheels = reflex.step(STEP, now, wish);
  if (wheels.reflex && !wasReflex) mind.feel("edge");
  wasReflex = wheels.reflex;
  if (held?.pickle) wheels = { forward: 0, turn: 0 };
  moveWorld(world, STEP, wheels);
  for (const s of mind.takeSounds()) { float(WORDS[s]); talking = 0.35; if (soundOn && audio) noise(audio, s); }
}

function frame(t) {
  const dt = Math.min(0.25, (t - last) / 1000); last = t; time += dt; spare += dt;
  while (spare >= STEP) { tick(); spare -= STEP; }
  const doing = mind.doing.name, asleep = doing === "nap";
  ease(face, faceFor(mind.self, doing), dt);
  if (time > blinkAt + 0.16) blinkAt = time + 1.6 + Math.random() * 3.6;
  const b = time > blinkAt ? 1 - Math.abs((time - blinkAt) / 0.08 - 1) : 0;
  talking = Math.max(0, talking - dt);
  drawFace(screenC, face, { blink: asleep ? 0 : b, gaze: mind.gaze, talk: talking ? 0.5 + 0.5 * Math.sin(time * 26) : 0, time: calm ? 0 : time, asleep });
  pose.breath = calm ? 0 : Math.sin(time * (asleep ? 1.6 : 2.8));
  pose.roll -= world.forward * dt / 2.1;
  const glad = Math.max(0, mind.self.joy);
  pose.wag = asleep || calm ? 0 : Math.sin(time * (5 + glad * 8)) * (0.25 + glad);
  pose.wave = doing === "visit" || doing === "dance" ? (calm ? 0.6 : 0.6 + 0.6 * Math.sin(time * 9)) : 0;
  pose.hop = held?.pickle ? 2.5 : 0;
  for (const f of bits) { f.life -= dt; f.z += dt * 3; }
  for (let i = bits.length; i--;) if (bits[i].life <= 0) bits.splice(i, 1);
  drawDesk(deskC, W, H, world, pose, hour);
  if ($("said").textContent && performance.now() > saidUntil) $("said").textContent = "";
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------- the panels underneath
const NEED_NAMES = { tired: "Tired", bored: "Bored", lonely: "Lonely" };
const ENDS = { bold: ["Shy", "Bold"], chatty: ["Quiet", "Chatty"], cuddly: ["Aloof", "Cuddly"], playful: ["Calm", "Playful"] };
const bars = {}, sliders = {};
for (const n of [...NEEDS, "scared"]) {
  const fill = el("b"), row = el("div", el("span", NEED_NAMES[n] ?? "Scared"), el("i", fill)); row.className = "bar";
  $("needs").append(row); bars[n] = fill;
}
for (const n of TRAITS) {
  const s = el("input"); s.type = "range"; s.min = 5; s.max = 95; s.id = "trait-" + n; s.ariaLabel = `${ENDS[n][0]} to ${ENDS[n][1]}`;
  s.oninput = () => { mind.self.traits[n] = s.value / 100; };
  const row = el("div", el("span", ENDS[n][0]), s, el("span", ENDS[n][1])); row.className = "trait"; $("nature").append(row); sliders[n] = s;
}
const opinion = (v) => (v > 0.6 ? "Adores it" : v > 0.35 ? "Loves it" : v > 0.1 ? "Likes it" : v > -0.1 ? "Not fussed" : v > -0.35 ? "Doesn't like it" : "Can't stand it");
const clockText = (h) => { const m = Math.floor(h * 60 + 1e-6) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
function panels() {
  const s = mind.self;
  $("clock").textContent = `Day ${Math.floor(s.hoursOld / 24) + 1}, ${clockText(hour)}`;
  $("why").textContent = mind.doing.why;
  for (const n of NEEDS) bars[n].style.width = Math.round(s.needs[n] * 100) + "%";
  bars.scared.style.width = Math.round(s.nerves * 100) + "%";
  for (const n of TRAITS) if (document.activeElement !== sliders[n]) sliders[n].value = Math.round(s.traits[n] * 100);
  $("likes").replaceChildren(...world.things.map((t) => { const o = s.things[t.id]; return el("li", el("span", t.name[0].toUpperCase() + t.name.slice(1)), el("span", o?.met ? opinion(o.liking) : "Hasn't met it")); }));
  $("diary").replaceChildren(...(s.diary.length ? s.diary.slice(0, 9).map((d) => el("li", el("span", `${Math.max(0, s.hoursOld - d.at) < 1 ? "Just now" : Math.floor(s.hoursOld - d.at) + "h ago"}`), el("span", d.text))) : [el("li", el("span", "Day 1"), el("span", "Just hatched. Nothing has happened yet."))]));
  $("light").setAttribute("aria-pressed", world.dark); $("sound").setAttribute("aria-pressed", soundOn);
  $("quick").setAttribute("aria-pressed", quick); $("real").setAttribute("aria-pressed", !quick);
}
setInterval(panels, 250); panels();

// ------------------------------------------------------------- things you can do
const beside = () => ({ nearest: world.near });
$("call").onclick = () => { mind.feel("call"); say("Pickle!", 2); };
$("biscuit").onclick = () => { mind.feel("biscuit", beside()); float("nom nom", "#a3541c"); heart(); };
$("clap").onclick = () => mind.feel("clap", beside());
$("ball").onclick = () => {
  let ball = world.things.find((t) => t.kind === "ball"); const a = 0.5 + Math.random() * 2.1;
  ball.x = -14 + Math.random() * 28; ball.y = 3; ball.vx = Math.cos(a) * 34; ball.vy = Math.sin(a) * 34;
  mind.opinion(ball).fresh = 1; if (mind.doing.name !== "nap") mind.doing.left = Math.min(mind.doing.left, 0.3);
};
$("light").onclick = () => { world.dark = !world.dark; panels(); };
$("sound").onclick = () => {
  soundOn = !soundOn;
  if (soundOn) { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); noise(audio, "trill"); }
  panels();
};
$("quick").onclick = () => { quick = true; panels(); };
$("real").onclick = () => { quick = false; panels(); };
$("put").onsubmit = (e) => {
  e.preventDefault(); const name = $("thing").value.trim().replace(/\s+/g, " "); if (!name) return $("thing").focus();
  const mine = world.things.filter((t) => t.id.startsWith("new-"));
  if (mine.length >= 4) { world.things = world.things.filter((t) => t !== mine[0]); $("putNote").textContent = `The desk was full, so the ${mine[0].name} went away.`; }
  else $("putNote").textContent = `There's a ${name} on the desk now.`;
  addThing(world, name); mind.feel("newThing", { name }); $("thing").value = ""; panels();
};
let sure = 0;
$("again").onclick = () => {
  if (Date.now() - sure > 5000) { sure = Date.now(); $("again").textContent = "Really start again?"; $("againNote").textContent = "This Pickle's memories will be gone for good."; setTimeout(() => { $("again").textContent = "Hatch a new Pickle"; $("againNote").textContent = "Pickle remembers its life in this browser only."; }, 5000); return; }
  sure = 0; mind = new Mind(hatch()); world = newWorld(); hour = 9; save(); panels(); $("again").textContent = "Hatch a new Pickle"; say("A new Pickle has hatched.", 4);
};

// Tap Pickle to pat it; drag Pickle or a thing to move it.
const desk = $("desk"), spot = (e) => { const r = desk.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function under(px, py) {
  const v = view(W, H), hit = (x, y, z, r) => { const [a, b] = project(v, x, y, z); return Math.hypot(a - px, b - py) < r * v.scale; };
  if (hit(world.x, world.y, 5, 7)) return { pickle: true };
  const thing = [...world.things].sort((a, b) => a.y - b.y).find((t) => hit(t.x, t.y, t.kind === "ball" ? 2 : 4, Math.max(4.5, t.r + 1)));
  return thing ? { thing } : null;
}
desk.addEventListener("touchstart", (e) => { const t = e.touches[0]; if (under(...spot(t))) e.preventDefault(); }, { passive: false });
desk.onpointerdown = (e) => { const p = spot(e), h = under(...p); if (!h) return; desk.setPointerCapture(e.pointerId); held = null; desk.grab = { ...h, from: p }; };
desk.onpointermove = (e) => {
  const g = desk.grab; if (!g) return; const p = spot(e);
  if (!held && Math.hypot(p[0] - g.from[0], p[1] - g.from[1]) > 8) held = g;
  if (!held) return;
  const [x, y] = unproject(view(W, H), p[0], p[1] + (g.pickle ? 5 : 3) * view(W, H).scale * 0.77), m = g.pickle ? 7.5 : 4, o = g.pickle ? world : g.thing;
  o.x = Math.max(DESK.left + m, Math.min(DESK.right - m, x)); o.y = Math.max(DESK.front + m, Math.min(DESK.back - m, y));
  if (o.vx !== undefined) o.vx = o.vy = 0;
};
desk.onpointerup = desk.onpointercancel = () => {
  const g = desk.grab; if (g?.pickle && !held) { mind.feel("pat", beside()); heart(); }
  desk.grab = held = null;
};

// ------------------------------------------------------------- talking
let ask = null, busy = false;
(async () => { try { ask = await window.claude?.use?.("sample"); } catch { ask = null; } if (!ask) $("talkNote").textContent = "Pickle can only make noises here. It can talk when this page is open in Claude."; })();
$("talk").onsubmit = async (e) => {
  e.preventDefault(); const words = $("words").value.trim(); if (!words || busy) return;
  mind.feel("talk"); mind.feel("call");
  if (!ask) { say("Mrrp?", 4); return; }
  busy = true; say("Hmm…", 60); const mine = mind;
  try {
    const { text } = await ask(talkPrompt(mind.self, mind.doing, hour, words), { cache: false, onText: ({ text }) => { talking = 0.3; say(text, 60); } });
    if (mine === mind) { say(text, 8 + text.length / 11); mind.remember(`You talked to me: "${words.slice(0, 60)}"`); $("words").value = ""; }
  } catch (err) {
    say("Mrrp?", 5);
    $("talkNote").textContent = err?.code === "rate_limited" ? "Too many questions for now. Try again in a few minutes." : err?.code === "not_granted" ? "Pickle needs your permission to use Claude before it can talk." : "Pickle couldn't find the words. Try again in a moment.";
  } finally { busy = false; }
};

requestAnimationFrame(frame);
