import {Tracks} from './traction.js?v=215';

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
const degrees=angle=>angle*180/Math.PI;
const format=(v,d=2)=>v.toFixed(d).replace('.',',');

export class Survey {
  on = false;

  constructor(first=true,metresPerUnit=first?1:.747) {
    this.motor = new Tracks(first);
    this.metres = metresPerUnit;
    this.reset();
  }

  // Reset the run without leaving the selected mode.
  reset() {
    this.forward = this.left = this.heading = 0;
    this.motor.stop();
    this.beltTravel = {left:0, right:0};
    this.log = [];
    this.legs = [];
    this.distance = this.turnDegrees = this.reverseDistance = 0;
    this.driveSeconds = this.boundaryStops = 0;
    this.maxDeviation = 0;
    this.trail = [[0, 0]];
    this.peak = 0;
    this.turning = this.limit = false;
  }

  get step() { return this.log.length; }
  get goal() { return marks[this.step]; }
  get done() { return !this.goal; }
  get moving() { return !!(this.motor.left || this.motor.right); }

  get bearing() { return degrees(Math.atan2(Math.sin(this.heading),Math.cos(this.heading))); }

  get remaining() {
    if (this.done) return 0;
    const [x,z] = this.goal;
    return Math.max(0,Math.hypot(x-this.forward,z-this.left)-RADIUS)*this.metres;
  }

  // The next leg starts where the previous measurement was actually taken,
  // not at the centre of its acceptance circle. Positive is to the left.
  get crossTrack() {
    if (this.done) return 0;
    const {x,z}=this.legs.at(-1) || {x:0,z:0};
    const dx=this.goal[0]-x,dz=this.goal[1]-z;
    return ((this.left-z)*dx-(this.forward-x)*dz)*this.metres/(Math.hypot(dx,dz)||1);
  }

  // Sample checkpoints independently of the decimated, bounded map trace.
  // Time is physical drive time, including turns but excluding instrument
  // settling and the operator's idle time between commands.
  reportLines() {
    return [
      '',
      'Ходовая часть',
      'Путь шасси   '+format(this.distance)+' м, из них задним ходом '+format(this.reverseDistance)+' м',
      'Время движения по часам модели, включая развороты   '+format(this.driveSeconds,1)+' с',
      'Сумма поворотов   '+format(this.turnDegrees,1)+'°',
      'Остановки на границе   '+this.boundaryStops,
      '',
      'Журнал участков',
      'Координаты от базы в метрах. Оси X вперёд и Z влево. Положительный угол отсчитывается влево.',
      ...this.legs.flatMap(leg=>[
        leg.label+'   '+leg.reading+' Р/ч   ·   X '+format(leg.x*this.metres)+' м   ·   Z '+format(leg.z*this.metres)+' м   ·   курс '+format(leg.heading,1)+'°',
        '    Путь '+format(leg.distance)+' м   ·   в движении '+format(leg.seconds,1)+' с   ·   наибольшее отклонение от прямой '+format(leg.deviation)+' м'
      ])
    ];
  }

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
    if (this.on && !this.done && Number.isFinite(reading)) this.peak = Math.max(this.peak, reading);
  }

  record(reading) {
    if (!this.on || !this.arrived || !Number.isFinite(reading) || reading<0) return false;
    const prev=this.legs.at(-1);
    this.legs.push({
      label:this.goal[2],reading,x:this.forward,z:this.left,heading:this.bearing,
      distance:this.distance-(prev?.totalDistance||0),totalDistance:this.distance,
      seconds:this.driveSeconds-(prev?.totalTime||0),totalTime:this.driveSeconds,
      deviation:Math.max(this.maxDeviation,Math.abs(this.crossTrack))
    });
    this.maxDeviation=0;
    this.observe(reading);
    this.log.push(reading);
    this.motor.stop();
    this.turning = this.limit = false;
    return true;
  }

  rotate(angle) {
    this.heading += angle;
    if(this.on)this.turnDegrees+=Math.abs(degrees(angle));
    const side = angle * this.motor.gauge / (2 * this.metres);
    this.beltTravel.left -= side;
    this.beltTravel.right += side;
    this.limit = false;
  }

  steer(seconds) {
    if (!this.on || !this.turning || this.done) return false;
    const delta = this.error;
    const max = MAX_TURN_RATE * seconds;
    this.rotate(Math.sign(delta) * Math.min(max, Math.abs(delta)));
    this.driveSeconds+=Math.min(seconds,Math.abs(delta)/MAX_TURN_RATE);
    this.turning = Math.abs(delta) > max;
    return true;
  }

  // Physical seconds, including the operator's selected simulation rate.
  // A released lever brakes both motors. The heading assist requests a pivot
  // through the same motors; only the final fraction of a step is clipped.
  drive(seconds, command=null) {
    if (!this.on || !(seconds>0) || !Number.isFinite(seconds)) return false;
    const motor = this.motor;
    if (this.done || this.arrived) {
      motor.stop();
      this.turning = false;
      return false;
    }
    const direction = command?.dir || 0;
    const throttle = command?.id==='track' ? direction : 0;
    const steer = command?.id==='turn' ? direction : 0;
    if (steer || throttle) this.turning = false;
    if (!steer && !throttle && !this.turning && !this.moving) return false;
    const steps = Math.ceil(seconds * 60), dt = seconds / steps;
    for (let i=0; i<steps; i++) {
      const error = this.error;
      const atLimit = this.limit;
      // Reduce the requested speed on approach, on the same braking curve
      // for both signs of lever displacement, before the exact segment test.
      // Each track on a pivot has to cover this much ground before the
      // requested heading. Brake against the motor's stopping distance.
      const pivotGap=Math.abs(error)*motor.gauge/(2*motor.yawEfficiency);
      const pivot = this.turning
        ? Math.sign(error)*motor.approachLimit(pivotGap,dt)
        : steer;
      let push = throttle;
      if (push)push*=motor.approachLimit(this.entryDistance(push)*this.metres,dt);
      const {distance,angle,leftTravel,rightTravel} = motor.step(dt,push,pivot);
      let fraction = 1;
      if (this.turning && angle*error>0 && Math.abs(angle)>Math.abs(error))
        fraction = error/angle;
      const half = angle*fraction/2;
      const chord = distance*fraction/this.metres * (half ? Math.sin(half)/half : 1);
      this.heading += half;
      const moved = this.translate(chord);
      if (chord) fraction *= moved/chord;
      else if (angle) this.limit = false;
      this.heading += angle*fraction-half;
      // Keep the true track travel, including skid during differential turns.
      this.beltTravel.left += leftTravel*fraction/this.metres;
      this.beltTravel.right += rightTravel*fraction/this.metres;
      this.turnDegrees += Math.abs(degrees(angle*fraction));
      if(distance||angle)this.driveSeconds+=dt*fraction;
      if(this.limit&&!atLimit)this.boundaryStops++;
      const aligned = this.turning && Math.abs(this.error)<EPSILON;
      if (this.arrived || this.limit || aligned) {
        this.turning = false;
        motor.stop();
        break;
      }
      if (!this.moving && !push && !pivot) break;
    }
    return true;
  }

  // Intersect the whole segment with the target circle to avoid skipping a
  // checkpoint at low frame rates. Return signed travel for the track animation.
  travel(amount) {
    const moved = this.translate(amount);
    this.beltTravel.left += moved;
    this.beltTravel.right += moved;
    return moved;
  }

  // Only brake if this ray can actually intersect the target. A parallel
  // near-miss should not slow the tracks or claim a measurement.
  entryDistance(direction,cos=Math.cos(this.heading),sin=Math.sin(this.heading)) {
    if(!this.goal)return Infinity;
    const x=this.goal[0]-this.forward,z=this.goal[1]-this.left;
    const along=Math.sign(direction)*(x*cos+z*sin),cross=z*cos-x*sin;
    if(along<=0||Math.abs(cross)>RADIUS)return Infinity;
    return Math.max(0,along-Math.sqrt(Math.max(0,RADIUS**2-cross**2)));
  }

  translate(amount) {
    if (!amount || (this.on && (this.done || this.arrived))) return 0;
    const cos = Math.cos(this.heading), sin = Math.sin(this.heading);
    if(this.on)amount=Math.sign(amount)*Math.min(Math.abs(amount),this.entryDistance(amount,cos,sin));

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
      this.distance+=Math.abs(moved)*this.metres;
      this.reverseDistance+=Math.max(0,-moved)*this.metres;
      this.maxDeviation=Math.max(this.maxDeviation,Math.abs(this.crossTrack));
      const [x, z] = this.trail.at(-1);
      if (Math.hypot(x - this.forward, z - this.left) > TRAIL_SPACING) {
        this.trail.push([this.forward, this.left]);
        if (this.trail.length > MAX_TRAIL_POINTS) this.trail.shift();
      }
    }
    return moved;
  }
}
