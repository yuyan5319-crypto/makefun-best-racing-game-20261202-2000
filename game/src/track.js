// Track geometry: a closed Catmull-Rom spline through the control points,
// sampled into a dense centreline. Everything the race needs — where a car
// is on the lap, how sharp the road ahead is, whether it is off the
// asphalt — is answered from that one array of samples.
import { trackById } from './tracks.js';

const SAMPLES_PER_SEGMENT = 24;

/** Catmull-Rom interpolation between p1 and p2, with p0/p3 as neighbours. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export class Track {
  constructor(trackId) {
    this.def = trackById(trackId);
    this.width = this.def.width;
    this.halfWidth = this.width / 2;
    // The control points are drawn on a small sketch grid; scale them up
    // so a lap takes ~25 seconds at racing speed instead of ~14.
    const WORLD_SCALE = 1.7;
    this.samples = this.sampleCentreline(
      this.def.points.map(([x, y]) => [x * WORLD_SCALE, y * WORLD_SCALE]),
    );
    this.length = this.samples.length;
    this.totalLength = this.computeLength();
    // Bounds for the camera and the minimap.
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const s of this.samples) {
      minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
      minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
    }
    this.bounds = { minX: minX - 260, minY: minY - 260, maxX: maxX + 260, maxY: maxY + 260 };
    // Pre-scattered scenery, seeded per track so it never moves.
    this.decor = this.scatterDecor();
  }

  sampleCentreline(points) {
    const out = [];
    const n = points.length;
    for (let i = 0; i < n; i += 1) {
      const p0 = points[(i - 1 + n) % n];
      const p1 = points[i];
      const p2 = points[(i + 1) % n];
      const p3 = points[(i + 2) % n];
      for (let k = 0; k < SAMPLES_PER_SEGMENT; k += 1) {
        const [x, y] = catmullRom(p0, p1, p2, p3, k / SAMPLES_PER_SEGMENT);
        out.push({ x, y, angle: 0, dist: 0 });
      }
    }
    // Heading of each sample, from its neighbours.
    for (let i = 0; i < out.length; i += 1) {
      const a = out[(i - 1 + out.length) % out.length];
      const b = out[(i + 1) % out.length];
      out[i].angle = Math.atan2(b.y - a.y, b.x - a.x);
    }
    return out;
  }

  computeLength() {
    let total = 0;
    for (let i = 0; i < this.samples.length; i += 1) {
      const a = this.samples[i];
      const b = this.samples[(i + 1) % this.samples.length];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      total += d;
      a.dist = total;
    }
    return total;
  }

  /** Distance along the lap (0..totalLength) of sample index i. */
  distAt(i) {
    return this.samples[((i % this.length) + this.length) % this.length].dist;
  }

  /** Nearest centreline sample to a point, searching near a hint index. */
  nearest(x, y, hint = 0) {
    // Coarse sweep every 8th sample, then refine around the best.
    let best = hint;
    let bestD = Infinity;
    for (let i = 0; i < this.length; i += 8) {
      const s = this.samples[i];
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    for (let o = -10; o <= 10; o += 1) {
      const i = (best + o + this.length) % this.length;
      const s = this.samples[i];
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    const s = this.samples[best];
    return { index: best, dist: Math.sqrt(bestD), sample: s };
  }

  /** Signed lateral offset from the centreline at sample i (positive = left). */
  lateral(x, y, i) {
    const s = this.samples[i];
    const dx = x - s.x;
    const dy = y - s.y;
    return -dx * Math.sin(s.angle) + dy * Math.cos(s.angle);
  }

  /** True when the point is on the asphalt (inside the road edges). */
  onRoad(x, y, hint = 0) {
    const near = this.nearest(x, y, hint);
    return near.dist <= this.halfWidth - 4;
  }

  /** Curvature ahead: mean absolute turn per metre over the next samples. */
  curvatureAhead(index, count) {
    let turn = 0;
    let prev = this.samples[index].angle;
    for (let k = 1; k <= count; k += 1) {
      const a = this.samples[(index + k) % this.length].angle;
      let d = a - prev;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      turn += Math.abs(d);
      prev = a;
    }
    return turn / count;
  }

  /** Start line pose: sample 0, cars gridded behind it. */
  startPose(slot) {
    const s = this.samples[0];
    const row = Math.floor(slot / 2);
    const side = slot % 2 === 0 ? -1 : 1;
    const back = 46 + row * 52;
    const lat = side * this.halfWidth * 0.45;
    const x = s.x - Math.cos(s.angle) * back - Math.sin(s.angle) * lat;
    const y = s.y - Math.sin(s.angle) * back + Math.cos(s.angle) * lat;
    return { x, y, angle: s.angle };
  }

  /** Deterministic scenery: trees, stands and tyre stacks away from the road. */
  scatterDecor() {
    let seed = 1234567;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const decor = [];
    const { minX, minY, maxX, maxY } = this.bounds;
    for (let i = 0; i < 260; i += 1) {
      const x = minX + rnd() * (maxX - minX);
      const y = minY + rnd() * (maxY - minY);
      if (this.onRoad(x, y, 0)) continue;
      const r = rnd();
      decor.push({
        x, y,
        kind: r < 0.62 ? 'tree' : r < 0.8 ? 'bush' : r < 0.92 ? 'tyres' : 'stand',
        size: 14 + rnd() * 26,
      });
    }
    return decor;
  }
}
