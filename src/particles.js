/**
 * 粒子与光影特效系统 (ParticleSystem)
 * 支持：命中火星、弹壳抛射、炮口闪光、分叉中点位移闪电弧、导弹尾焰、双环冲击波、极寒霜爆、极寒地面力场、死亡几何碎片、浮动文字
 */

export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.shockwaves = [];
    this.frostAuras = [];
    this.ionBeams = [];
    this.lightningArcs = [];
    this.floatingTexts = [];
    this.muzzleFlashes = [];
  }

  clear() {
    this.particles.length = 0;
    this.shockwaves.length = 0;
    this.frostAuras.length = 0;
    this.ionBeams.length = 0;
    this.lightningArcs.length = 0;
    this.floatingTexts.length = 0;
    this.muzzleFlashes.length = 0;
  }

  /** 命中火星粒子（支持定向溅射） */
  spawnHitSparks(x, y, color = '#FFB800', count = 6, baseAngle = null) {
    for (let i = 0; i < count; i++) {
      const angle = baseAngle !== null
        ? baseAngle + (Math.random() - 0.5) * 1.4
        : Math.random() * Math.PI * 2;
      const speed = 55 + Math.random() * 130;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 1.5 + Math.random() * 2.2,
        life: 0.16 + Math.random() * 0.15,
        maxLife: 0.31,
        color,
        shape: 'spark',
        drag: 0.91,
      });
    }
  }

  /** 机枪弹壳抛射 */
  spawnShellCasing(x, y, fireAngle) {
    const ejectAngle = fireAngle + Math.PI * 0.55 + (Math.random() - 0.5) * 0.45;
    const speed = 38 + Math.random() * 35;
    this.particles.push({
      x,
      y,
      vx: Math.cos(ejectAngle) * speed,
      vy: Math.sin(ejectAngle) * speed,
      size: 2.2,
      angle: Math.random() * Math.PI * 2,
      vAngle: (Math.random() - 0.5) * 18,
      life: 0.28 + Math.random() * 0.12,
      maxLife: 0.4,
      color: '#FFD54F',
      shape: 'casing',
      drag: 0.9,
    });
  }

  /** 炮口闪光（带射线闪芒） */
  spawnMuzzleFlash(x, y, angle, color = '#FFE082', radius = 11) {
    this.muzzleFlashes.push({
      x,
      y,
      angle,
      color,
      radius,
      life: 0.08,
      maxLife: 0.08,
    });
  }

  /** 导弹尾焰烟雾 + 火星余烬 */
  spawnSmokeTrail(x, y, color = '#FF6B8A') {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 3,
      y: y + (Math.random() - 0.5) * 3,
      vx: (Math.random() - 0.5) * 18,
      vy: (Math.random() - 0.5) * 18,
      size: 2.4 + Math.random() * 2.4,
      life: 0.28 + Math.random() * 0.16,
      maxLife: 0.44,
      color,
      shape: 'smoke',
      drag: 0.94,
    });
    if (Math.random() < 0.6) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 28,
        vy: (Math.random() - 0.5) * 28,
        size: 1.5,
        life: 0.16,
        maxLife: 0.16,
        color: '#FFE082',
        shape: 'spark',
        drag: 0.92,
      });
    }
  }

  /** 极寒霜雾尾迹 */
  spawnFrostTrail(x, y) {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 4,
      y: y + (Math.random() - 0.5) * 4,
      vx: (Math.random() - 0.5) * 22,
      vy: (Math.random() - 0.5) * 22,
      size: 2.4 + Math.random() * 2.4,
      angle: Math.random() * Math.PI,
      vAngle: (Math.random() - 0.5) * 6,
      life: 0.28 + Math.random() * 0.14,
      maxLife: 0.42,
      color: '#B8F6FF',
      shape: Math.random() < 0.5 ? 'snowflake' : 'smoke',
      drag: 0.93,
    });
  }

  /** 爆炸扩散双环冲击波 + 爆裂火星 */
  spawnShockwave(x, y, maxRadius, color = '#FF3366') {
    this.shockwaves.push({
      x,
      y,
      radius: 6,
      maxRadius,
      color,
      life: 0.38,
      maxLife: 0.38,
      doubleRing: true,
    });
    this.spawnHitSparks(x, y, '#FFE082', 12);
    this.spawnHitSparks(x, y, color, 10);
  }

  /** 极寒霜爆：冰晶冲击波 + 冰霜地面力场 + 冰晶雪花粒子 */
  spawnFrostNova(x, y, maxRadius) {
    this.shockwaves.push({
      x,
      y,
      radius: 8,
      maxRadius,
      color: '#5CE1FF',
      life: 0.42,
      maxLife: 0.42,
      doubleRing: true,
      isFrost: true,
    });

    this.frostAuras.push({
      x,
      y,
      radius: maxRadius * 0.92,
      life: 1.65,
      maxLife: 1.65,
      rotation: Math.random() * Math.PI * 2,
    });

    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const speed = 45 + Math.random() * 110;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 3.5,
        angle: Math.random() * Math.PI,
        vAngle: (Math.random() - 0.5) * 8,
        life: 0.38 + Math.random() * 0.24,
        maxLife: 0.62,
        color: i % 2 === 0 ? '#E8FDFF' : '#5CE1FF',
        shape: i % 3 === 0 ? 'snowflake' : 'diamond',
        drag: 0.92,
      });
    }
  }

  /** 怪物死亡：几何碎片爆裂 */
  spawnDeathDebris(x, y, color, count = 10, scale = 1) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (45 + Math.random() * 145) * scale;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: (2.8 + Math.random() * 4.2) * scale,
        angle: Math.random() * Math.PI * 2,
        vAngle: (Math.random() - 0.5) * 12,
        life: 0.42 + Math.random() * 0.3,
        maxLife: 0.72,
        color,
        shape: i % 2 === 0 ? 'triangle' : 'diamond',
        drag: 0.93,
      });
    }
  }

  /** 电磁闪电弧（主电弧 + 次级分叉细电弧） */
  spawnLightningArc(x1, y1, x2, y2, color = '#00F0FF', duration = 0.19) {
    const points = this.buildLightningPoints(x1, y1, x2, y2, 4, 17);
    this.lightningArcs.push({
      points,
      color,
      width: 3.4,
      life: duration,
      maxLife: duration,
    });

    // 从主干中段随机分叉 1~2 条细电弧
    if (points.length >= 6) {
      const midIdx = Math.floor(points.length * (0.35 + Math.random() * 0.3));
      const p0 = points[midIdx];
      const baseAngle = Math.atan2(y2 - y1, x2 - x1);
      const branchAngle = baseAngle + (Math.random() < 0.5 ? 1 : -1) * (0.55 + Math.random() * 0.5);
      const branchLen = 18 + Math.random() * 20;
      const bx = p0.x + Math.cos(branchAngle) * branchLen;
      const by = p0.y + Math.sin(branchAngle) * branchLen;
      this.lightningArcs.push({
        points: this.buildLightningPoints(p0.x, p0.y, bx, by, 3, 7),
        color: '#A6F9FF',
        width: 1.8,
        life: duration * 0.85,
        maxLife: duration * 0.85,
      });
    }
  }

  buildLightningPoints(x1, y1, x2, y2, iterations, displacement) {
    let pts = [{ x: x1, y: y1 }, { x: x2, y: y2 }];
    let disp = displacement;

    for (let iter = 0; iter < iterations; iter++) {
      const next = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const offset = (Math.random() - 0.5) * 2 * disp;
        next.push({
          x: mx + (-dy / len) * offset,
          y: my + (dx / len) * offset,
        });
        next.push(b);
      }
      pts = next;
      disp *= 0.56;
    }
    return pts;
  }

  /** 轨道离子炮垂直天降光柱 */
  spawnIonBeam(x, y, maxRadius) {
    this.ionBeams.push({
      x,
      y,
      radius: maxRadius,
      life: 0.65,
      maxLife: 0.65,
    });
    this.spawnShockwave(x, y, maxRadius, '#FF3366');
    this.spawnShockwave(x, y, maxRadius * 0.65, '#00F0FF');
    this.spawnHitSparks(x, y, '#FFFFFF', 22);
    this.spawnHitSparks(x, y, '#FF3366', 18);
  }

  /** 浮动金币/提示文字 */
  spawnFloatingText(x, y, text, color = '#FFB800') {
    this.floatingTexts.push({
      x,
      y,
      vy: -32,
      text,
      color,
      life: 0.75,
      maxLife: 0.75,
    });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const damp = Math.pow(p.drag || 0.94, dt * 60);
      p.vx *= damp;
      p.vy *= damp;
      if (p.vAngle) p.angle += p.vAngle * dt;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const progress = 1 - s.life / s.maxLife;
      s.radius = s.maxRadius * (0.16 + 0.84 * (1 - Math.pow(1 - progress, 2.6)));
    }

    for (let i = this.frostAuras.length - 1; i >= 0; i--) {
      const fa = this.frostAuras[i];
      fa.life -= dt;
      fa.rotation += dt * 0.45;
      if (fa.life <= 0) this.frostAuras.splice(i, 1);
    }

    for (let i = this.ionBeams.length - 1; i >= 0; i--) {
      const ib = this.ionBeams[i];
      ib.life -= dt;
      if (ib.life <= 0) this.ionBeams.splice(i, 1);
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      const arc = this.lightningArcs[i];
      arc.life -= dt;
      if (arc.life <= 0) this.lightningArcs.splice(i, 1);
    }

    for (let i = this.muzzleFlashes.length - 1; i >= 0; i--) {
      const mf = this.muzzleFlashes[i];
      mf.life -= dt;
      if (mf.life <= 0) this.muzzleFlashes.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
    }
  }

  /** 地面层特效（在塔和怪物下方绘制极寒冰霜力场） */
  renderGroundLayer(ctx) {
    for (const fa of this.frostAuras) {
      const alpha = Math.min(1, fa.life / 0.45) * 0.48;
      ctx.save();
      ctx.translate(fa.x, fa.y);

      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, fa.radius);
      grad.addColorStop(0, `rgba(180, 248, 255, ${alpha * 0.85})`);
      grad.addColorStop(0.6, `rgba(92, 225, 255, ${alpha * 0.45})`);
      grad.addColorStop(1, 'rgba(92, 225, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, fa.radius, 0, Math.PI * 2);
      ctx.fill();

      // 旋转六角冰霜符文环
      ctx.rotate(fa.rotation);
      ctx.strokeStyle = `rgba(180, 248, 255, ${alpha * 1.1})`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, fa.radius * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  render(ctx) {
    // 1. 冲击波圆环（双环 + 冰晶星芒）
    for (const s of this.shockwaves) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.88;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2.6 * alpha + 1;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();

      if (s.doubleRing) {
        ctx.globalAlpha = alpha * 0.55;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius * 0.68, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (s.isFrost) {
        ctx.globalAlpha = alpha * 0.7;
        ctx.strokeStyle = '#E8FDFF';
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(s.x + Math.cos(a) * s.radius * 0.35, s.y + Math.sin(a) * s.radius * 0.35);
          ctx.lineTo(s.x + Math.cos(a) * s.radius * 0.95, s.y + Math.sin(a) * s.radius * 0.95);
          ctx.stroke();
        }
      }

      ctx.globalAlpha = alpha * 0.14;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. 粒子
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = p.shape === 'smoke' ? alpha * 0.45 : alpha;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;

      if (p.shape === 'spark') {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 7;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'casing') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle || 0);
        ctx.fillRect(-2.2, -1, 4.4, 2);
      } else if (p.shape === 'smoke') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.45 - alpha * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'snowflake') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle || 0);
        ctx.lineWidth = 1.2;
        ctx.shadowColor = '#5CE1FF';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = (k * Math.PI) / 3;
          ctx.moveTo(Math.cos(a) * -p.size, Math.sin(a) * -p.size);
          ctx.lineTo(Math.cos(a) * p.size, Math.sin(a) * p.size);
        }
        ctx.stroke();
      } else if (p.shape === 'triangle') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle || 0);
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.85, p.size * 0.75);
        ctx.lineTo(-p.size * 0.85, p.size * 0.75);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle || 0);
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.7, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.7, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. 炮口闪光（核心 + 交叉闪芒）
    for (const mf of this.muzzleFlashes) {
      const alpha = mf.life / mf.maxLife;
      ctx.save();
      ctx.translate(mf.x, mf.y);
      ctx.rotate(mf.angle);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = mf.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.ellipse(mf.radius * 0.45, 0, mf.radius * 0.95, mf.radius * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = mf.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -mf.radius * 0.55);
      ctx.lineTo(0, mf.radius * 0.55);
      ctx.stroke();
      ctx.restore();
    }

    // 4. 闪电弧
    for (const arc of this.lightningArcs) {
      const alpha = Math.max(0, arc.life / arc.maxLife);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = arc.width || 3.4;
      ctx.shadowColor = arc.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      arc.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1, (arc.width || 3.4) * 0.38);
      ctx.shadowBlur = 0;
      ctx.stroke();
      ctx.restore();
    }

    // 4.5 轨道离子炮天降光柱
    for (const ib of this.ionBeams) {
      const alpha = Math.max(0, ib.life / ib.maxLife);
      const beamW = Math.max(6, ib.radius * 0.65 * alpha);
      ctx.save();
      ctx.globalAlpha = alpha * 0.72;
      const grad = ctx.createLinearGradient(ib.x - beamW, 0, ib.x + beamW, 0);
      grad.addColorStop(0, 'rgba(255, 51, 102, 0)');
      grad.addColorStop(0.28, 'rgba(255, 51, 102, 0.85)');
      grad.addColorStop(0.5, '#FFFFFF');
      grad.addColorStop(0.72, 'rgba(255, 51, 102, 0.85)');
      grad.addColorStop(1, 'rgba(255, 51, 102, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(ib.x - beamW, 0, beamW * 2, ib.y);

      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = '#FF3366';
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.ellipse(ib.x, ib.y, beamW * 0.9, beamW * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. 浮动文字
    for (const ft of this.floatingTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 11px "JetBrains Mono", "SF Mono", Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = ft.color;
      ctx.shadowColor = '#000000';
      ctx.shadowBlur = 4;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }
}
