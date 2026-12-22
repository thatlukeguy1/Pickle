// Lives of pretend Pickles, played at high speed, to check that they behave.
import test from "node:test";
import assert from "node:assert/strict";
import { Mind, hatch, NEEDS, TRAITS } from "../mind/mind.js";
import { Reflex } from "../mind/reflex.js";
import { faceFor } from "../mind/face.js";
import { talkPrompt } from "../mind/talk.js";
import { DESK, newWorld, senses, edges, moveWorld, addThing } from "../desk/world.js";

function dice(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }; }

/** Live for some hours at the page's "quick day" speed: one hour every 30 seconds. */
function live(seed, hours, each = () => {}) {
  const random = dice(seed), mind = new Mind(hatch(random), random), world = newWorld(), reflex = new Reflex(), dt = 1 / 30;
  let hour = 9; const spent = {};
  for (let i = 0; i < hours * 30 * 30; i++) {
    hour = (hour + dt / 30) % 24;
    const e = edges(world);
    if (e.left || e.right) mind.feel("edge");
    const wheels = reflex.step(dt, e, mind.step(dt, dt / 30, senses(world, hour)));
    moveWorld(world, dt, wheels);
    spent[mind.doing.name] = (spent[mind.doing.name] ?? 0) + dt;
    each({ mind, world, hour, i });
  }
  return { mind, world, spent };
}

test("it never drives off the desk, and its numbers stay in range", () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) live(seed, 48, ({ mind, world }) => {
    assert.ok(world.x > DESK.left && world.x < DESK.right && world.y > DESK.front && world.y < DESK.back, `fell off at ${world.x}, ${world.y}`);
    for (const n of NEEDS) assert.ok(mind.self.needs[n] >= 0 && mind.self.needs[n] <= 1);
    for (const n of TRAITS) assert.ok(mind.self.traits[n] >= 0.05 && mind.self.traits[n] <= 0.95);
    assert.ok(Math.abs(mind.self.joy) <= 1);
  });
});

test("it leads a varied life", () => {
  const { spent } = live(7, 48);
  for (const name of ["look", "wander", "nap", "visit", "inspect", "chase"]) assert.ok(spent[name] > 5, `${name}: ${spent[name]}`);
  const total = Object.values(spent).reduce((a, b) => a + b);
  for (const [name, t] of Object.entries(spent)) assert.ok(t / total < 0.6, `too much ${name}`);
});

test("it sleeps mostly at night", () => {
  let night = 0, nightNap = 0, day = 0, dayNap = 0;
  live(11, 72, ({ mind, hour }) => { const n = mind.doing.name === "nap"; if (hour >= 23 || hour < 6) { night++; nightNap += n; } else if (hour > 9 && hour < 20) { day++; dayNap += n; } });
  assert.ok(nightNap / night > 0.6, `night ${nightNap / night}`); assert.ok(dayNap / day < 0.35, `day ${dayNap / day}`);
});

test("a call brings it to you, and a fright sends it hiding", () => {
  const random = dice(3), mind = new Mind(hatch(random), random), world = newWorld(); world.x = 20; world.y = 28;
  mind.feel("call"); assert.equal(mind.doing.name, "visit");
  for (let i = 0; i < 300; i++) moveWorld(world, 1 / 30, mind.step(1 / 30, 0, senses(world, 12)));
  assert.ok(Math.hypot(world.x, world.y - 1) < 14, "came close");
  mind.self.traits.bold = 0.1; mind.feel("clap"); mind.step(1 / 30, 0, senses(world, 12));
  assert.equal(mind.doing.name, "hide");
});

test("it goes to look at something new, and forms an opinion", () => {
  const random = dice(9), mind = new Mind(hatch(random), random), world = newWorld(), reflex = new Reflex();
  const thing = addThing(world, "toy frog"); mind.feel("newThing", { name: "toy frog" });
  for (let i = 0; i < 30 * 90; i++) moveWorld(world, 1 / 30, reflex.step(1 / 30, edges(world), mind.step(1 / 30, 1 / 900, senses(world, 12))));
  assert.ok(mind.self.things[thing.id].met); assert.ok(mind.self.diary.some((d) => d.text.startsWith("Met the toy frog")));
});

test("how you treat it changes who it becomes", () => {
  const random = dice(5), kind = new Mind(hatch(random), random), before = kind.self.traits.cuddly;
  for (let i = 0; i < 10; i++) kind.feel("pat");
  assert.ok(kind.self.traits.cuddly > before);
});

test("the face follows its feelings", () => {
  const self = hatch(dice(1));
  assert.equal(faceFor(self, "nap").open, 0);
  self.nerves = 0.9; const scared = faceFor(self, "hide"); self.nerves = 0; self.joy = 0.9; const happy = faceFor(self, "look");
  assert.ok(happy.smile > scared.smile && happy.pupil > scared.pupil);
});

test("what you say is passed to Claude as quoted text", () => {
  const mind = new Mind(hatch(dice(1)));
  assert.ok(talkPrompt(mind.self, mind.doing, 12, 'hi "there"').endsWith('The person says: "hi \\"there\\""'));
});
