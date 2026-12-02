// Everything on screen: the track, the scenery, the cars, and every HUD
// element. The camera follows the player; a minimap keeps the whole
// circuit visible so the track reads in a single screenshot.
import { VIEW, RACE, COLORS } from './config.js';
import { TRACKS } from './tracks.js';
import { drawCar } from './car.js';
import { formatMs } from './world.js';
import {
  SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_PAUSE, SCREEN_FINISH,
} from './world.js';

const CAM_ZOOM = 1.05;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camX = 0;
    this.camY = 0;
    this.shake = 0;
  }

  /** Camera target: the player, eased toward the centre of the screen. */
  updateCamera(world, dt) {
    const p = world.player;
    const tx = p.x - VIEW.width / 2 / CAM_ZOOM;
    const ty = p.y - VIEW.height / 2 / CAM_ZOOM;
    const k = 1 - Math.exp(-5 * dt);
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
    if (world.player.offRoad && Math.abs(world.player.speed) > 150) this.shake = 3;
    this.shake *= Math.exp(-6 * dt);
  }

  draw(world) {
    const ctx = this.ctx;
    const track = world.track;
    ctx.save();
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    // Grass base.
    ctx.fillStyle = COLORS.grass;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;
    // On the title screen the camera pulls right out so the whole circuit
    // reads in one frame; in a race it follows the player.
    let zoom = CAM_ZOOM;
    let camX = this.camX;
    let camY = this.camY;
    if (world.screen === SCREEN_TITLE) {
      const b = track.bounds;
      zoom = Math.min(VIEW.width / (b.maxX - b.minX), VIEW.height / (b.maxY - b.minY)) * 0.94;
      camX = (b.minX + b.maxX) / 2 - VIEW.width / 2 / zoom;
      camY = (b.minY + b.maxY) / 2 - VIEW.height / 2 / zoom;
    }
    ctx.translate(-camX + sx, -camY + sy);
    ctx.scale(zoom, zoom);
    this.drawScenery(ctx, track);
    this.drawTrack(ctx, track);
    this.drawStartLine(ctx, track);
    for (const car of world.cars) drawCar(ctx, car);
    ctx.restore();
    // The title screen is a poster of its own: no HUD behind it.
    if (world.screen !== SCREEN_TITLE) this.drawHud(ctx, world);
    if (world.screen === SCREEN_TITLE) this.drawTitle(ctx, world);
    else if (world.screen === SCREEN_COUNTDOWN) this.drawCountdown(ctx, world);
    else if (world.screen === SCREEN_PAUSE) this.drawPause(ctx, world);
    else if (world.screen === SCREEN_FINISH) this.drawFinish(ctx, world);
    if (world.messageMs > 0 && world.screen === SCREEN_RACE) {
      this.banner(ctx, world.message, VIEW.height * 0.3);
    }
  }

  /** The road: wide asphalt band, darker edge, red/white curbs, centre dashes. */
  drawTrack(ctx, track) {
    const pts = track.samples;
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
    };
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // Curb band (wider, striped by dashes along the loop).
    path();
    ctx.strokeStyle = COLORS.curbB;
    ctx.lineWidth = track.width + 14;
    ctx.stroke();
    path();
    ctx.setLineDash([46, 46]);
    ctx.strokeStyle = COLORS.curbA;
    ctx.lineWidth = track.width + 14;
    ctx.stroke();
    ctx.setLineDash([]);
    // Asphalt.
    path();
    ctx.strokeStyle = COLORS.asphalt;
    ctx.lineWidth = track.width;
    ctx.stroke();
    // Edge lines.
    path();
    ctx.strokeStyle = COLORS.asphaltEdge;
    ctx.lineWidth = track.width - 8;
    ctx.stroke();
    // Centre dashes.
    path();
    ctx.setLineDash([34, 44]);
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.75;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
  }

  /** Chequered start/finish line across the road at sample 0. */
  drawStartLine(ctx, track) {
    const s = track.samples[0];
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    const hw = track.halfWidth;
    const cell = 12;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    for (let i = -Math.floor(hw / cell); i < Math.floor(hw / cell); i += 1) {
      for (let j = -1; j <= 0; j += 1) {
        ctx.fillStyle = (i + j) % 2 === 0 ? '#111111' : '#f5f2ea';
        ctx.fillRect(i * cell, j * cell + (j === 0 ? 0 : 0), cell, cell);
      }
    }
    ctx.restore();
  }

  /** Trees, bushes, tyre stacks and grandstands, seeded per track. */
  drawScenery(ctx, track) {
    const kind = track.def.scenery;
    // Ground tint per track: bay green, harbour grey-green, canyon sand.
    const tints = { bay: '#3f7a3a', harbor: '#4a7a4e', canyon: '#b98d54' };
    ctx.fillStyle = tints[kind] ?? COLORS.grass;
    ctx.fillRect(track.bounds.minX, track.bounds.minY,
      track.bounds.maxX - track.bounds.minX, track.bounds.maxY - track.bounds.minY);
    // A lake / harbour water patch in the infield for bay and harbor.
    if (kind !== 'canyon') {
      ctx.fillStyle = COLORS.water;
      ctx.beginPath();
      ctx.ellipse((track.bounds.minX + track.bounds.maxX) / 2 + 120,
        (track.bounds.minY + track.bounds.maxY) / 2 + 60, 300, 150, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const d of track.decor) {
      if (d.kind === 'tree') {
        ctx.fillStyle = '#2c5a28';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.size * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4c8a3f';
        ctx.beginPath();
        ctx.arc(d.x - d.size * 0.15, d.y - d.size * 0.15, d.size * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'bush') {
        ctx.fillStyle = '#5d9448';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.size * 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'tyres') {
        ctx.fillStyle = '#1c1c1e';
        for (let k = 0; k < 3; k += 1) {
          ctx.beginPath();
          ctx.arc(d.x + (k - 1) * d.size * 0.5, d.y, d.size * 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#555';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      } else {
        // Grandstand: a striped block with a roof.
        ctx.fillStyle = '#7d838c';
        ctx.fillRect(d.x - d.size, d.y - d.size * 0.5, d.size * 2, d.size);
        ctx.fillStyle = '#c33b2f';
        ctx.fillRect(d.x - d.size, d.y - d.size * 0.5, d.size * 2, d.size * 0.25);
        ctx.fillStyle = '#e8e4da';
        for (let k = 0; k < 5; k += 1) {
          ctx.fillRect(d.x - d.size + k * (d.size * 2 / 5), d.y - d.size * 0.2, 3, d.size * 0.6);
        }
      }
    }
  }

  /** HUD: lap, position, speed, timer, best lap and the minimap. */
  drawHud(ctx, world) {
    const p = world.player;
    const track = world.track;
    // Top-left: lap and position.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    this.panel(ctx, 16, 16, 240, 96);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    const lapText = p.finished ? `LAP ${RACE.laps}/${RACE.laps}` : `LAP ${Math.min(p.lap, RACE.laps)}/${RACE.laps}`;
    ctx.fillText(lapText, 32, 28);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#ffcf3d';
    const pos = world.playerPosition();
    ctx.fillText(`${pos}${['st', 'nd', 'rd', 'th'][pos - 1] ?? 'th'} / ${world.cars.length}`, 32, 66);
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(track.def.name, 130, 70);

    // Top-centre: race clock and best lap.
    ctx.textAlign = 'center';
    this.panel(ctx, VIEW.width / 2 - 130, 16, 260, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(formatMs(world.raceMs), VIEW.width / 2, 28);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#c8ccd2';
    ctx.fillText(p.bestLapMs ? `BEST ${formatMs(p.bestLapMs)}` : 'BEST —', VIEW.width / 2, 58);

    // Bottom-right: speedometer.
    const speed = Math.abs(p.speed) * 0.36;
    ctx.textAlign = 'right';
    this.panel(ctx, VIEW.width - 216, VIEW.height - 104, 200, 88);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(String(Math.round(speed)), VIEW.width - 48, VIEW.height - 92);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#c8ccd2';
    ctx.fillText('km/h', VIEW.width - 48, VIEW.height - 40);
    // Speed bar.
    const w = 160;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(VIEW.width - 200, VIEW.height - 24, w, 8);
    ctx.fillStyle = speed > 170 ? '#ff5d5d' : '#7be382';
    ctx.fillRect(VIEW.width - 200, VIEW.height - 24, w * Math.min(1, speed / 200), 8);

    // Minimap, bottom-left: whole track, cars as dots, player ringed.
    const mw = 220;
    const mh = 150;
    const mx = 16;
    const my = VIEW.height - mh - 16;
    this.panel(ctx, mx, my, mw, mh);
    const b = track.bounds;
    const sc = Math.min((mw - 24) / (b.maxX - b.minX), (mh - 24) / (b.maxY - b.minY));
    const ox = mx + 12 + ((mw - 24) - (b.maxX - b.minX) * sc) / 2;
    const oy = my + 12 + ((mh - 24) - (b.maxY - b.minY) * sc) / 2;
    const mapX = (x) => ox + (x - b.minX) * sc;
    const mapY = (y) => oy + (y - b.minY) * sc;
    ctx.strokeStyle = '#e8e4da';
    ctx.lineWidth = Math.max(2, track.width * sc * 0.7);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    track.samples.forEach((s, i) => {
      if (i === 0) ctx.moveTo(mapX(s.x), mapY(s.y));
      else ctx.lineTo(mapX(s.x), mapY(s.y));
    });
    ctx.closePath();
    ctx.stroke();
    for (const car of world.cars) {
      ctx.fillStyle = car.driver.color;
      ctx.beginPath();
      ctx.arc(mapX(car.x), mapY(car.y), car === p ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (car === p) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    // Off-road warning.
    if (p.offRoad && world.screen === SCREEN_RACE && Math.abs(p.speed) > 60) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffb347';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('OFF TRACK — SLOWING DOWN', VIEW.width / 2, VIEW.height - 140);
    }
  }

  panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(12, 16, 22, 0.62)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
  }

  banner(ctx, text, y) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(12,16,22,0.7)';
    const w = ctx.measureText(text).width + 48;
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - w / 2, y - 8, w, 48, 10);
    ctx.fill();
    ctx.fillStyle = '#ffcf3d';
    ctx.fillText(text, VIEW.width / 2, y);
  }

  /** Title screen: game name, track cards, controls, start button. */
  drawTitle(ctx, world) {
    ctx.fillStyle = 'rgba(10, 14, 20, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf3d';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('SUNSET CIRCUIT', VIEW.width / 2, 96);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('A top-down arcade racer — three laps, four cars, one chequered flag.', VIEW.width / 2, 140);
    // Track cards.
    const cards = this.trackCards(world);
    for (const card of cards) {
      const selected = world.track.def.id === card.track.id;
      ctx.fillStyle = selected ? 'rgba(255,207,61,0.22)' : 'rgba(255,255,255,0.08)';
      ctx.strokeStyle = selected ? '#ffcf3d' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = selected ? 3 : 1;
      ctx.beginPath();
      ctx.roundRect(card.x, card.y, card.w, card.h, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText(card.track.name, card.x + card.w / 2, card.y + 40);
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillStyle = '#c8ccd2';
      ctx.fillText(card.track.place, card.x + card.w / 2, card.y + 70);
      ctx.fillText(card.track.blurb, card.x + card.w / 2, card.y + 98, card.w - 24);
      ctx.fillStyle = '#ffcf3d';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`PAR LAP ${formatMs(card.track.parLapMs)}`, card.x + card.w / 2, card.y + 126);
    }
    // Start button.
    const b = this.startButton();
    ctx.fillStyle = '#ffcf3d';
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.fillStyle = '#14181f';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('START RACE  ▶', VIEW.width / 2, b.y + 14);
    ctx.fillStyle = '#c8ccd2';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('↑ / W accelerate    ↓ / S brake & reverse    ← → steer    SPACE drift    P pause    R reset to track',
      VIEW.width / 2, 700);
    ctx.fillText('Click a track card to choose it. Beat Mira, Juno and Kip over 3 laps.',
      VIEW.width / 2, 730);
  }

  trackCards(world) {
    const w = 340;
    const h = 150;
    const gap = 32;
    const total = w * 3 + gap * 2;
    const x0 = (VIEW.width - total) / 2;
    const y = 200;
    return TRACKS.map((t, i) => ({ track: t, x: x0 + i * (w + gap), y, w, h }));
  }

  startButton() {
    return { x: VIEW.width / 2 - 150, y: 600, w: 300, h: 56 };
  }

  drawCountdown(ctx, world) {
    const n = Math.ceil(world.countdownMs / 1000);
    const cx = VIEW.width / 2;
    const cy = 220;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText(world.track.def.name.toUpperCase(), cx, 120);
    for (let i = 0; i < 3; i += 1) {
      const lit = n <= 3 - i;
      ctx.fillStyle = lit ? '#ff3b30' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(cx - 90 + i * 90, cy, 34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = n === 0 ? '#7be382' : '#ffffff';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillText(n === 0 ? 'GO!' : String(n), cx, cy + 110);
    ctx.fillStyle = '#c8ccd2';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Hold ↑ to launch. First to the line after 3 laps wins.', cx, cy + 170);
  }

  drawPause(ctx, world) {
    ctx.fillStyle = 'rgba(10, 14, 20, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW.width / 2, 320);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#c8ccd2';
    ctx.fillText('P or click to resume — R restarts the race — Esc quits to the title screen',
      VIEW.width / 2, 380);
  }

  drawFinish(ctx, world) {
    ctx.fillStyle = 'rgba(10, 14, 20, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    const order = world.standings();
    const you = order.indexOf(world.player) + 1;
    ctx.fillStyle = '#ffcf3d';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText(you === 1 ? '🏆 YOU WIN!' : `P${you} — RACE OVER`, VIEW.width / 2, 130);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`${world.track.def.name}  ·  ${RACE.laps} laps  ·  your time ${formatMs(world.player.finishMs || world.raceMs)}`,
      VIEW.width / 2, 172);
    // Results table.
    const x0 = VIEW.width / 2 - 300;
    const y0 = 220;
    ctx.textAlign = 'left';
    order.forEach((car, i) => {
      const y = y0 + i * 64;
      ctx.fillStyle = i === 0 ? 'rgba(255,207,61,0.18)' : 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.roundRect(x0, y, 600, 54, 10);
      ctx.fill();
      ctx.fillStyle = car.driver.color;
      ctx.beginPath();
      ctx.arc(x0 + 34, y + 27, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(`P${i + 1}`, x0 + 64, y + 18);
      ctx.fillText(car.driver.name, x0 + 140, y + 18);
      ctx.textAlign = 'right';
      const t = car.finished ? formatMs(car.finishMs) : `LAP ${car.lap}/${RACE.laps}`;
      ctx.fillText(t, x0 + 580, y + 18);
      ctx.textAlign = 'left';
      if (car.bestLapMs) {
        ctx.fillStyle = '#c8ccd2';
        ctx.font = '15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`BEST ${formatMs(car.bestLapMs)}`, x0 + 380, y + 20);
        ctx.textAlign = 'left';
      }
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c8ccd2';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press Enter to race again — T for the title screen', VIEW.width / 2, y0 + 4 * 64 + 40);
  }
}
