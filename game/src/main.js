// Bootstrap: wire the canvas, input, sound and world together, run the
// fixed-step loop, and handle every screen transition (title clicks,
// pause, restart, race again). Also the ?shot= staging hook the
// screenshots are taken from.
import { VIEW } from './config.js';
import { TRACKS } from './tracks.js';
import { World, SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_PAUSE, SCREEN_FINISH } from './world.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const input = new Input(canvas);
const sound = new Sound();
const renderer = new Renderer(canvas);
const world = new World(TRACKS[0].id);

// ---- screenshot staging: ?shot=start|play|end stages a real race ----
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const trackParam = params.get('track');
  if (trackParam) world.setTrack(trackParam);
  const staged = stageShot(shot, world);
  world.screen = staged.screen;
  renderer.camX = world.player.x - VIEW.width / 2;
  renderer.camY = world.player.y - VIEW.height / 2;
  renderer.draw(world);
} else {
  runGame();
}

function runGame() {
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    handleScreens(now);
    if (world.screen === SCREEN_RACE || world.screen === SCREEN_COUNTDOWN) {
      acc += dt;
      while (acc >= STEP) {
        world.step(STEP, input.drive(), sound);
        acc -= STEP;
      }
    }
    renderer.updateCamera(world, dt);
    renderer.draw(world);
  }
  requestAnimationFrame(frame);
}

/** Clicks and keys that move between screens. Called every frame. */
function handleScreens(now) {
  const clicks = input.takeClicks();
  for (const click of clicks) {
    sound.unlock();
    if (world.screen === SCREEN_TITLE) {
      const cards = renderer.trackCards(world);
      for (const card of cards) {
        if (click.x >= card.x && click.x <= card.x + card.w && click.y >= card.y && click.y <= card.y + card.h) {
          world.setTrack(card.track.id);
        }
      }
      const b = renderer.startButton();
      if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
        world.startRace();
      }
    } else if (world.screen === SCREEN_PAUSE) {
      world.resume();
    }
  }
  if (input.anyKey) {
    sound.unlock();
    input.anyKey = false;
  }
  if (input.consumeKey('p') || input.consumeKey('escape')) {
    if (world.screen === SCREEN_RACE) world.pause();
    else if (world.screen === SCREEN_PAUSE) world.resume();
    else if (world.screen === SCREEN_FINISH) world.setTrack(world.track.def.id);
  }
  if (input.consumeKey('r') && (world.screen === SCREEN_RACE || world.screen === SCREEN_PAUSE)) {
    world.startRace();
  }
  // Check the screen BEFORE consuming the key: consuming first would eat
  // the keypress on every other screen (Enter must still start a race
  // from the title screen below).
  if (world.screen === SCREEN_FINISH && input.consumeKey('enter')) {
    world.startRace();
  }
  if (world.screen === SCREEN_FINISH && input.consumeKey('t')) {
    world.setTrack(world.track.def.id);
  }
  if (input.consumeKey('m')) {
    sound.muted = !sound.muted;
  }
  // Keyboard track select on the title screen: 1/2/3, Enter to start.
  if (world.screen === SCREEN_TITLE) {
    for (let i = 0; i < TRACKS.length; i += 1) {
      if (input.consumeKey(String(i + 1))) world.setTrack(TRACKS[i].id);
    }
    if (input.consumeKey('enter')) world.startRace();
  }
}
