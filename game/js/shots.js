// Staged screenshot scenes: ?shot=title|play|chaos|over&seed=N renders one
// fixed, deterministic scene through the game's own render code, so the
// screenshots are real renders of this game and reproducible from the seed.
// Nothing here changes how the game plays; it only poses a moment in it.
import { CONFIG, ENEMY_TYPES } from './config.js';
import { makeRng, randomIn } from './random.js';
import { Enemy } from './enemies.js';

function scatterEnemies(game, rng, specs) {
  game.enemies = [];
  for (const [type, x, y] of specs) {
    const enemy = new Enemy(type, x, y, game.wave);
    enemy.spin = rng() * Math.PI * 2;
    if (type === 'darter') enemy.state = 'aim';
    game.enemies.push(enemy);
  }
}

function scatterBullets(game, rng, count) {
  game.bullets = [];
  for (let i = 0; i < count; i += 1) {
    const angle = randomIn(rng, -0.9, -0.5) + (i % 2 === 0 ? 0 : Math.PI * 0.12);
    game.bullets.push({
      x: randomIn(rng, 300, 700),
      y: randomIn(rng, 260, 520),
      vx: Math.cos(angle) * CONFIG.bulletSpeed,
      vy: Math.sin(angle) * CONFIG.bulletSpeed,
      radius: CONFIG.bulletRadius,
      damage: 1,
    });
  }
}

function scatterShards(game, rng, count) {
  game.shards = [];
  for (let i = 0; i < count; i += 1) {
    game.shards.push({
      x: randomIn(rng, 240, 760),
      y: randomIn(rng, 220, 520),
      vx: 0, vy: 0,
      life: CONFIG.shardLifetimeSeconds,
      age: randomIn(rng, 0, 1),
      pulse: rng() * Math.PI * 2,
    });
  }
}

function burstAt(game, x, y, color, count) {
  game.particles.burst(x, y, color, count, 200);
  // Age the burst a little so the screenshot catches it mid-bloom.
  for (const p of game.particles.particles) p.age = 0.18;
}

export function stageShot(game, shot, seed) {
  const rng = makeRng(seed);
  game.rng = rng;
  game.particles.seedStars(rng, CONFIG.width, CONFIG.height);
  game.time = 2.4;
  game.state = 'playing';
  game.player.x = CONFIG.width / 2;
  game.player.y = CONFIG.height / 2 + 90;
  game.player.vx = 0;
  game.player.vy = 0;
  game.player.angle = -Math.PI / 2 - 0.35;
  game.player.invulnerableUntil = 0;
  game.orbs = [];
  game.bullets = [];
  game.shards = [];

  if (shot === 'title') {
    game.state = 'title';
    game.score = 0;
    game.lives = CONFIG.startLives;
    game.wave = 0;
    game.combo = 1;
    game.best = 52400;
    game.enemies = [];
    return;
  }

  if (shot === 'play') {
    game.score = 12450;
    game.lives = 3;
    game.wave = 3;
    game.combo = 4;
    game.comboTimer = 3.1;
    game.kills = 41;
    game.shardsCollected = 38;
    game.grazes = 5;
    game.waveBanner = 0;
    scatterEnemies(game, rng, [
      ['mote', 640, 220],
      ['mote', 300, 300],
      ['darter', 720, 380],
      ['splitter', 250, 180],
      ['weaver', 800, 200],
      ['mote', 560, 470],
    ]);
    scatterBullets(game, rng, 5);
    scatterShards(game, rng, 5);
    burstAt(game, 700, 300, ENEMY_TYPES.mote.color, 16);
    return;
  }

  if (shot === 'chaos') {
    game.score = 38200;
    game.lives = 2;
    game.wave = 7;
    game.combo = 6;
    game.comboTimer = 2.6;
    game.kills = 118;
    game.shardsCollected = 104;
    game.grazes = 14;
    game.waveBanner = 0;
    scatterEnemies(game, rng, [
      ['herald', 700, 260],
      ['mote', 240, 200],
      ['mote', 340, 420],
      ['darter', 780, 430],
      ['darter', 180, 330],
      ['splitter', 480, 180],
      ['weaver', 830, 300],
      ['weaver', 160, 500],
      ['mote', 620, 520],
    ]);
    scatterBullets(game, rng, 8);
    scatterShards(game, rng, 7);
    game.orbs = [
      { x: 620, y: 340, vx: -90, vy: 60, radius: 7, hostile: true },
      { x: 300, y: 260, vx: 80, vy: 90, radius: 7, hostile: true },
      { x: 760, y: 380, vx: -70, vy: -80, radius: 7, hostile: true },
    ];
    burstAt(game, 420, 300, ENEMY_TYPES.splitter.color, 22);
    burstAt(game, 700, 260, ENEMY_TYPES.herald.color, 18);
    return;
  }

  if (shot === 'over') {
    game.state = 'gameover';
    game.score = 48200;
    game.best = 52400;
    game.lives = 0;
    game.wave = 9;
    game.combo = 1;
    game.kills = 152;
    game.shardsCollected = 141;
    game.grazes = 19;
    game.enemies = [];
    return;
  }

  return;
}
