// LUMEN DRIFT: the game itself. One state machine (title -> playing ->
// paused -> gameover), one loop, all the scoring: kills feed a combo
// multiplier, lumen shards pay bonus points, and getting close to danger
// pays a graze bonus — so the scoring system rewards risk, not camping.
import { CONFIG, ENEMY_TYPES } from './config.js';
import { makeRng, randomIn } from './random.js';
import { Player } from './player.js';
import { Enemy, WaveDirector } from './enemies.js';
import { ParticleField } from './particles.js';
import { SoundBank } from './audio.js';

const BEST_KEY = 'lumen-drift-best';

export function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Storage may be unavailable (private mode, hosted sandbox); the
    // score still shows on the game-over screen either way.
  }
}

export class Game {
  constructor(canvas, input) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = input;
    this.sounds = new SoundBank();
    this.particles = new ParticleField();
    this.rng = makeRng((Date.now() % 2147483647) || 1);
    this.director = new WaveDirector(this.rng);
    this.player = new Player(CONFIG.width / 2, CONFIG.height / 2 + 60);
    this.state = 'title';
    this.score = 0;
    this.best = loadBest();
    this.lives = CONFIG.startLives;
    this.wave = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.kills = 0;
    this.shardsCollected = 0;
    this.grazes = 0;
    this.bullets = [];
    this.enemies = [];
    this.orbs = [];
    this.shards = [];
    this.time = 0;
    this.shake = 0;
    this.hitStop = 0;
    this.waveBanner = 0;
    this.waveBannerText = '';
    this.nebulae = [
      { x: 180, y: 150, radius: 220, color: 'rgba(64,224,255,0.07)' },
      { x: 800, y: 480, radius: 260, color: 'rgba(255,93,143,0.06)' },
      { x: 520, y: 330, radius: 300, color: 'rgba(179,136,255,0.05)' },
    ];
    this.particles.seedStars(this.rng, CONFIG.width, CONFIG.height);
    this.input.onFirstGesture = () => this.sounds.ensure();
    this.input.onKeyAction = (key) => this.handleKeyAction(key);
  }

  // ---- state transitions -------------------------------------------------

  startGame() {
    this.score = 0;
    this.lives = CONFIG.startLives;
    this.combo = 1;
    this.comboTimer = 0;
    this.kills = 0;
    this.shardsCollected = 0;
    this.grazes = 0;
    this.bullets = [];
    this.enemies = [];
    this.orbs = [];
    this.shards = [];
    this.player.reset(CONFIG.width / 2, CONFIG.height / 2 + 60);
    this.state = 'playing';
    this.startWave(1);
  }

  startWave(wave) {
    this.wave = wave;
    this.director.startWave(wave);
    this.waveBanner = 2.2;
    this.waveBannerText = `WAVE ${wave}`;
    this.sounds.waveHorn();
  }

  gameOver() {
    this.state = 'gameover';
    if (this.score > this.best) {
      this.best = this.score;
      saveBest(this.score);
    }
    this.sounds.gameOver();
  }

  handleKeyAction(key) {
    if (key === 'm') {
      this.sounds.ensure();
      this.sounds.toggleMute();
      return;
    }
    if (key === 'enter' || key === ' ') {
      if (this.state === 'title' || this.state === 'gameover') this.startGame();
      return;
    }
    if (key === 'r') {
      if (this.state !== 'title') this.startGame();
      return;
    }
    if (key === 'p' || key === 'escape') {
      if (this.state === 'playing') this.state = 'paused';
      else if (this.state === 'paused') this.state = 'playing';
    }
  }

  // ---- scoring ------------------------------------------------------------

  addScore(base, x, y, label) {
    const gained = base * this.combo;
    this.score += gained;
    if (label || gained !== base) {
      this.particles.popup(x, y, `+${gained.toLocaleString('en-US')}`, '#ffd166', 15);
    }
    return gained;
  }

  raiseCombo() {
    this.combo = Math.min(CONFIG.maxCombo, this.combo + 1);
    this.comboTimer = CONFIG.comboWindowSeconds;
  }

  dropShards(x, y, count, rng) {
    for (let i = 0; i < count; i += 1) {
      const angle = rng() * Math.PI * 2;
      const distance = randomIn(rng, 12, 42);
      this.shards.push({
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
        vx: Math.cos(angle) * 40,
        vy: Math.sin(angle) * 40,
        life: CONFIG.shardLifetimeSeconds,
        age: 0,
        pulse: rng() * Math.PI * 2,
      });
    }
  }

  // ---- update -------------------------------------------------------------

  update(dt) {
    this.time += dt;
    this.particles.update(dt);
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      return;
    }
    if (this.state !== 'playing') return;

    // Combo decays if the player stops scoring.
    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    const move = this.input.moveVector();
    const aim = this.input.aim;
    const bullet = this.player.update(dt, move, aim, this.input.firing);
    if (bullet) {
      this.bullets.push(bullet);
      this.sounds.shoot();
    }

    // Wave director.
    for (const type of this.director.update(dt, this.enemies.length)) {
      const point = this.director.spawnPoint();
      this.enemies.push(new Enemy(type, point.x, point.y, this.wave));
    }
    if (this.director.updateBetween(dt)) this.startWave(this.wave + 1);

    // Enemies, and the orbs weavers and heralds throw.
    for (const enemy of this.enemies) {
      const fired = enemy.update(dt, this.player.x, this.player.y, this.wave);
      if (fired) this.orbs.push(...fired);
    }

    // Bullets.
    for (const bullet of this.bullets) {
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
    }
    this.bullets = this.bullets.filter(
      (b) => b.x > 0 && b.x < CONFIG.width && b.y > 0 && b.y < CONFIG.height,
    );

    // Hostile orbs drift and fade.
    for (const orb of this.orbs) {
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
    }
    this.orbs = this.orbs.filter(
      (o) => o.x > -20 && o.x < CONFIG.width + 20 && o.y > -20 && o.y < CONFIG.height + 20,
    );

    // Shards drift, sparkle, expire.
    for (const shard of this.shards) {
      shard.age += dt;
      shard.x += shard.vx * dt;
      shard.y += shard.vy * dt;
      shard.vx *= 1 - 2 * dt;
      shard.vy *= 1 - 2 * dt;
    }
    this.shards = this.shards.filter((s) => s.age < s.life);

    this.collideBullets();
    this.collidePlayer();
    this.collectShards();
    this.grazeCheck();

    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 3);
  }

  collideBullets() {
    const dead = new Set();
    const spentBullets = new Set();
    for (let bi = 0; bi < this.bullets.length; bi += 1) {
      const bullet = this.bullets[bi];
      for (const enemy of this.enemies) {
        if (dead.has(enemy.id)) continue;
        const dx = enemy.x - bullet.x;
        const dy = enemy.y - bullet.y;
        const reach = enemy.radius + bullet.radius;
        if (dx * dx + dy * dy < reach * reach) {
          spentBullets.add(bi);
          if (enemy.damage(bullet.damage)) dead.add(enemy.id);
          break;
        }
      }
    }
    this.bullets = this.bullets.filter((_, i) => !spentBullets.has(i));
    if (dead.size === 0) return;
    for (const enemy of this.enemies.filter((e) => dead.has(e.id))) {
      this.killEnemy(enemy);
    }
    this.enemies = this.enemies.filter((e) => !dead.has(e.id));
  }

  killEnemy(enemy) {
    this.kills += 1;
    this.addScore(enemy.score, enemy.x, enemy.y);
    this.raiseCombo();
    this.particles.burst(enemy.x, enemy.y, enemy.color, enemy.type === 'herald' ? 46 : 20);
    this.sounds.explosion(enemy.type === 'herald');
    this.hitStop = enemy.type === 'herald' ? 0.09 : 0.03;
    if (enemy.type === 'herald') this.shake = 1;
    // Splitters break apart; the rest drop lumen shards worth collecting.
    if (enemy.type === 'splitter') {
      for (let i = 0; i < 3; i += 1) {
        const angle = (i / 3) * Math.PI * 2 + Math.random();
        const mote = new Enemy('mote', enemy.x + Math.cos(angle) * 24, enemy.y + Math.sin(angle) * 24, this.wave);
        mote.speed *= 1.25;
        this.enemies.push(mote);
      }
    } else {
      this.dropShards(enemy.x, enemy.y, enemy.type === 'herald' ? 6 : 1 + Math.floor(Math.random() * 2), Math.random);
    }
  }

  collidePlayer() {
    if (this.player.invulnerable) return;
    const hitBy = (x, y, radius) => {
      const dx = x - this.player.x;
      const dy = y - this.player.y;
      const reach = radius + this.player.radius * 0.8;
      return dx * dx + dy * dy < reach * reach;
    };
    for (const enemy of this.enemies) {
      if (hitBy(enemy.x, enemy.y, enemy.radius)) return this.playerHit(enemy.x, enemy.y);
    }
    for (const orb of this.orbs) {
      if (hitBy(orb.x, orb.y, orb.radius)) return this.playerHit(orb.x, orb.y);
    }
  }

  playerHit(x, y) {
    this.lives -= 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.particles.burst(this.player.x, this.player.y, '#40e0ff', 34, 300);
    this.particles.burst(x, y, '#ff4d4d', 16, 200);
    this.sounds.hit();
    this.shake = 1;
    this.hitStop = 0.12;
    if (this.lives <= 0) {
      this.gameOver();
      return;
    }
    this.player.reset(CONFIG.width / 2, CONFIG.height / 2 + 60);
  }

  collectShards() {
    const remaining = [];
    for (const shard of this.shards) {
      const dx = shard.x - this.player.x;
      const dy = shard.y - this.player.y;
      if (dx * dx + dy * dy < 34 * 34) {
        this.shardsCollected += 1;
        this.addScore(CONFIG.points.shard, shard.x, shard.y - 10);
        this.raiseCombo();
        this.sounds.pickup(this.combo);
        this.particles.burst(shard.x, shard.y, '#ffd166', 6, 120);
      } else {
        remaining.push(shard);
      }
    }
    this.shards = remaining;
  }

  grazeCheck() {
    if (this.player.invulnerable) return;
    for (const enemy of this.enemies) {
      const dx = enemy.x - this.player.x;
      const dy = enemy.y - this.player.y;
      const distance = Math.hypot(dx, dy);
      const grazeBand = enemy.radius + this.player.radius + CONFIG.grazeDistance;
      if (distance < grazeBand && distance > enemy.radius + this.player.radius && !enemy.grazed) {
        enemy.grazed = true;
        this.grazes += 1;
        this.score += CONFIG.grazePoints;
        this.particles.popup(this.player.x, this.player.y - 24, `GRAZE +${CONFIG.grazePoints}`, '#7dffb0', 14);
        this.sounds.graze();
      } else if (distance >= grazeBand) {
        enemy.grazed = false;
      }
    }
  }

  // ---- render -------------------------------------------------------------

  render() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0) {
      const magnitude = this.shake * 7;
      ctx.translate((Math.random() - 0.5) * magnitude, (Math.random() - 0.5) * magnitude);
    }
    this.particles.drawBackground(ctx, CONFIG.width, CONFIG.height, this.time, this.nebulae);

    // Play-area frame.
    ctx.strokeStyle = 'rgba(64,224,255,0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(CONFIG.playSide, CONFIG.playTop, CONFIG.width - CONFIG.playSide * 2, CONFIG.height - CONFIG.playTop - CONFIG.playBottom);

    this.drawShards(ctx);
    this.drawOrbs(ctx);
    for (const enemy of this.enemies) enemy.draw(ctx);
    if (this.state === 'playing' || this.state === 'paused') this.player.draw(ctx, this.time, this.particles);
    this.drawBullets(ctx);
    this.particles.draw(ctx);
    ctx.restore();

    this.drawHud(ctx);
    if (this.state === 'title') this.drawTitle(ctx);
    if (this.state === 'paused') this.drawPaused(ctx);
    if (this.state === 'gameover') this.drawGameOver(ctx);
    if (this.waveBanner > 0 && this.state === 'playing') this.drawWaveBanner(ctx);
  }

  drawBullets(ctx) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const bullet of this.bullets) {
      ctx.strokeStyle = '#9ff3ff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(bullet.x - bullet.vx * 0.016, bullet.y - bullet.vy * 0.016);
      ctx.lineTo(bullet.x, bullet.y);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawOrbs(ctx) {
    for (const orb of this.orbs) {
      const glow = ctx.createRadialGradient(orb.x, orb.y, 1, orb.x, orb.y, orb.radius * 2.4);
      glow.addColorStop(0, 'rgba(255,77,77,0.8)');
      glow.addColorStop(1, 'rgba(255,77,77,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.radius * 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff8a8a';
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.radius * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawShards(ctx) {
    for (const shard of this.shards) {
      const blink = 0.6 + 0.4 * Math.sin(this.time * 6 + shard.pulse);
      const fade = shard.age > shard.life - 1.5 ? (shard.life - shard.age) / 1.5 : 1;
      ctx.save();
      ctx.translate(shard.x, shard.y);
      ctx.rotate(this.time * 2 + shard.pulse);
      ctx.globalAlpha = blink * fade;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(5, 0);
      ctx.lineTo(0, 7);
      ctx.lineTo(-5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawHud(ctx) {
    const pad = 18;
    ctx.save();
    ctx.textBaseline = 'middle';
    // Score, top centre, big and always legible.
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.palette.score;
    ctx.fillText(this.score.toLocaleString('en-US'), CONFIG.width / 2, 26);
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#7fa8c9';
    ctx.fillText('S C O R E', CONFIG.width / 2, 48);
    // Combo, under the score while it lasts.
    if (this.combo > 1 && this.state === 'playing') {
      const width = 120 * (this.comboTimer / CONFIG.comboWindowSeconds);
      ctx.fillStyle = 'rgba(255,209,102,0.25)';
      ctx.fillRect(CONFIG.width / 2 - 60, 56, 120, 4);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(CONFIG.width / 2 - 60, 56, width, 4);
      ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#ffd166';
      ctx.fillText(`COMBO x${this.combo}`, CONFIG.width / 2, 74);
    }
    // Lives / ships, top left corner.
    ctx.textAlign = 'left';
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#7fa8c9';
    ctx.fillText('S H I P S', pad, 14);
    for (let i = 0; i < Math.max(0, this.lives); i += 1) {
      const x = pad + 8 + i * 26;
      const y = 34;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#eaf6ff';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-7, 7);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-7, -7);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#40e0ff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
    // Wave, top right corner.
    ctx.textAlign = 'right';
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#7fa8c9';
    ctx.fillText('W A V E', CONFIG.width - pad, 14);
    ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = CONFIG.palette.score;
    ctx.fillText(String(Math.max(1, this.wave)), CONFIG.width - pad, 36);
    ctx.restore();
  }

  drawWaveBanner(ctx) {
    const alpha = Math.min(1, this.waveBanner);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#eaf6ff';
    ctx.shadowColor = '#40e0ff';
    ctx.shadowBlur = 24;
    ctx.fillText(this.waveBannerText, CONFIG.width / 2, CONFIG.height / 2 - 40);
    ctx.shadowBlur = 0;
    ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#9fd8ef';
    const hint = this.wave === 1
      ? 'Blast the void moths — grab their lumen shards to raise your combo'
      : this.wave % 5 === 0
        ? 'Something huge is coming…'
        : 'They come faster now — stay close, stay greedy';
    ctx.fillText(hint, CONFIG.width / 2, CONFIG.height / 2 - 4);
    ctx.restore();
    this.waveBanner -= 1 / 60;
  }

  drawTitle(ctx) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(5,6,15,0.55)';
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
    const bob = Math.sin(this.time * 1.4) * 6;
    ctx.font = 'bold 64px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#eaf6ff';
    ctx.shadowColor = '#40e0ff';
    ctx.shadowBlur = 30;
    ctx.fillText('LUMEN DRIFT', CONFIG.width / 2, 210 + bob);
    ctx.shadowBlur = 0;
    ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#9fd8ef';
    ctx.fillText('Fly the last light-ship. Blast the void moths.', CONFIG.width / 2, 258 + bob);
    ctx.fillText('Grab their lumen shards — the closer the danger, the bigger the score.', CONFIG.width / 2, 284 + bob);
    ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#7fa8c9';
    ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      HOLD CLICK / SPACE — fire', CONFIG.width / 2, 340);
    ctx.fillText('P — pause      M — mute      R — restart', CONFIG.width / 2, 366);
    if (Math.floor(this.time * 1.6) % 2 === 0) {
      ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#ffd166';
      ctx.fillText('PRESS ENTER TO FLY', CONFIG.width / 2, 440);
    }
    if (this.best > 0) {
      ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#7fa8c9';
      ctx.fillText(`BEST  ${this.best.toLocaleString('en-US')}`, CONFIG.width / 2, 486);
    }
    ctx.restore();
  }

  drawPaused(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(5,6,15,0.6)';
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText('PAUSED', CONFIG.width / 2, CONFIG.height / 2 - 10);
    ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#9fd8ef';
    ctx.fillText('Press P to keep flying', CONFIG.width / 2, CONFIG.height / 2 + 28);
    ctx.restore();
  }

  drawGameOver(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(8,4,12,0.72)';
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
    ctx.textAlign = 'center';
    ctx.font = 'bold 56px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ff5d8f';
    ctx.shadowColor = '#ff5d8f';
    ctx.shadowBlur = 26;
    ctx.fillText('GAME OVER', CONFIG.width / 2, 190);
    ctx.shadowBlur = 0;
    ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#7fa8c9';
    ctx.fillText('F I N A L   S C O R E', CONFIG.width / 2, 250);
    ctx.font = 'bold 52px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText(this.score.toLocaleString('en-US'), CONFIG.width / 2, 306);
    ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#9fd8ef';
    ctx.fillText(`WAVE ${Math.max(1, this.wave)}   •   ${this.kills} MOTHS BLASTED   •   ${this.shardsCollected} SHARDS   •   ${this.grazes} GRAZES`, CONFIG.width / 2, 356);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`BEST  ${this.best.toLocaleString('en-US')}`, CONFIG.width / 2, 392);
    if (Math.floor(this.time * 1.6) % 2 === 0) {
      ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#eaf6ff';
      ctx.fillText('PRESS R TO FLY AGAIN', CONFIG.width / 2, 452);
    }
    ctx.restore();
  }

  // ---- main loop ----------------------------------------------------------

  frame(now) {
    const dt = Math.min(0.05, (now - (this.lastNow ?? now)) / 1000 || 0.016);
    this.lastNow = now;
    this.update(dt);
    this.render();
    this.input.endFrame();
  }
}
