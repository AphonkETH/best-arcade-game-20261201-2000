// LUMEN DRIFT tuning: every number that shapes how the game feels lives here,
// so balancing the game means editing this one file.
export const CONFIG = {
  width: 960,
  height: 640,
  // Play area inset from the canvas edge (the HUD lives above it).
  playTop: 64,
  playBottom: 16,
  playSide: 16,

  playerRadius: 13,
  playerAccel: 2600,
  playerMaxSpeed: 340,
  playerDrag: 4.2,
  fireInterval: 0.115,
  bulletSpeed: 640,
  bulletRadius: 4,
  bulletDamage: 1,

  startLives: 3,
  invulnerableSeconds: 2.0,
  comboWindowSeconds: 4.0,
  maxCombo: 8,
  shardLifetimeSeconds: 6.0,
  grazeDistance: 26,
  grazePoints: 50,

  // Wave director: each wave spawns a budget of enemies; the budget grows
  // and the mix shifts toward faster, tougher types as waves climb.
  baseWaveBudget: 6,
  waveBudgetGrowth: 3,
  spawnIntervalSeconds: 0.85,
  betweenWaveSeconds: 3.0,

  // Points are multiplied by the combo, so risk pays: shards and kills
  // near danger feed the multiplier, a hit resets it to one.
  points: { mote: 100, darter: 200, splitter: 300, weaver: 400, herald: 2000, shard: 25 },

  palette: {
    background: '#05060f',
    score: '#eaf6ff',
    accent: '#40e0ff',
    gold: '#ffd166',
    pink: '#ff5d8f',
    green: '#7dffb0',
    violet: '#b388ff',
    danger: '#ff4d4d',
  },
};

// Enemy table: one row per type the wave director may spawn.
export const ENEMY_TYPES = {
  mote:     { hp: 1, speed: 62,  radius: 13, score: 100, color: '#ff5d8f', minWave: 1 },
  darter:   { hp: 2, speed: 96,  radius: 12, score: 200, color: '#ffd166', minWave: 2 },
  splitter: { hp: 3, speed: 54,  radius: 18, score: 300, color: '#b388ff', minWave: 3 },
  weaver:   { hp: 2, speed: 48,  radius: 14, score: 400, color: '#7dffb0', minWave: 4 },
  herald:   { hp: 22, speed: 34, radius: 34, score: 2000, color: '#ff8c42', minWave: 5 },
};

// Which types a wave may draw from, and their relative weights.
export function waveMix(wave) {
  const mix = [['mote', 10]];
  if (wave >= 2) mix.push(['darter', 5 + wave]);
  if (wave >= 3) mix.push(['splitter', 3 + wave]);
  if (wave >= 4) mix.push(['weaver', 2 + wave]);
  return mix;
}
