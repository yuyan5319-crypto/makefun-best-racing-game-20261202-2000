// The AI drivers. Each one steers at a point a little way up the racing
// line, brakes for the corner it can see coming, and gets a small
// rubber-band so the field stays close for a whole race instead of
// spreading out after the first lap.
import { AI, CAR } from './config.js';

/**
 * Drive `car` on `track` for one step. `skill` scales the target speed;
 * `gapMs` is how far behind the leader the car is (positive = behind),
 * used for rubber-banding. Returns a { throttle, steer, drift } input.
 */
export function driveAI(car, track, skill, gapMs) {
  const look = AI.lookAhead;
  const targetIndex = (car.nearestIndex + look) % track.length;
  const target = track.samples[targetIndex];
  // Aim slightly inside on corners: shift the target toward the inside
  // of the upcoming bend.
  const ahead = track.samples[(car.nearestIndex + look + 10) % track.length];
  const dx = target.x - car.x;
  const dy = target.y - car.y;
  const wantAngle = Math.atan2(dy, dx);
  let diff = wantAngle - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Target speed from the corner ahead: sharp bend, slow down early.
  const curve = track.curvatureAhead(car.nearestIndex, 26);
  let targetSpeed = CAR.maxSpeed * skill;
  if (curve > 0.02) targetSpeed = Math.min(targetSpeed, 430 - curve * 5200);
  if (curve > 0.05) targetSpeed = Math.min(targetSpeed, 300);
  // Rubber-band: a car far behind gets a little more pace, the leader less.
  const band = Math.max(-0.06, Math.min(0.08, gapMs * 0.00002 * AI.rubberBand * 100));
  targetSpeed *= 1 + band;

  let throttle = 1;
  if (car.speed > targetSpeed) throttle = car.speed > targetSpeed + 60 ? -0.6 : 0;
  if (car.speed < -10) throttle = 1;
  // If the car is pointing the wrong way (spun or stuck), reverse out.
  if (Math.abs(diff) > 2.2 && car.speed < 60) throttle = -0.7;

  return { throttle, steer, drift: Math.abs(diff) > 0.9 && car.speed > 300 };
}
