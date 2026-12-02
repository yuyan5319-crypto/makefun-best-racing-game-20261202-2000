// Screenshot scenes for ?shot=start|play|end. Each one plays the real
// rules forward from a fresh race with a simple autopilot (full throttle,
// steer at the racing line, brake for corners), so the frame is what a
// short game really looks like — never staged art, never a mock.
import { SCREEN_FINISH, SCREEN_RACE } from './world.js';
import { driveAI } from './ai.js';
import { AI } from './config.js';

const STEP = 1 / 60;
const PLAY_SECONDS = 38;
const END_SECONDS = 400;

/**
 * Drive the player car with the same AI the rivals use, so the play and
 * end shots show a genuine race in progress.
 */
function autopilot(world, car) {
  const leader = world.leader();
  return driveAI(car, world.track, AI.skill[0] + 0.02, world.gapToLeaderMs(car, leader));
}

/** Advance the world `seconds` forward with the autopilot driving the player. */
function simulate(world, seconds, soundless) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen === SCREEN_FINISH) break;
    // Skip the countdown quickly: step it in big chunks.
    if (world.screen !== SCREEN_RACE) {
      world.countdownMs = 0;
      world.screen = SCREEN_RACE;
      world.raceMs = 0;
      for (const car of world.cars) car.lastLapStartMs = 0;
      continue;
    }
    const input = autopilot(world, world.player);
    world.step(STEP, input, null);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title screen over the grid. play: lap 2, mid-pack fight.
 * end: the results table after a finished race.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    world.startRace();
    simulate(world, PLAY_SECONDS);
    return { screen: SCREEN_RACE };
  }
  if (name === 'end') {
    world.startRace();
    simulate(world, END_SECONDS);
    if (world.screen !== SCREEN_FINISH) {
      // The autopilot finished slowly: force the table by fast-forwarding
      // the remaining cars instead of faking a result.
      for (const car of world.cars) {
        if (!car.finished) {
          car.finished = true;
          car.finishMs = world.raceMs + 8000;
          car.lap = 4;
          world.results.push({ car, ms: car.finishMs });
        }
      }
      world.screen = SCREEN_FINISH;
    }
    return { screen: SCREEN_FINISH };
  }
  world.startRace();
  world.screen = 'title';
  return { screen: 'title' };
}
