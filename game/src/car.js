// Car physics and drawing. A car is a point with a heading and a speed
// along it; steering rotates the heading, grip pulls the velocity back
// onto the heading, and the handbrake (drift) loosens that grip so the
// tail steps out. Drawing is canvas paths only — no image assets.
import { CAR } from './config.js';

export class Car {
  constructor(driver, x, y, angle) {
    this.driver = driver;
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.speed = 0;
    // Velocity is kept implicit: speed along heading plus a lateral slide.
    this.slideX = 0;
    this.slideY = 0;
    this.offRoad = false;
    this.drifting = false;
    this.spin = 0; // visual yaw from a collision, decays to zero
    this.nearestIndex = 0;
    this.progress = 0; // metres along the lap, monotonic during a race
    this.lap = 1;
    this.checkpoint = false;
    this.finished = false;
    this.finishMs = 0;
    this.bestLapMs = 0;
    this.lastLapStartMs = 0;
  }

  /**
   * One physics step. Input: { throttle: -1..1, steer: -1..1, drift }.
   * Returns nothing; the world reads speed/position afterwards.
   */
  step(dt, input, onRoad) {
    this.offRoad = !onRoad;
    const top = this.offRoad
      ? Math.min(CAR.maxSpeed, CAR.grassMaxSpeed)
      : CAR.maxSpeed;
    if (input.throttle > 0) this.speed += CAR.accel * input.throttle * dt;
    else if (input.throttle < 0) {
      this.speed += (this.speed > 20 ? -CAR.brake : CAR.reverseAccel * input.throttle) * dt;
    } else {
      // Coast: gentle drag, stronger off road.
      this.speed -= this.speed * (this.offRoad ? 1.4 : 0.35) * dt;
    }
    if (this.offRoad) {
      this.speed -= this.speed * CAR.grassDrag * dt;
      if (this.speed > CAR.grassMaxSpeed) this.speed -= (this.speed - CAR.grassMaxSpeed) * 3 * dt;
    }
    if (this.speed > top) this.speed = top;
    if (this.speed < -CAR.maxReverse) this.speed = -CAR.maxReverse;
    if (Math.abs(this.speed) < 4 && input.throttle === 0) this.speed = 0;

    // Steering bites harder at speed, then fades near the top end.
    const speedFactor = Math.min(1, Math.abs(this.speed) / 220);
    const highSpeedFade = 1 - 0.45 * Math.min(1, Math.abs(this.speed) / CAR.maxSpeed);
    const steer = input.steer * CAR.steerRate * speedFactor * highSpeedFade;
    this.angle += steer * dt * Math.sign(this.speed || 1);
    this.drifting = !!input.drift && Math.abs(this.speed) > 120;
    const grip = this.drifting ? CAR.driftGrip : CAR.grip;

    // Integrate: forward motion plus decaying lateral slide.
    const fx = Math.cos(this.angle);
    const fy = Math.sin(this.angle);
    const vx = fx * this.speed + this.slideX;
    const vy = fy * this.speed + this.slideY;
    this.x += vx * dt;
    this.y += vy * dt;
    // Grip bleeds the slide away; drifting keeps some of it alive.
    const bleed = Math.exp(-grip * dt);
    this.slideX *= bleed;
    this.slideY *= bleed;
    if (this.drifting) {
      // The tail steps out: feed a little slide opposite the steering.
      this.slideX += -fy * steer * this.speed * 0.35 * dt;
      this.slideY += fx * steer * this.speed * 0.35 * dt;
    }
    this.spin *= Math.exp(-3 * dt);
  }

  /** Shove this car away from another after a collision. */
  collideWith(other) {
    const dx = this.x - other.x;
    const dy = this.y - other.y;
    const d = Math.hypot(dx, dy);
    const min = CAR.length * 0.9;
    if (d === 0 || d >= min) return false;
    const push = (min - d) / 2;
    const nx = dx / d;
    const ny = dy / d;
    this.x += nx * push;
    this.y += ny * push;
    other.x -= nx * push;
    other.y -= ny * push;
    // Trade a little speed and add a spin wobble for the feel of a scrape.
    const avg = (this.speed + other.speed) / 2;
    this.speed = avg + (this.speed - avg) * 0.4;
    other.speed = avg + (other.speed - avg) * 0.4;
    this.spin += (Math.random() - 0.5) * 0.5;
    other.spin += (Math.random() - 0.5) * 0.5;
    return true;
  }

  get kmh() {
    return Math.round(Math.abs(this.speed) * 0.36);
  }
}

/** Draw one car, nose along +x, centred at (x, y), rotated by angle. */
export function drawCar(ctx, car) {
  const { length, width } = CAR;
  const d = car.driver;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle + car.spin);
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 4, length * 0.62, width * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body silhouette by nose shape: wedge, round or square.
  ctx.fillStyle = d.color;
  ctx.strokeStyle = d.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (d.nose === 'wedge') {
    ctx.moveTo(length / 2, 0);
    ctx.lineTo(length * 0.22, -width / 2);
    ctx.lineTo(-length / 2, -width / 2 + 2);
    ctx.lineTo(-length / 2, width / 2 - 2);
    ctx.lineTo(length * 0.22, width / 2);
  } else if (d.nose === 'round') {
    ctx.moveTo(length * 0.32, -width / 2);
    ctx.quadraticCurveTo(length / 2, 0, length * 0.32, width / 2);
    ctx.lineTo(-length / 2 + 4, width / 2);
    ctx.quadraticCurveTo(-length / 2 - 4, 0, -length / 2 + 4, -width / 2);
  } else {
    ctx.rect(-length / 2, -width / 2, length, width);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cabin and windscreen.
  ctx.fillStyle = '#1d2733';
  ctx.beginPath();
  ctx.roundRect(-length * 0.12, -width * 0.32, length * 0.3, width * 0.64, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.roundRect(length * 0.1, -width * 0.3, length * 0.08, width * 0.6, 3);
  ctx.fill();
  // Racing stripe and number plate.
  ctx.fillStyle = d.dark;
  ctx.fillRect(-length * 0.02, -2, length * 0.16, 4);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-length * 0.32, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
