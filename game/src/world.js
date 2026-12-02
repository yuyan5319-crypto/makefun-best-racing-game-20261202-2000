// The race itself: state machine, laps, positions, collisions and timing.
// Screens: title -> countdown -> racing -> finished (plus pause). The
// world owns no drawing; render.js reads this state and paints it.
import { RACE, DRIVERS, AI } from './config.js';
import { Track } from './track.js';
import { Car } from './car.js';
import { driveAI } from './ai.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_FINISH = 'finish';

export class World {
  constructor(trackId) {
    this.setTrack(trackId);
    this.screen = SCREEN_TITLE;
    this.raceMs = 0;
    this.countdownMs = RACE.countdownMs;
    this.lastCountBeep = 4;
    this.pausedFrom = null;
    this.results = [];
    this.message = '';
    this.messageMs = 0;
    this.finishedAtMs = 0;
  }

  setTrack(trackId) {
    this.track = new Track(trackId);
    this.cars = DRIVERS.map((driver, i) => {
      const pose = this.track.startPose(i);
      return new Car(driver, pose.x, pose.y, pose.angle);
    });
    this.player = this.cars[0];
    this.raceMs = 0;
    this.countdownMs = RACE.countdownMs;
    this.lastCountBeep = 4;
    this.results = [];
    this.screen = SCREEN_TITLE;
  }

  startRace() {
    for (const car of this.cars) {
      const pose = this.track.startPose(this.cars.indexOf(car));
      car.x = pose.x; car.y = pose.y; car.angle = pose.angle;
      car.speed = 0; car.slideX = 0; car.slideY = 0;
      car.lap = 1; car.checkpoint = false;
      car.finished = false; car.finishMs = 0; car.bestLapMs = 0;
      car.lastLapStartMs = 0; car.nearestIndex = 0;
      // Progress is measured from the start/finish line, so the grid slots
      // behind it start negative and lap boundaries land on the line.
      const near = this.track.nearest(car.x, car.y, 0);
      car.nearestIndex = near.index;
      car.lastDist = this.track.distAt(near.index);
      car.progress = car.lastDist - this.track.totalLength;
    }
    this.raceMs = 0;
    this.countdownMs = RACE.countdownMs;
    this.lastCountBeep = 4;
    this.results = [];
    this.screen = SCREEN_COUNTDOWN;
  }

  /** Advance the simulation by dt seconds. `input` is the player drive. */
  step(dt, input, sound) {
    if (this.screen === SCREEN_COUNTDOWN) {
      this.countdownMs -= dt * 1000;
      const n = Math.ceil(this.countdownMs / 1000);
      if (n !== this.lastCountBeep && n >= 0) {
        this.lastCountBeep = n;
        if (sound) sound.count(n === 0);
      }
      if (this.countdownMs <= 0) {
        this.screen = SCREEN_RACE;
        this.raceMs = 0;
        for (const car of this.cars) car.lastLapStartMs = 0;
      }
      return;
    }
    if (this.screen !== SCREEN_RACE) return;
    this.raceMs += dt * 1000;
    if (this.messageMs > 0) this.messageMs -= dt * 1000;

    // Leader's progress for the AI rubber-band.
    const leader = this.leader();
    for (let i = 0; i < this.cars.length; i += 1) {
      const car = this.cars[i];
      if (car.finished) continue;
      const drive = i === 0 ? input : driveAI(car, this.track, AI.skill[i], this.gapToLeaderMs(car, leader));
      const near = this.track.nearest(car.x, car.y, car.nearestIndex);
      car.nearestIndex = near.index;
      car.step(dt, drive, this.track.onRoad(car.x, car.y, near.index));
      this.updateProgress(car, near);
    }
    // Car-to-car collisions.
    for (let i = 0; i < this.cars.length; i += 1) {
      for (let j = i + 1; j < this.cars.length; j += 1) {
        if (this.cars[i].collideWith(this.cars[j]) && sound) {
          if (this.cars[i] === this.player || this.cars[j] === this.player) sound.scrape();
        }
      }
    }
    if (sound) sound.engine(Math.abs(this.player.speed) / 560, this.player.drifting);
    if (this.cars.every((c) => c.finished)) {
      this.screen = SCREEN_FINISH;
      this.finishedAtMs = this.raceMs;
      if (sound) sound.fanfare();
    }
  }

  /** Lap/checkpoint bookkeeping from the car's nearest centreline sample. */
  updateProgress(car, near) {
    const total = this.track.totalLength;
    const d = this.track.distAt(near.index);
    if (car.lastDist === undefined) car.lastDist = d;
    let delta = d - car.lastDist;
    // Wrap-aware delta: the sample index loops, so a big jump is the
    // start line, not a teleport.
    if (delta < -total / 2) delta += total;
    if (delta > total / 2) delta -= total;
    car.lastDist = d;
    // Only forward driving counts; reversing never un-drives a lap.
    if (delta > 0) car.progress += delta;
    const lapPos = ((car.progress % total) + total) % total;
    const frac = lapPos / total;
    // Far checkpoint: halfway round the lap.
    if (!car.checkpoint && frac > RACE.checkpointFraction && frac < RACE.checkpointFraction + 0.1) {
      car.checkpoint = true;
      if (car === this.player) {
        this.message = 'HALFWAY — KEEP PUSHING';
        this.messageMs = 1200;
      }
    }
    // A lap ends when progress crosses a whole multiple of the lap length
    // with the checkpoint banked — the finish line means something.
    const lapNow = Math.floor(car.progress / total) + 1;
    if (lapNow > car.lap && car.checkpoint) {
      car.checkpoint = false;
      const lapMs = this.raceMs - car.lastLapStartMs;
      car.lastLapStartMs = this.raceMs;
      if (car.bestLapMs === 0 || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
      if (car === this.player) {
        this.message = car.lap >= RACE.laps ? 'FINAL LAP!' : `LAP ${car.lap + 1} — ${formatMs(lapMs)}`;
        this.messageMs = 1600;
      }
      car.lap = lapNow;
      if (car.lap > RACE.laps) {
        car.finished = true;
        car.finishMs = this.raceMs;
        this.results.push({ car, ms: this.raceMs });
        if (car === this.player) {
          this.message = `FINISH — ${this.results.length === 1 ? 'P1! ' : `P${this.results.length} `}${formatMs(this.raceMs)}`;
          this.messageMs = 2500;
        }
      }
    }
  }

  leader() {
    let best = this.cars[0];
    for (const car of this.cars) if (car.progress > best.progress) best = car;
    return best;
  }

  /** How far behind the leader a car is, in milliseconds at its own pace. */
  gapToLeaderMs(car, leader) {
    const gapMetres = leader.progress - car.progress;
    const speed = Math.max(120, Math.abs(car.speed));
    return (gapMetres / speed) * 1000;
  }

  /** Race order right now: finished cars by time, then by progress. */
  standings() {
    return [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishMs - b.finishMs;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
  }

  playerPosition() {
    return this.standings().indexOf(this.player) + 1;
  }

  pause() {
    if (this.screen === SCREEN_RACE) {
      this.pausedFrom = SCREEN_RACE;
      this.screen = SCREEN_PAUSE;
    }
  }

  resume() {
    if (this.screen === SCREEN_PAUSE) this.screen = this.pausedFrom ?? SCREEN_RACE;
  }
}

/** Format milliseconds as M:SS.mmm for the race timer and lap times. */
export function formatMs(ms) {
  const total = Math.max(0, Math.floor(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const t = total % 1000;
  return `${m}:${String(s).padStart(2, '0')}.${String(t).padStart(3, '0')}`;
}

/** Speed in km/h from px/s, for the speedometer. */
export function kmh(speed) {
  return Math.round(Math.abs(speed) * 0.36);
}
