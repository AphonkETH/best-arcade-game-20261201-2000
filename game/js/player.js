// The spark-ship: thrust, aim, fire, and the death that costs a life.
// The ship never reads the game state directly; the game hands it the input
// snapshot and the play-area bounds each frame.
import { CONFIG } from './config.js';

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2;
    this.radius = CONFIG.playerRadius;
    this.fireCooldown = 0;
    this.invulnerableUntil = 0;
    this.trailTimer = 0;
  }

  get invulnerable() {
    return performance.now() / 1000 < this.invulnerableUntil;
  }

  grantInvulnerability(seconds) {
    this.invulnerableUntil = performance.now() / 1000 + seconds;
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2;
    this.fireCooldown = 0;
    this.grantInvulnerability(CONFIG.invulnerableSeconds);
  }

  // Returns a bullet when the fire button is held and the cooldown is spent.
  update(dt, move, aim, firing) {
    this.vx += move.x * CONFIG.playerAccel * dt;
    this.vy += move.y * CONFIG.playerAccel * dt;
    const drag = Math.max(0, 1 - CONFIG.playerDrag * dt);
    this.vx *= drag;
    this.vy *= drag;
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > CONFIG.playerMaxSpeed) {
      this.vx = (this.vx / speed) * CONFIG.playerMaxSpeed;
      this.vy = (this.vy / speed) * CONFIG.playerMaxSpeed;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const top = CONFIG.playTop + this.radius;
    const bottom = CONFIG.height - CONFIG.playBottom - this.radius;
    const left = CONFIG.playSide + this.radius;
    const right = CONFIG.width - CONFIG.playSide - this.radius;
    this.x = Math.min(right, Math.max(left, this.x));
    this.y = Math.min(bottom, Math.max(top, this.y));
    this.angle = Math.atan2(aim.y - this.y, aim.x - this.x);

    this.fireCooldown -= dt;
    if (firing && this.fireCooldown <= 0) {
      this.fireCooldown = CONFIG.fireInterval;
      const noseX = this.x + Math.cos(this.angle) * (this.radius + 6);
      const noseY = this.y + Math.sin(this.angle) * (this.radius + 6);
      return {
        x: noseX,
        y: noseY,
        vx: Math.cos(this.angle) * CONFIG.bulletSpeed + this.vx * 0.35,
        vy: Math.sin(this.angle) * CONFIG.bulletSpeed + this.vy * 0.35,
        radius: CONFIG.bulletRadius,
        damage: CONFIG.bulletDamage,
      };
    }
    return null;
  }

  draw(ctx, time, particles) {
    this.trailTimer -= 1 / 60;
    if (this.trailTimer <= 0) {
      this.trailTimer = 0.03;
      const tailX = this.x - Math.cos(this.angle) * (this.radius + 2);
      const tailY = this.y - Math.sin(this.angle) * (this.radius + 2);
      particles.trail(tailX, tailY, '#40e0ff');
    }

    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.invulnerable && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
    // Glow halo.
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, this.radius * 2.6);
    halo.addColorStop(0, 'rgba(64,224,255,0.5)');
    halo.addColorStop(1, 'rgba(64,224,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius * 2.6, 0, Math.PI * 2);
    ctx.fill();
    // Hull: a dart with swept wings, drawn pointing along the aim angle.
    ctx.rotate(this.angle);
    ctx.beginPath();
    ctx.moveTo(this.radius + 6, 0);
    ctx.lineTo(-this.radius * 0.7, this.radius * 0.85);
    ctx.lineTo(-this.radius * 0.3, 0);
    ctx.lineTo(-this.radius * 0.7, -this.radius * 0.85);
    ctx.closePath();
    ctx.fillStyle = '#eaf6ff';
    ctx.fill();
    ctx.strokeStyle = '#40e0ff';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Cockpit light.
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(this.radius * 0.25, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
