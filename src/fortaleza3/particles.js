/**
 * Sistema de partículas pixel-art ligero (pool sin GC agresivo)
 * para prototipar al portador de la lámpara, sombras, estelas, quemadura de luz y portal.
 */

export class ParticleSystem {
  constructor(maxParticles = 420) {
    this.max = maxParticles;
    this.particles = [];
  }

  clear() {
    this.particles.length = 0;
  }

  emit({
    x,
    y,
    vx = 0,
    vy = 0,
    life = 0.5,
    size = 3,
    color = "#ffd166",
    drag = 0.94,
    layer = "world", // "world" (afectado por oscuridad) | "glow" (brilla por encima)
  }) {
    if (this.particles.length >= this.max) {
      this.particles.shift();
    }
    this.particles.push({
      x,
      y,
      vx,
      vy,
      life,
      maxLife: life,
      size,
      color,
      drag,
      layer,
    });
  }

  /** Estallido radial de partículas (disipación de sombra, caída del guerrero, impacto). */
  burst(x, y, count, options = {}) {
    const {
      minSpeed = 30,
      maxSpeed = 140,
      colors = ["#ffd166", "#ff9e3d", "#ffffff"],
      lifeMin = 0.25,
      lifeMax = 0.7,
      sizeMin = 2,
      sizeMax = 5,
      layer = "world",
    } = options;

    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = minSpeed + Math.random() * (maxSpeed - minSpeed);
      this.emit({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: lifeMin + Math.random() * (lifeMax - lifeMin),
        size: Math.round(sizeMin + Math.random() * (sizeMax - sizeMin)),
        color: colors[Math.floor(Math.random() * colors.length)],
        drag: 0.92,
        layer,
      });
    }
  }

  update(dt) {
    const dampStep = dt * 60;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      const d = Math.pow(p.drag, dampStep);
      p.vx *= d;
      p.vy *= d;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  draw(ctx, layer = "world") {
    ctx.save();
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.layer !== layer) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      const s = p.size;
      ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
    }
    ctx.restore();
  }
}
