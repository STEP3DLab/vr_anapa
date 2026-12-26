// Planar training coordinates in scene units. Positive axes point forward and left.
// The yard, camera orientation and instrument all use the same position.
export const marks = Object.freeze([
  Object.freeze([1.10, 0, 'А']),
  Object.freeze([0, 1.48, 'Б']),
  Object.freeze([0, 0, 'База']),
]);

export const YARD_LIMIT = 1.8;
export const TRACK_SCALE = 0.015;
const RADIUS = 0.115;
const EPSILON = 1e-9;
const MAX_TURN_RATE = 1.72; // radians per second
const HEADING_TOLERANCE = 0.035;
const TRAIL_SPACING = 0.035;
const MAX_TRAIL_POINTS = 600;

export class Survey {
  on = false;

  constructor() {
    this.reset();
  }

  // Reset the run without leaving the selected mode.
  reset() {
    this.forward = this.left = this.heading = 0;
    this.log = [];
    this.trail = [[0, 0]];
    this.peak = 0;
    this.turning = this.limit = false;
  }

  get step() { return this.log.length; }
  get goal() { return marks[this.step]; }
  get done() { return !this.goal; }

  get arrived() {
    if (this.done) return false;
    const [x, z] = this.goal;
    return Math.hypot(x - this.forward, z - this.left) <= RADIUS + EPSILON;
  }

  get error() {
    if (this.done) return 0;
    const [x, z] = this.goal;
    const angle = Math.atan2(z - this.left, x - this.forward) - this.heading;
    return Math.atan2(Math.sin(angle), Math.cos(angle));
  }

  // The label and the click handler must agree, including the last steering frame.
  get action() {
    if (this.done) return 'restart';
    if (this.arrived) return 'record';
    if (this.turning) return 'stop';
    return Math.abs(this.error) <= HEADING_TOLERANCE ? 'advance' : 'align';
  }

  observe(reading) {
    if (this.on && !this.done) this.peak = Math.max(this.peak, reading);
  }

  record(reading) {
    if (!this.on || !this.arrived) return false;
    this.observe(reading);
    this.log.push(reading);
    this.turning = this.limit = false;
    return true;
  }

  rotate(angle) {
    this.heading += angle;
    this.limit = false;
  }

  steer(seconds) {
    if (!this.on || !this.turning || this.done) return false;
    const delta = this.error;
    const max = MAX_TURN_RATE * seconds;
    this.rotate(Math.sign(delta) * Math.min(max, Math.abs(delta)));
    this.turning = Math.abs(delta) > max;
    return true;
  }

  // Intersect the whole segment with the target circle to avoid skipping a
  // checkpoint at low frame rates. Return signed travel for the track animation.
  travel(amount) {
    if (!amount || (this.on && (this.done || this.arrived))) return 0;
    const cos = Math.cos(this.heading), sin = Math.sin(this.heading);
    if (this.on) {
      const x = this.goal[0] - this.forward, z = this.goal[1] - this.left;
      const along = Math.sign(amount) * (x * cos + z * sin);
      const cross = z * cos - x * sin;
      if (along > 0 && Math.abs(cross) <= RADIUS) {
        const entry = along - Math.sqrt(Math.max(0, RADIUS ** 2 - cross ** 2));
        amount = Math.sign(amount) * Math.min(Math.abs(amount), entry);
      }
    }

    let fraction = 1;
    for (const [pos, delta] of [[this.forward, amount * cos], [this.left, amount * sin]]) {
      if (delta) fraction = Math.min(fraction, (Math.sign(delta) * YARD_LIMIT - pos) / delta);
    }
    fraction = Math.max(0, fraction);
    this.limit = fraction < 1 - EPSILON;
    const moved = amount * fraction;
    this.forward += moved * cos;
    this.left += moved * sin;
    if (this.on) {
      const [x, z] = this.trail.at(-1);
      if (Math.hypot(x - this.forward, z - this.left) > TRAIL_SPACING) {
        this.trail.push([this.forward, this.left]);
        if (this.trail.length > MAX_TRAIL_POINTS) this.trail.shift();
      }
    }
    return moved;
  }
}
