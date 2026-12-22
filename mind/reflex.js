// Reflexes: quick reactions that don't wait for the mind, like snatching your
// hand off something hot. On the real robot this must run on the robot itself.

export class Reflex {
  constructor() { this.back = 0; this.spin = 0; this.way = 1; }

  /**
   * edges  { left, right, rearLeft, rearRight }: true where a sensor sees no desk
   * wish   { forward, turn }: what the mind wants the wheels to do
   */
  step(dt, edges, wish) {
    const ahead = edges.left || edges.right, behind = edges.rearLeft || edges.rearRight;
    if (ahead) {
      if (this.back <= 0 && this.spin <= 0) this.way = edges.left && !edges.right ? -1 : edges.right && !edges.left ? 1 : Math.random() < 0.5 ? 1 : -1;
      this.back = 0.4; this.spin = 0.5;
    }
    if (this.back > 0) {
      this.back -= dt;
      if (!behind) return { forward: -9, turn: 0, reflex: true };
      this.back = 0;                                    // nowhere to go backwards either: turn on the spot
    }
    if (this.spin > 0) { this.spin -= dt; return { forward: 0, turn: this.way * 3.4, reflex: true }; }
    if (ahead) return { forward: 0, turn: this.way * 3.4, reflex: true };
    return { ...wish, forward: behind ? Math.max(0, wish.forward) : wish.forward, reflex: false };
  }
}
