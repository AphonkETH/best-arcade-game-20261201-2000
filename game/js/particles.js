// Particles, floating score text and the parallax starfield: everything that
// makes a kill feel good and the void feel alive, with no gameplay state.
export class ParticleField {
  constructor() {
    this.particles = [];
    this.texts = [];
    this.stars = [];
  }

  seedStars(rng, width, height, count = 130) {
    this.stars = [];
    for (let i = 0; i < count; i += 1) {
      this.stars.push({
        x: rng() * width,
        y: rng() * height,
        size: 0.5 + rng() * 1.8,
        depth: 0.25 + rng() * 0.75,
        twinkle: rng() * Math.PI * 2,
      });
    }
  }

  burst(x, y, color, count = 18, speed = 220) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.3 + Math.random() * 0.9);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: 0.45 + Math.random() * 0.45,
        age: 0,
        size: 1.5 + Math.random() * 3,
        color,
      });
    }
  }

  trail(x, y, color) {
    this.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 30,
      vy: (Math.random() - 0.5) * 30,
      life: 0.35,
      age: 0,
      size: 2 + Math.random() * 2,
      color,
    });
  }

  popup(x, y, text, color = '#eaf6ff', size = 16) {
    this.texts.push({ x, y, text, color, size, life: 0.9, age: 0 });
  }

  update(dt) {
    for (const p of this.particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 2.4 * dt;
      p.vy *= 1 - 2.4 * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const t of this.texts) {
      t.age += dt;
      t.y -= 34 * dt;
    }
    this.texts = this.texts.filter((t) => t.age < t.life);
  }

  drawBackground(ctx, width, height, time, nebulae) {
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#070a1c');
    gradient.addColorStop(0.55, '#05060f');
    gradient.addColorStop(1, '#0b0618');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    for (const nebula of nebulae) {
      const glow = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
      glow.addColorStop(0, nebula.color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(nebula.x - nebula.radius, nebula.y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    }

    for (const star of this.stars) {
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.9 + star.twinkle));
      ctx.globalAlpha = alpha * star.depth;
      ctx.fillStyle = '#cfe8ff';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  draw(ctx) {
    for (const p of this.particles) {
      const fade = 1 - p.age / p.life;
      ctx.globalAlpha = fade;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * fade + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      const fade = 1 - t.age / t.life;
      ctx.globalAlpha = Math.min(1, fade * 1.6);
      ctx.font = `bold ${t.size}px "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }
}
