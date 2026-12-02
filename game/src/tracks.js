// The three circuits. Each one is a closed loop of control points in world
// space; track.js turns them into a smooth sampled centreline. The shapes
// are the game's identity: an oval with a kink, a harbour full of hairpins,
// and a canyon of esses. All names, places and scenery are invented.
export const TRACKS = [
  {
    id: 'sunset-oval',
    name: 'Sunset Oval',
    place: 'Marigold Bay',
    blurb: 'Fast and forgiving. Brake late, carry speed, mind the kink.',
    width: 150,
    parLapMs: 26000,
    // A rounded rectangle with a kink on the back straight.
    points: [
      [420, 320], [900, 260], [1500, 260], [2050, 300], [2320, 520],
      [2360, 850], [2240, 1080], [1980, 1160], [1700, 1060], [1420, 1180],
      [1100, 1120], [760, 1240], [420, 1150], [280, 880], [300, 560],
    ],
    scenery: 'bay',
  },
  {
    id: 'harbor-hairpins',
    name: 'Harbor Hairpins',
    place: 'Port Callisto',
    blurb: 'Slow in, fast out. The hairpins punish late braking.',
    width: 132,
    parLapMs: 34000,
    points: [
      [500, 400], [1050, 300], [1650, 340], [2150, 300], [2380, 520],
      [2250, 780], [1850, 700], [1650, 950], [1950, 1150], [2250, 1080],
      [2380, 1300], [2050, 1450], [1500, 1380], [1250, 1150], [900, 1380],
      [500, 1300], [330, 1000], [420, 700],
    ],
    scenery: 'harbor',
  },
  {
    id: 'canyon-esses',
    name: 'Canyon Esses',
    place: 'Red Mesa',
    blurb: 'A rhythm section of esses, then one long desert straight.',
    width: 140,
    parLapMs: 27000,
    points: [
      [400, 900], [700, 500], [1100, 620], [1350, 350], [1750, 480],
      [2050, 300], [2350, 550], [2250, 950], [1900, 1150], [1500, 1000],
      [1200, 1300], [800, 1150], [550, 1350], [320, 1150],
    ],
    scenery: 'canyon',
  },
];

export function trackById(id) {
  return TRACKS.find((t) => t.id === id) ?? TRACKS[0];
}
