// Tuning constants for Sunset Circuit. One place for every number that
// shapes how the cars feel, so a balance pass touches only this file.
export const VIEW = { width: 1280, height: 800 };

export const RACE = {
  laps: 3,
  racers: 4,
  countdownMs: 3000,
  // A lap counts only after the car has passed the far checkpoint, so
  // cutting across the infield can never steal a lap.
  checkpointFraction: 0.5,
};

export const CAR = {
  length: 34,
  width: 18,
  // px/s^2 at full throttle on tarmac.
  accel: 520,
  brake: 900,
  reverseAccel: 320,
  maxSpeed: 560,
  maxReverse: 160,
  // Steering: radians per second at full lock, scaled by speed below.
  steerRate: 2.6,
  // Grip: how fast velocity aligns with heading (higher = less slide).
  grip: 6.5,
  driftGrip: 2.4,
  // Off the asphalt the car is dragged down hard.
  grassDrag: 0.55,
  grassMaxSpeed: 210,
};

export const AI = {
  // How far ahead on the racing line the driver aims, in samples.
  lookAhead: 14,
  // Rubber-banding: seconds per lap the AI gains/loses per position gap.
  rubberBand: 0.045,
  // Skill spread: 1.0 is par, lower is slower.
  skill: [0.97, 1.0, 0.94, 0.99],
};

export const COLORS = {
  grass: '#3f7a3a',
  grassDark: '#356b31',
  sand: '#c9a86a',
  asphalt: '#3a3d42',
  asphaltEdge: '#2c2e33',
  curbA: '#e8e4da',
  curbB: '#c33b2f',
  line: '#e8e4da',
  water: '#3f7fb5',
  wall: '#8a8f96',
};

// The four cars, told apart by colour and silhouette (see car.js).
export const DRIVERS = [
  { name: 'You', color: '#ffcf3d', dark: '#c79a12', nose: 'wedge' },
  { name: 'Mira', color: '#3fa7ff', dark: '#1c6fc4', nose: 'round' },
  { name: 'Juno', color: '#ff5d8f', dark: '#c22a5e', nose: 'wedge' },
  { name: 'Kip', color: '#7be382', dark: '#3da34a', nose: 'square' },
];
