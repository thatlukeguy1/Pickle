// Pickle's mind: what it needs, how it feels, and what it decides to do next.
//
// Nothing in here knows about screens or motors. Each moment it is told what
// Pickle senses, and it answers with what Pickle wants to do. The pretend desk
// uses it now, and the real robot can use the same file later.

export const NEEDS = ["tired", "bored", "lonely"];
export const TRAITS = ["bold", "chatty", "cuddly", "playful"];

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const isNight = (hour) => hour >= 22 || hour < 7;

/** A brand new Pickle. Every one hatches slightly different. */
export function hatch(random = Math.random) {
  const trait = () => 0.3 + random() * 0.4;
  return {
    version: 1,
    hoursOld: 0,
    needs: { tired: 0.15, bored: 0.5, lonely: 0.35 },   // 0 = content, 1 = desperate
    joy: 0.2,                                            // -1 miserable to 1 delighted
    nerves: 0.1,                                         // 0 calm to 1 frightened
    traits: { bold: trait(), chatty: trait(), cuddly: trait(), playful: trait() },
    things: {},                                          // what it thinks of each thing it has met
    diary: [],
  };
}

export class Mind {
  constructor(self = hatch(), random = Math.random) {
    this.self = self;
    this.random = random;
    this.doing = { name: "look", why: "Just woke up and is having a look round.", left: 2 };
    this.sounds = [];
    this.nextChat = 6;
    this.wobble = 0;
  }

  // ------------------------------------------------------------- one moment
  /**
   * dt     seconds since last time (for moving)
   * hours  hours of Pickle's day that passed (for getting tired, bored, lonely)
   * senses { hour, dark, person: {bearing, dist}, things: [{id, name, kind, bearing, dist}] }
   */
  step(dt, hours, senses) {
    const s = this.self;
    s.hoursOld += hours;
    this.live(dt, hours, senses);
    this.doing.left -= dt;
    if (this.doing.left <= 0) this.decide(senses);
    const move = this.act(dt, hours, senses);
    this.nextChat -= dt;
    if (this.nextChat <= 0 && this.doing.name !== "nap") {
      this.nextChat = 5 + this.random() * 22 * (1.3 - s.traits.chatty);
      this.sound(s.nerves > 0.5 ? "squeak" : s.joy > 0.4 ? "trill" : s.needs.tired > 0.7 ? "yawn" : "chirp");
    }
    return move;
  }

  /** Needs grow by themselves, and feelings settle back down. */
  live(dt, hours, senses) {
    const { needs, traits } = this.self, napping = this.doing.name === "nap";
    needs.tired = clamp(needs.tired + hours * (napping ? -0.32 : 0.06));
    needs.bored = clamp(needs.bored + hours * (napping ? 0.01 : 0.11));
    needs.lonely = clamp(needs.lonely + hours * (napping ? 0.01 : 0.04 + 0.07 * traits.cuddly));
    this.self.nerves = clamp(this.self.nerves - dt * (0.03 + 0.07 * traits.bold));
    const usual = 0.35 - 0.5 * needs.lonely - 0.25 * needs.bored - 0.25 * needs.tired;
    this.self.joy += (usual - this.self.joy) * Math.min(1, dt * 0.03);
    // things it hasn't looked at for a while become interesting again
    for (const t of Object.values(this.self.things)) t.fresh = clamp(t.fresh + hours * 0.06);
  }

  // ------------------------------------------------------------- deciding
  /** Score everything it could do. The strongest wish wins, with a little whim added. */
  wishes(senses) {
    const { needs, traits, nerves, joy } = this.self, night = isNight(senses.hour) || senses.dark;
    const list = [
      { name: "look", score: 0.2 + 0.3 * (1 - Math.max(needs.bored, needs.lonely, needs.tired)), why: "Nothing it wants much, so it's watching the world." },
      { name: "wander", score: 0.24 + needs.bored * 0.5 + traits.playful * 0.12, why: "Bored, so it's off for a wander." },
      { name: "nap", score: needs.tired ** 2 * 1.6 + (night ? 0.7 + needs.tired * 0.6 : 0),
        why: night ? "It's dark and Pickle is sleepy." : "Worn out. Time for a nap." },
    ];
    if (senses.person) {
      list.push({ name: "visit", score: needs.lonely * (0.6 + traits.cuddly * 0.7),
                  why: "Feeling lonely, so it's coming to find you." });
    }
    if (joy > 0.35) {
      list.push({ name: "dance", score: (joy - 0.2) * traits.playful * (1 - needs.tired) * 0.9,
                  why: "So happy it has to spin." });
    }
    if (nerves > 0.45) list.push({ name: "hide", score: nerves * 1.8, why: "Something scared it, so it's hiding." });
    for (const thing of senses.things) {
      const t = this.opinion(thing);
      const brave = t.met ? 1 : 0.55 + traits.bold * 0.6;
      let score = (0.2 + needs.bored) * t.fresh * 0.75 * brave + (t.met ? t.liking * 0.22 : 0.3) - thing.dist * 0.004 - (t.met && t.fresh < 0.4 ? 0.15 : 0);
      let why = !t.met ? `Never seen the ${thing.name} before. What is it?`
        : t.liking > 0.35 ? `Going back to the ${thing.name}. It's a favourite.`
        : `Having another sniff of the ${thing.name}.`;
      if (thing.kind === "ball") {
        list.push({ name: "chase", id: thing.id, score: score * 0.7 + traits.playful * (0.2 + needs.bored * 0.4) * (1 - needs.tired),
                    why: "Ball! Must chase the ball." });
      } else {
        list.push({ name: "inspect", id: thing.id, score, why });
      }
    }
    return list;
  }

  decide(senses) {
    const was = this.doing;
    const ranked = this.wishes(senses).map((w) => ({
      ...w, score: w.score + this.random() * 0.16 - (w.name === was.name && w.id === was.id && w.name !== "nap" ? 0.18 : 0),
    })).sort((a, b) => b.score - a.score);
    let next = ranked[0];
    // a nap carries on until it's properly rested, unless something frightens it
    const { tired } = this.self.needs;
    const sleepy = isNight(senses.hour) || senses.dark ? tired > 0.02 || this.random() < 0.96 : tired > 0.12;
    if (was.name === "nap" && this.self.nerves < 0.45 && sleepy) {
      next = { name: "nap", why: was.why };
    }
    const seconds = { look: 2.5, wander: 5, nap: 4, visit: 11, dance: 3.2, hide: 6, inspect: 10, chase: 8 }[next.name];
    if (next.name === "nap" && was.name !== "nap") { this.sound("yawn"); }
    if (was.name === "nap" && next.name !== "nap") { this.sound("chirp"); }
    if (next.name === "dance") this.sound("trill");
    if (next.name === "hide" && was.name !== "hide") this.sound("squeak");
    this.doing = { name: next.name, id: next.id, why: next.why, left: seconds * (0.8 + this.random() * 0.4), there: 0,
                   heading: (this.random() - 0.5) * 2.4 };
  }

  /** What Pickle thinks of a thing. It makes up its mind the first time it hears of one. */
  opinion(thing) {
    return (this.self.things[thing.id] ??= {
      name: thing.name, met: false, fresh: 1, liking: Math.round((this.random() * 1.1 - 0.35) * 100) / 100,
    });
  }

  // ------------------------------------------------------------- doing it
  /** Turn the current wish into wheel movements: forward in cm/s, turn in radians/s. */
  act(dt, hours, senses) {
    const d = this.doing, s = this.self, pep = 1 - s.needs.tired * 0.5;
    const steer = (bearing, speed) => ({
      forward: Math.abs(bearing) > 0.9 ? 0 : speed * pep * Math.cos(bearing),
      turn: clamp(bearing * 3, -2.6, 2.6),
    });
    this.wobble += dt;
    this.gaze = { x: Math.sin(this.wobble * 0.7) * 0.4, y: 0 };
    const thing = senses.things.find((t) => t.id === d.id);

    if (d.name === "nap") return { forward: 0, turn: 0 };
    if (d.name === "dance") return { forward: 0, turn: Math.sin(d.left * 5) > 0 ? 5 : -5 };
    if (d.name === "wander") {
      s.needs.bored = clamp(s.needs.bored - dt * 0.02);
      d.heading *= 1 - Math.min(1, dt * 0.9);
      return { forward: 7 * pep, turn: d.heading + Math.sin(this.wobble * 0.9) * 0.5 };
    }
    if (d.name === "hide") {
      const away = senses.person ? wrap(senses.person.bearing + Math.PI) : 0;
      s.needs.bored = clamp(s.needs.bored + dt * 0.002);
      return d.left > 2.5 ? steer(away, 15) : { forward: 0, turn: 0 };
    }
    if (d.name === "visit" && senses.person) {
      this.gaze = { x: clamp(-senses.person.bearing, -1, 1), y: -0.7 };
      if (senses.person.dist < 7) {
        if (s.needs.lonely > 0.25) s.needs.lonely -= dt * 0.06;     // being near you helps, but a pat helps more
        return { forward: 0, turn: clamp(senses.person.bearing * 3, -2, 2) };
      }
      return steer(senses.person.bearing, 9);
    }
    if ((d.name === "inspect" || d.name === "chase") && thing) {
      this.gaze = { x: clamp(-thing.bearing * 1.5, -1, 1), y: 0.2 };
      const t = this.opinion(thing);
      if (d.name === "chase") {
        s.needs.bored = clamp(s.needs.bored - dt * 0.03);
        if (thing.dist < 8) { t.met = true; s.joy = clamp(s.joy + dt * 0.05, -1, 1); }
        return steer(thing.bearing, 17);
      }
      if (thing.dist < 9.5) { this.sniff(thing, t, d, dt); return { forward: 0, turn: clamp(thing.bearing * 3, -2, 2) }; }
      return steer(thing.bearing, 8);
    }
    if ((d.name === "inspect" || d.name === "chase") && !thing) d.left = 0;   // someone took it away
    return { forward: 0, turn: Math.sin(this.wobble * 1.1) * 0.25 };
  }

  sniff(thing, t, d, dt) {
    d.there += dt;
    this.self.needs.bored = clamp(this.self.needs.bored - dt * 0.13 * (0.3 + t.fresh));
    t.fresh = clamp(t.fresh - dt * 0.16);
    if (!t.met) {
      t.met = true;
      const loves = t.liking > 0.35, hates = t.liking < -0.1;
      this.sound(loves ? "trill" : hates ? "grumble" : "chirp");
      this.self.joy = clamp(this.self.joy + (loves ? 0.35 : hates ? -0.15 : 0.1), -1, 1);
      this.drift("bold", 0.012);
      this.remember(loves ? `Met the ${thing.name}. Loved it.` : hates ? `Met the ${thing.name}. Not a fan.` : `Met the ${thing.name}. It's all right.`);
    }
    if (d.there > 3.5) d.left = Math.min(d.left, 0);
  }

  // ------------------------------------------------------------- things that happen to it
  /** Something happened. nearest = the thing Pickle is next to, if any. */
  feel(event, { nearest = null, name = "" } = {}) {
    const s = this.self, near = nearest && this.opinion(nearest);
    const wake = () => { if (this.doing.name === "nap") this.doing.left = 0; };
    if (event === "pat") {
      s.needs.lonely = clamp(s.needs.lonely - 0.22);
      s.joy = clamp(s.joy + 0.22, -1, 1);
      s.nerves = clamp(s.nerves - 0.3);
      if (near) near.liking = clamp(near.liking + 0.04, -1, 1);      // nice things happen near this
      this.drift("cuddly", 0.012);
      this.sound("purr");
      this.once("pat", "Got a pat. Lovely.");
    } else if (event === "call") {
      wake();
      s.nerves = clamp(s.nerves - 0.1);
      this.sound("chirp");
      this.doing = { name: "visit", why: "You called, so it's on its way.", left: 11, there: 0 };
      this.drift("cuddly", 0.004);
    } else if (event === "clap") {
      const fright = 0.75 - s.traits.bold * 0.45;
      s.nerves = clamp(s.nerves + fright);
      s.joy = clamp(s.joy - 0.12, -1, 1);
      if (near) near.liking = clamp(near.liking - 0.08, -1, 1);
      this.drift("bold", s.nerves > 0.7 ? -0.012 : 0.008);           // too many shocks make it shy
      this.doing.left = 0;
      this.once("clap", s.nerves > 0.45 ? "A big noise! Hid from it." : "A big noise. Wasn't scared.");
    } else if (event === "biscuit") {
      wake();
      s.joy = clamp(s.joy + 0.3, -1, 1);
      s.needs.tired = clamp(s.needs.tired - 0.06);
      if (near) near.liking = clamp(near.liking + 0.06, -1, 1);
      this.sound("trill");
      this.once("biscuit", "Had a pretend biscuit. Best day ever.");
    } else if (event === "talk") {
      wake();
      s.needs.lonely = clamp(s.needs.lonely - 0.18);
      s.needs.bored = clamp(s.needs.bored - 0.1);
      this.drift("chatty", 0.01);
    } else if (event === "newThing") {
      wake();
      this.sound("chirp");
      this.doing.left = Math.min(this.doing.left, 0.4);
      s.needs.bored = clamp(s.needs.bored + 0.15);
      this.remember(`Someone put a ${name} on the desk.`);
    } else if (event === "edge") {
      this.once("edge", "Found the edge of the desk. Backed away.");
      if (this.doing.name === "wander") this.doing.heading = 2.2 * (this.random() < 0.5 ? -1 : 1);
    }
  }

  /** Experience slowly changes who it is. */
  drift(trait, amount) { this.self.traits[trait] = clamp(this.self.traits[trait] + amount, 0.05, 0.95); }

  sound(name) { this.sounds.push(name); }
  takeSounds() { return this.sounds.splice(0); }

  remember(text) {
    this.self.diary.unshift({ at: this.self.hoursOld, text });
    this.self.diary.length = Math.min(this.self.diary.length, 40);
  }
  /** Like remember, but not over and over. */
  once(key, text, everyHours = 2) {
    this.lastTime ??= {};
    if (this.self.hoursOld - (this.lastTime[key] ?? -99) < everyHours) return;
    this.lastTime[key] = this.self.hoursOld;
    this.remember(text);
  }

  favourite() {
    return Object.values(this.self.things).filter((t) => t.met && t.liking > 0.35).sort((a, b) => b.liking - a.liking)[0]?.name ?? null;
  }
}

export function wrap(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}
