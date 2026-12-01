// Enemies and the wave director: five void creatures, each with one readable
// behaviour, spawned in escalating waves. The director owns the spawn queue;
// the game owns collisions and scoring.
import { CONFIG, ENEMY_TYPES, waveMix } from './config.js';
import { pickWeighted, randomEdgePoint, randomIn } from './random.js';

let nextId = 1;

export class Enemy {
  constructor(type, x, y, wave) {
    const spec = ENEMY_TYPES[type];
    this.id = nextId;
    nextId += 1;
    this.type = type;
    this.x = x;
    this.y = y;
    this.hp = spec.hp + (type === 'herald' ? Math.floor(wave / 5) * 4 : 0);
    this.maxHp = this.hp;
    this.speed = spec.speed * (1 + Math.min(0.6, (wave - 1) * 0.05));
    this.radius = spec.radius;
    this.score = spec.score;
    this.color = spec.color;
    this.angle = 0;
    this.stateTimer = randomIn(Math.random, 0, 1);
    this.state = 'chase';
    this.flash = 0;
    this.orbs = [];
    this.lungeVx = 0;
    this.lungeVy = 0;
    this.spin = Math.random() * Math.PI * 2;
  }

  // Returns enemy orbs the weaver / herald fired this frame (or null).
  update(dt, playerX, playerY, wave) {
    this.flash = Math.max(0, this.flash - dt);
    this.spin += dt * 2;
    const dx = playerX - this.x;
    const dy = playerY - this.y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    const towardX = dx / distance;
    const towardY = dy / distance;
    let fired = null;

    if (this.type === 'darter') {
      this.stateTimer -= dt;
      if (this.state === 'chase') {
        this.x += towardX * this.speed * dt;
        this.y += towardY * this.speed * dt;
        if (this.stateTimer <= 0 && distance < 260) {
          this.state = 'aim';
          this.stateTimer = 0.55;
        }
      } else if (this.state === 'aim') {
        // Telegraph: the darter flashes and holds still before it lunges.
        this.flash = 0.1;
        if (this.stateTimer <= 0) {
          this.state = 'lunge';
          this.stateTimer = 0.42;
          this.lungeVx = towardX * this.speed * 4.4;
          this.lungeVy = towardY * this.speed * 4.4;
        }
      } else {
        this.x += this.lungeVx * dt;
        this.y += this.lungeVy * dt;
        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = randomIn(Math.random, 0.8, 1.6);
        }
      }
    } else if (this.type === 'weaver') {
      // Keeps its distance and lobs slow orbs at the player.
      const desired = 240;
      const drift = distance < desired ? -1 : 1;
      this.x += (towardX * drift * this.speed + -towardY * 0.7 * this.speed) * dt;
      this.y += (towardY * drift * this.speed + towardX * 0.7 * this.speed) * dt;
      this.stateTimer -= dt;
      if (this.stateTimer <= 0 && distance < 480) {
        this.stateTimer = 2.4;
        fired = [{
          x: this.x, y: this.y,
          vx: towardX * 150, vy: towardY * 150,
          radius: 7, hostile: true,
        }];
      }
    } else if (this.type === 'herald') {
      this.x += towardX * this.speed * dt;
      this.y += towardY * this.speed * dt;
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.stateTimer = 2.8;
        fired = [];
        for (let i = 0; i < 10; i += 1) {
          const angle = (i / 10) * Math.PI * 2 + this.spin * 0.3;
          fired.push({
            x: this.x, y: this.y,
            vx: Math.cos(angle) * 130, vy: Math.sin(angle) * 130,
            radius: 7, hostile: true,
          });
        }
      }
    } else {
      // Motes and splitters drift straight at the player.
      this.x += towardX * this.speed * dt;
      this.y += towardY * this.speed * dt;
    }

    // Stay inside the play area.
    this.x = Math.min(CONFIG.width - CONFIG.playSide - this.radius, Math.max(CONFIG.playSide + this.radius, this.x));
    this.y = Math.min(CONFIG.height - CONFIG.playBottom - this.radius, Math.max(CONFIG.playTop + this.radius, this.y));
    return fired;
  }

  damage(amount) {
    this.hp -= amount;
    this.flash = 0.12;
    return this.hp <= 0;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, this.radius * 2.2);
    glow.addColorStop(0, this.color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    if (this.type === 'mote') {
      // A spiked void mote.
      ctx.rotate(this.spin);
      ctx.fillStyle = this.color;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2;
        const outer = i % 2 === 0 ? this.radius : this.radius * 0.55;
        const px = Math.cos(angle) * outer;
        const py = Math.sin(angle) * outer;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1a0b12';
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 0.32, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === 'darter') {
      // A dart that points where it is about to lunge.
      ctx.rotate(Math.atan2(this.lungeVy, this.lungeVx) || this.spin);
      ctx.fillStyle = this.flash > 0 ? '#ffffff' : this.color;
      ctx.beginPath();
      ctx.moveTo(this.radius + 4, 0);
      ctx.lineTo(-this.radius, this.radius * 0.7);
      ctx.lineTo(-this.radius * 0.5, 0);
      ctx.lineTo(-this.radius, -this.radius * 0.7);
      ctx.closePath();
      ctx.fill();
    } else if (this.type === 'splitter') {
      // A hex shell with three bright cores.
      ctx.rotate(this.spin * 0.5);
      ctx.fillStyle = this.color;
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const angle = (i / 6) * Math.PI * 2;
        const px = Math.cos(angle) * this.radius;
        const py = Math.sin(angle) * this.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#efe6ff';
      for (let i = 0; i < 3; i += 1) {
        const angle = (i / 3) * Math.PI * 2 + this.spin;
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * this.radius * 0.45, Math.sin(angle) * this.radius * 0.45, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (this.type === 'weaver') {
      // A ring that weaves: an outer halo and a pulsing eye.
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * (0.35 + 0.15 * Math.sin(this.spin * 3)), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#06210f';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Herald: a big crowned orb with a health ring.
      ctx.rotate(this.spin * 0.25);
      ctx.fillStyle = this.color;
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const angle = (i / 10) * Math.PI * 2;
        const outer = i % 2 === 0 ? this.radius : this.radius * 0.62;
        const px = Math.cos(angle) * outer;
        const py = Math.sin(angle) * outer;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2a1200';
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 0.18, 0, Math.PI * 2);
      ctx.fill();
      // Health ring.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 8, -Math.PI / 2, -Math.PI / 2 + (this.hp / this.maxHp) * Math.PI * 2);
      ctx.stroke();
    }
    if (this.flash > 0 && this.type !== 'darter') {
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export class WaveDirector {
  constructor(rng) {
    this.rng = rng;
    this.wave = 0;
    this.queue = [];
    this.spawnTimer = 0;
    this.betweenTimer = 0;
    this.active = false;
  }

  startWave(wave) {
    this.wave = wave;
    const budget = CONFIG.baseWaveBudget + (wave - 1) * CONFIG.waveBudgetGrowth;
    this.queue = [];
    for (let i = 0; i < budget; i += 1) {
      this.queue.push(pickWeighted(this.rng, waveMix(wave)));
    }
    if (wave % 5 === 0) this.queue.push('herald');
    this.spawnTimer = 0.4;
    this.active = true;
  }

  // Returns enemy types to spawn this frame (empty while between waves).
  update(dt, enemiesAlive) {
    if (!this.active) return [];
    if (this.queue.length === 0) {
      if (enemiesAlive === 0) {
        this.active = false;
        this.betweenTimer = CONFIG.betweenWaveSeconds;
      }
      return [];
    }
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = Math.max(0.3, CONFIG.spawnIntervalSeconds - this.wave * 0.04);
      const type = this.queue.shift();
      return [type];
    }
    return [];
  }

  updateBetween(dt) {
    if (this.active) return false;
    this.betweenTimer -= dt;
    return this.betweenTimer <= 0;
  }

  spawnPoint() {
    return randomEdgePoint(this.rng, CONFIG.width, CONFIG.height, 28);
  }
}
