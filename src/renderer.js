/**
 * 渲染模块 (Renderer)
 * 风格：硬核科幻战术蓝图（Sci-Fi Tactical Blueprint）
 * 所有绘制函数集中于此模块，预留未来无缝替换为 Sprite 贴图的扩展点
 */

import { COLORS, TOWER_CONFIG, ENEMY_CONFIG } from './config.js';

export class Renderer {
  constructor(cols, rows, cellSize, assets = null) {
    this.cols = cols;
    this.rows = rows;
    this.cellSize = cellSize;
    this.assets = assets;
    this.width = cols * cellSize;
    this.height = rows * cellSize;
    this.gridCacheCanvas = null;
    this.gridCacheKey = '';
  }

  cellCenter(col, row) {
    return {
      x: (col + 0.5) * this.cellSize,
      y: (row + 0.5) * this.cellSize,
    };
  }

  render(ctx, state) {
    const {
      time,
      bgKey = 'battlefield',
      spawns,
      spawn,
      exit,
      checkpoints = [],
      obstacles = [],
      boosts = [],
      mainPaths,
      mainPath,
      pathLength = 0,
      towers,
      enemies,
      defectors = [],
      projectiles,
      particles,
      hoverCell,
      hoverWorld,
      hoverEval,
      selectedBuildType,
      selectedTower,
      activeSkillMode,
      overdriveActive = false,
      showHeatmap = false,
      speechBubbles = [],
      gold,
      baseHitFlash,
      screenShake = 0,
    } = state;

    ctx.save();
    if (screenShake > 0.1) {
      const sx = (Math.random() - 0.5) * screenShake * 2;
      const sy = (Math.random() - 0.5) * screenShake * 2;
      ctx.translate(sx, sy);
    }

    const activeSpawns = Array.isArray(spawns) && spawns.length > 0 ? spawns : [spawn];
    const activePaths = Array.isArray(mainPaths) && mainPaths.length > 0
      ? mainPaths
      : (mainPath ? [mainPath] : []);

    // 1. 背景与战术网格（按当前地图切换不同主题底图）
    this.drawGrid(ctx, time, bgKey);

    // 1.2 特殊战术地块（增幅格、能源障碍柱、全息检查点）
    this.drawSpecialTiles(ctx, boosts, obstacles, checkpoints, time);

    // 1.5 地面层特效（极寒冰霜力场等）
    particles.renderGroundLayer(ctx);

    // 2. 当前所有入口的最短路径（动态流动光点 + 霓虹虚线）
    const isPreviewActive = Boolean(hoverCell && selectedBuildType && hoverEval);
    const dimmed = isPreviewActive && hoverEval.valid;
    for (const path of activePaths) {
      if (path && path.length > 1) {
        this.drawPathLine(ctx, path, time, {
          color: COLORS.cyan,
          alpha: dimmed ? 0.22 : 0.85,
          dashed: true,
          showPulses: !dimmed,
        });
      }
    }

    // 3. 悬停放塔时的多入口预测路径
    if (isPreviewActive) {
      const previewList = hoverEval.previewPaths && hoverEval.previewPaths.length > 0
        ? hoverEval.previewPaths
        : (hoverEval.previewPath ? [hoverEval.previewPath] : []);
      if (hoverEval.valid) {
        for (const pPath of previewList) {
          if (pPath && pPath.length > 1) {
            this.drawPathLine(ctx, pPath, time, {
              color: '#00FFAA',
              alpha: 0.92,
              dashed: true,
              showPulses: true,
            });
          }
        }
      } else {
        for (const path of activePaths) {
          if (path && path.length > 1) {
            this.drawPathLine(ctx, path, time, {
              color: COLORS.crimson,
              alpha: 0.65,
              dashed: true,
              showPulses: false,
            });
          }
        }
      }
    }

    // 2.5 空中直线航道提示线（当有飞行单位在场时高亮显示所有入口->终点直线航道）
    const hasFlying = enemies.some((e) => e.flying);
    if (hasFlying) {
      for (const sp of activeSpawns) {
        this.drawAirCorridor(ctx, sp, exit, time);
      }
    }

    // 4. 所有入口与出口传送阵
    this.drawPortals(ctx, activeSpawns, exit, time, baseHitFlash);

    // 4.5 全图火力覆盖热力图（按住 Tab 或开启视野按钮时显示）
    if (showHeatmap) {
      this.drawFirepowerHeatmap(ctx, towers);
    }

    // 5. 已选中塔的射程圆环
    if (selectedTower) {
      this.drawTowerRange(ctx, selectedTower, true);
    }

    // 6. 所有防御塔
    for (const tower of towers) {
      this.drawTower(ctx, tower, time, tower === selectedTower, 1, overdriveActive);
    }

    // 7. 激光束（在怪物下方/之上叠加高光）
    this.drawLaserBeams(ctx, towers, time);

    // 8. 地面怪物与友军叛变坦克
    for (const enemy of enemies) {
      if (!enemy.flying) this.drawEnemy(ctx, enemy, time);
    }
    for (const def of defectors) {
      this.drawDefectorTank(ctx, def, time);
    }

    // 9. 子弹与追踪导弹
    this.drawProjectiles(ctx, projectiles);

    // 9.5 空中飞行单位（战机 / 太空飞船BOSS：渲染在防御塔上方，体现飞越迷宫的高度感）
    for (const enemy of enemies) {
      if (enemy.flying) this.drawEnemy(ctx, enemy, time);
    }

    // 10. 粒子、闪电弧、冲击波
    particles.render(ctx);

    // 10.5 自我意识炮塔科幻吐槽气泡
    if (speechBubbles && speechBubbles.length > 0) {
      this.drawSpeechBubbles(ctx, speechBubbles);
    }

    // 11. 悬停建造预览 OR 轨道离子炮瞄准准星
    if (activeSkillMode === 'ionCannon' && hoverWorld) {
      this.drawIonTargeting(ctx, hoverWorld, time);
    } else if (hoverCell && selectedBuildType) {
      this.drawHoverPreview(ctx, hoverCell, selectedBuildType, hoverEval, gold, pathLength, time);
    }

    ctx.restore();
  }

  /** 绘制科幻蓝图网格 + 当前地图主题正交底图（使用离屏 Canvas 缓存大幅提升帧率） */
  drawGrid(ctx, _time, bgKey = 'battlefield') {
    const bgImg = this.assets?.get(bgKey) || this.assets?.get('battlefield');
    const cacheKey = `${bgKey}:${bgImg ? 'img' : 'proc'}:${this.width}x${this.height}`;

    if (typeof document !== 'undefined' && this.gridCacheKey !== cacheKey) {
      const off = document.createElement('canvas');
      off.width = this.width;
      off.height = this.height;
      const octx = off.getContext('2d');
      this.renderStaticGridTo(octx, bgImg);
      this.gridCacheCanvas = off;
      this.gridCacheKey = cacheKey;
    }

    if (this.gridCacheCanvas) {
      ctx.drawImage(this.gridCacheCanvas, 0, 0);
    } else {
      this.renderStaticGridTo(ctx, bgImg);
    }
  }

  renderStaticGridTo(ctx, bgImg) {
    const cs = this.cellSize;
    if (bgImg) {
      ctx.drawImage(bgImg, 0, 0, this.width, this.height);
      ctx.fillStyle = 'rgba(7, 12, 24, 0.34)';
      ctx.fillRect(0, 0, this.width, this.height);
    } else {
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, this.width, this.height);
      const bgGrad = ctx.createRadialGradient(
        this.width * 0.5, this.height * 0.5, cs,
        this.width * 0.5, this.height * 0.5, this.width * 0.72
      );
      bgGrad.addColorStop(0, 'rgba(0, 240, 255, 0.045)');
      bgGrad.addColorStop(1, 'rgba(11, 16, 29, 0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    ctx.strokeStyle = bgImg ? 'rgba(0, 240, 255, 0.13)' : COLORS.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 0; c <= this.cols; c++) {
      const x = c * cs + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    for (let r = 0; r <= this.rows; r++) {
      const y = r * cs + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }
    ctx.stroke();

    ctx.strokeStyle = COLORS.gridMajor;
    ctx.lineWidth = 1;
    const tick = 3;
    ctx.beginPath();
    for (let r = 1; r < this.rows; r++) {
      for (let c = 1; c < this.cols; c++) {
        const x = c * cs;
        const y = r * cs;
        ctx.moveTo(x - tick, y);
        ctx.lineTo(x + tick, y);
        ctx.moveTo(x, y - tick);
        ctx.lineTo(x, y + tick);
      }
    }
    ctx.stroke();

    ctx.fillStyle = 'rgba(124, 142, 166, 0.35)';
    ctx.font = '600 9px "JetBrains Mono", Menlo, monospace';
    ctx.textAlign = 'center';
    for (let c = 0; c < this.cols; c++) {
      const label = String.fromCharCode(65 + c);
      ctx.fillText(label, (c + 0.5) * cs, 11);
    }
    ctx.textAlign = 'left';
    for (let r = 0; r < this.rows; r++) {
      const label = String(r + 1).padStart(2, '0');
      ctx.fillText(label, 4, (r + 0.5) * cs + 3);
    }
  }

  /** 全图火力覆盖热力图（叠加所有炮塔射程，直观呈现集火区与防空死角） */
  drawFirepowerHeatmap(ctx, towers) {
    ctx.save();
    for (const tower of towers) {
      if (tower.type === 'wall') continue;
      const cfg = TOWER_CONFIG[tower.type];
      const stats = cfg.levels[tower.level - 1];
      const effRange = tower.isBoosted ? stats.range * 1.15 : stats.range;
      const r = effRange * this.cellSize;
      const c = this.cellCenter(tower.col, tower.row);

      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.fillStyle = cfg.canHitAir === false
        ? 'rgba(255, 184, 0, 0.08)'
        : 'rgba(0, 240, 255, 0.09)';
      ctx.fill();
      ctx.strokeStyle = cfg.color;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /** 绘制特殊战术地块：过载增幅格、能源障碍柱、全息检查点 */
  drawSpecialTiles(ctx, boosts, obstacles, checkpoints, time) {
    const cs = this.cellSize;

    // 1. 过载增幅格 (+25%射速 / +15%射程)
    for (const b of boosts) {
      const c = this.cellCenter(b.col, b.row);
      ctx.save();
      ctx.translate(c.x, c.y);
      const pulse = 0.72 + 0.28 * Math.sin(time * 3.5 + b.col);
      ctx.fillStyle = `rgba(255, 184, 0, ${0.11 * pulse})`;
      ctx.fillRect(-cs * 0.44, -cs * 0.44, cs * 0.88, cs * 0.88);
      ctx.strokeStyle = `rgba(255, 184, 0, ${0.65 * pulse})`;
      ctx.lineWidth = 1.4;
      this.tracePolygon(ctx, 8, cs * 0.36);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 224, 130, 0.88)';
      ctx.font = '700 8px "JetBrains Mono", Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('BOOST', 0, 3);
      ctx.restore();
    }

    // 2. 不可建造能源柱
    for (const o of obstacles) {
      const c = this.cellCenter(o.col, o.row);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.fillStyle = '#141D2F';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      this.tracePolygon(ctx, 6, cs * 0.4);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 184, 0, 0.55)';
      ctx.lineWidth = 1.6;
      this.tracePolygon(ctx, 6, cs * 0.24);
      ctx.stroke();

      ctx.fillStyle = '#FF9E44';
      ctx.shadowColor = '#FF9E44';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. 全息检查点信标
    checkpoints.forEach((cp, idx) => {
      const c = this.cellCenter(cp.col, cp.row);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.fillStyle = 'rgba(179, 102, 255, 0.14)';
      ctx.beginPath();
      ctx.arc(0, 0, cs * 0.42, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.rotate(time * 1.4 * (idx % 2 === 0 ? 1 : -1));
      ctx.strokeStyle = '#E2C2FF';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#B366FF';
      ctx.shadowBlur = 12;
      this.tracePolygon(ctx, 4, cs * 0.34);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 9px "JetBrains Mono", Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`CP${idx + 1}`, 0, 3);
      ctx.restore();
    });
  }

  /** 绘制轨道离子炮瞄准准星 */
  drawIonTargeting(ctx, worldPt, time) {
    const r = 2.8 * this.cellSize;
    ctx.save();
    ctx.translate(worldPt.x, worldPt.y);

    ctx.fillStyle = 'rgba(255, 51, 102, 0.14)';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FF3366';
    ctx.lineWidth = 2.2;
    ctx.shadowColor = '#FF3366';
    ctx.shadowBlur = 14;
    ctx.save();
    ctx.rotate(time * 2.2);
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 十字瞄准线
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(18, 0);
    ctx.moveTo(0, -18);
    ctx.lineTo(0, 18);
    ctx.stroke();

    ctx.font = '700 11px "PingFang SC", sans-serif';
    ctx.fillStyle = '#FFE082';
    ctx.textAlign = 'center';
    ctx.fillText('点击实施轨道离子炮轰击', 0, -r - 10);
    ctx.restore();
  }

  /** 绘制空中直线航道（起点到终点同一直线） */
  drawAirCorridor(ctx, spawn, exit, time) {
    const sp = this.cellCenter(spawn.col, spawn.row);
    const ex = this.cellCenter(exit.col, exit.row);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 51, 102, 0.42)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.lineDashOffset = -time * 58;
    ctx.shadowColor = '#FF3366';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(sp.x, sp.y);
    ctx.lineTo(ex.x, ex.y);
    ctx.stroke();
    ctx.restore();
  }

  /** 绘制所有入口与出口 */
  drawPortals(ctx, spawns, exit, time, baseHitFlash) {
    const cs = this.cellSize;
    const spawnList = Array.isArray(spawns) ? spawns : [spawns];
    const ex = this.cellCenter(exit.col, exit.row);
    const spawnImg = this.assets?.get('spawn');
    const coreImg = this.assets?.get('core');

    // --- 所有入口 (Spawns) ---
    spawnList.forEach((spawn, idx) => {
      const sp = this.cellCenter(spawn.col, spawn.row);
      ctx.save();
      ctx.translate(sp.x, sp.y);
      if (spawnImg) {
        const size = cs * 1.12;
        ctx.save();
        ctx.rotate(time * 0.45 * (idx % 2 === 0 ? 1 : -1));
        ctx.shadowColor = COLORS.cyan;
        ctx.shadowBlur = 14;
        ctx.drawImage(spawnImg, -size / 2, -size / 2, size, size);
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(255, 184, 0, 0.1)';
        ctx.fillRect(-cs * 0.45, -cs * 0.45, cs * 0.9, cs * 0.9);
        ctx.strokeStyle = COLORS.amber;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, cs * 0.34, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.shadowBlur = 4;
      ctx.shadowColor = '#000000';
      ctx.font = '700 9px "JetBrains Mono", Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFE082';
      ctx.fillText(spawnList.length > 1 ? `SPAWN ${idx + 1}` : 'SPAWN', 0, cs * 0.47);
      ctx.restore();
    });

    // --- 出口/核心基地 (Exit) ---
    ctx.save();
    ctx.translate(ex.x, ex.y);
    const coreColor = baseHitFlash > 0 ? COLORS.crimson : COLORS.cyan;
    if (coreImg) {
      const pulse = 1 + 0.03 * Math.sin(time * 4.5);
      const size = cs * 1.16 * pulse;
      ctx.shadowColor = coreColor;
      ctx.shadowBlur = baseHitFlash > 0 ? 22 : 14;
      ctx.drawImage(coreImg, -size / 2, -size / 2, size, size);
      if (baseHitFlash > 0) {
        ctx.strokeStyle = COLORS.crimson;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, cs * 0.48, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = baseHitFlash > 0 ? 'rgba(255, 51, 102, 0.25)' : 'rgba(0, 240, 255, 0.1)';
      ctx.fillRect(-cs * 0.45, -cs * 0.45, cs * 0.9, cs * 0.9);

      ctx.strokeStyle = coreColor;
      ctx.lineWidth = 2.2;
      ctx.shadowColor = coreColor;
      ctx.shadowBlur = 14;

      ctx.save();
      ctx.rotate(-time * 0.7);
      this.tracePolygon(ctx, 6, cs * 0.34);
      ctx.stroke();
      ctx.restore();

      const coreRadius = cs * (0.14 + 0.03 * Math.sin(time * 5));
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(0, 0, coreRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.shadowBlur = 4;
    ctx.shadowColor = '#000000';
    ctx.font = '700 9px "JetBrains Mono", Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = baseHitFlash > 0 ? '#FF8FA8' : '#A6F9FF';
    ctx.fillText('CORE', 0, cs * 0.47);
    ctx.restore();
  }

  /** 绘制动态发光路径线与流动光点 */
  drawPathLine(ctx, path, time, { color, alpha, dashed, showPulses }) {
    if (path.length < 2) return;
    const pts = path.map((cell) => this.cellCenter(cell.col, cell.row));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;

    if (dashed) {
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -time * 42;
    }

    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();

    // 流动光点
    if (showPulses) {
      ctx.setLineDash([]);
      const totalSegs = pts.length - 1;
      const pulseCount = Math.max(2, Math.floor(totalSegs / 4));
      for (let i = 0; i < pulseCount; i++) {
        const tNorm = (((time * 0.22 + i / pulseCount) % 1) + 1) % 1;
        const segFloat = tNorm * totalSegs;
        const segIdx = Math.max(0, Math.min(totalSegs - 1, Math.floor(segFloat)));
        const localT = segFloat - segIdx;
        const a = pts[segIdx];
        const b = pts[segIdx + 1];
        if (!a || !b) continue;
        const px = a.x + (b.x - a.x) * localT;
        const py = a.y + (b.y - a.y) * localT;

        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  /** 绘制防御塔射程圈 */
  drawTowerRange(ctx, tower, isSelected = false) {
    const cfg = TOWER_CONFIG[tower.type];
    const stats = cfg.levels[tower.level - 1];
    if (!stats.range || stats.range <= 0) return;

    const center = this.cellCenter(tower.col, tower.row);
    const effectiveRange = tower.isBoosted ? stats.range * 1.15 : stats.range;
    const r = effectiveRange * this.cellSize;

    ctx.save();
    ctx.beginPath();
    ctx.arc(center.x, center.y, r, 0, Math.PI * 2);
    ctx.fillStyle = isSelected ? 'rgba(0, 240, 255, 0.07)' : 'rgba(0, 240, 255, 0.04)';
    ctx.fill();
    ctx.strokeStyle = cfg.color;
    ctx.globalAlpha = isSelected ? 0.72 : 0.45;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.restore();
  }

  /** 绘制防御塔（优先使用高清精灵图，未加载时回退至程序化几何） */
  drawTower(ctx, tower, time, isSelected = false, alpha = 1, overdriveActive = false) {
    const cfg = TOWER_CONFIG[tower.type];
    const center = this.cellCenter(tower.col, tower.row);
    const cs = this.cellSize;
    const sprite = (tower.fusionId && this.assets?.get(tower.fusionId)) || this.assets?.get(tower.type);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(center.x, center.y);

    // 选中高亮外框
    if (isSelected) {
      ctx.save();
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 2;
      ctx.shadowColor = COLORS.cyan;
      ctx.shadowBlur = 12;
      ctx.strokeRect(-cs * 0.46, -cs * 0.46, cs * 0.92, cs * 0.92);
      ctx.restore();
    }

    if (sprite) {
      // 底座能量光环（随等级增强视觉识别）
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, cs * 0.2, cs * 0.36, cs * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();

      if (tower.level > 1) {
        ctx.strokeStyle = cfg.color;
        ctx.lineWidth = tower.level === 3 ? 2.2 : 1.5;
        ctx.globalAlpha = alpha * (0.55 + 0.2 * Math.sin(time * 5));
        ctx.shadowColor = cfg.color;
        ctx.shadowBlur = tower.level === 3 ? 14 : 8;
        ctx.beginPath();
        ctx.ellipse(0, cs * 0.16, cs * 0.41, cs * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // 开火后坐力位移 + 弹性蓄能缩放动画
      const recoil = tower.recoil || 0;
      const pulse = tower.attackPulse || 0;
      const rx = -Math.cos(tower.angle || 0) * recoil * 0.85;
      const ry = -Math.sin(tower.angle || 0) * recoil * 0.85;
      const punch = 1 + pulse * 0.09;

      const baseScale = tower.fusionId ? 1.24 : (tower.type === 'wall' ? 1.06 : 1.1 + (tower.level - 1) * 0.05);
      const scale = baseScale * punch;
      const drawSize = cs * scale;

      // 开火瞬间的能量释放光环（电磁电晕 / 冰霜脉冲 / 激光充能 / 炮口能量波）
      if (pulse > 0.02 || (tower.type === 'laser' && tower.laserBeam)) {
        ctx.save();
        const fxAlpha = tower.type === 'laser' ? 0.55 + 0.25 * Math.sin(time * 22) : pulse * 0.85;
        const ringR = tower.type === 'laser'
          ? cs * (0.32 + 0.06 * Math.sin(time * 16))
          : cs * (0.28 + (1 - pulse) * 0.36);
        ctx.globalAlpha = alpha * fxAlpha;
        ctx.strokeStyle = cfg.color;
        ctx.lineWidth = 2;
        ctx.shadowColor = cfg.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(0, -cs * 0.1, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (overdriveActive && tower.type !== 'wall') {
        ctx.save();
        ctx.strokeStyle = '#00F0FF';
        ctx.lineWidth = 2;
        ctx.globalAlpha = alpha * (0.65 + 0.3 * Math.sin(time * 14));
        ctx.shadowColor = '#00F0FF';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(0, -cs * 0.05, cs * 0.44, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (tower.overclockTimer > 0 && tower.type !== 'wall') {
        ctx.save();
        ctx.strokeStyle = '#FFD54F';
        ctx.lineWidth = 2.2;
        ctx.globalAlpha = alpha * (0.7 + 0.25 * Math.sin(time * 16));
        ctx.shadowColor = '#FFD54F';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(0, -cs * 0.05, cs * 0.45, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (tower.fusionId) {
        ctx.save();
        ctx.rotate(time * 1.8);
        ctx.strokeStyle = '#FFD54F';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 5]);
        ctx.shadowColor = '#00F0FF';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(0, -cs * 0.04, cs * 0.48, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (tower.strikeTimer > 0 || tower.gambleLockTimer > 0) {
        ctx.save();
        ctx.globalAlpha = alpha * 0.52;
        ctx.drawImage(sprite, -drawSize / 2 + rx, -drawSize / 2 - cs * 0.09 + ry, drawSize, drawSize);
        ctx.restore();

        const isGamble = tower.gambleLockTimer > 0;
        const badgeText = isGamble ? `停火 ${tower.gambleLockTimer.toFixed(1)}s` : '罢工中';
        const bw = isGamble ? 48 : 38;
        ctx.save();
        ctx.fillStyle = 'rgba(38, 8, 18, 0.94)';
        ctx.strokeStyle = isGamble ? '#FFB800' : COLORS.crimson;
        ctx.lineWidth = 1.2;
        ctx.fillRect(-bw / 2, -cs * 0.52, bw, 15);
        ctx.strokeRect(-bw / 2, -cs * 0.52, bw, 15);
        ctx.fillStyle = isGamble ? '#FFE082' : '#FF8FA8';
        ctx.font = '700 9px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(badgeText, 0, -cs * 0.52 + 11);
        ctx.restore();
      } else {
        ctx.drawImage(sprite, -drawSize / 2 + rx, -drawSize / 2 - cs * 0.09 + ry, drawSize, drawSize);
      }
    } else if (tower.type === 'wall') {
      this.drawWallGeometry(ctx, cs, cfg);
    } else if (tower.type === 'gatling') {
      this.drawGatlingGeometry(ctx, cs, cfg, tower);
    } else if (tower.type === 'tesla') {
      this.drawTeslaGeometry(ctx, cs, cfg, tower, time);
    } else if (tower.type === 'missile') {
      this.drawMissileGeometry(ctx, cs, cfg, tower);
    } else if (tower.type === 'laser') {
      this.drawLaserGeometry(ctx, cs, cfg, tower, time);
    }

    // 等级指示灯（Lv.2 / Lv.3 底部发光点）
    if (tower.level > 1 && tower.type !== 'wall') {
      const pipCount = tower.level;
      const spacing = 8;
      const startX = -((pipCount - 1) * spacing) / 2;
      ctx.fillStyle = cfg.accent;
      ctx.shadowColor = cfg.color;
      ctx.shadowBlur = 8;
      for (let i = 0; i < pipCount; i++) {
        ctx.beginPath();
        ctx.arc(startX + i * spacing, cs * 0.4, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  drawWallGeometry(ctx, cs, cfg) {
    const s = cs * 0.38;
    const cut = 7;
    ctx.fillStyle = '#18243A';
    ctx.strokeStyle = cfg.color;
    ctx.lineWidth = 2;

    // 切角合金块
    ctx.beginPath();
    ctx.moveTo(-s + cut, -s);
    ctx.lineTo(s - cut, -s);
    ctx.lineTo(s, -s + cut);
    ctx.lineTo(s, s - cut);
    ctx.lineTo(s - cut, s);
    ctx.lineTo(-s + cut, s);
    ctx.lineTo(-s, s - cut);
    ctx.lineTo(-s, -s + cut);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 内部交叉加强筋
    ctx.strokeStyle = 'rgba(156, 180, 216, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-s * 0.55, -s * 0.55);
    ctx.lineTo(s * 0.55, s * 0.55);
    ctx.moveTo(s * 0.55, -s * 0.55);
    ctx.lineTo(-s * 0.55, s * 0.55);
    ctx.stroke();

    // 中心铆钉
    ctx.fillStyle = cfg.accent;
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawGatlingGeometry(ctx, cs, cfg, tower) {
    // 八边形底座
    ctx.fillStyle = '#161F33';
    ctx.strokeStyle = cfg.color;
    ctx.lineWidth = 1.8;
    this.tracePolygon(ctx, 8, cs * 0.37);
    ctx.fill();
    ctx.stroke();

    // 可旋转双管机枪炮塔
    ctx.save();
    ctx.rotate(tower.angle || 0);
    const recoil = tower.recoil || 0;

    // 双枪管
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(4 - recoil, -6, cs * 0.3, 3.5);
    ctx.fillRect(4 - recoil, 2.5, cs * 0.3, 3.5);

    // 炮塔主体
    ctx.fillStyle = '#25324D';
    ctx.strokeStyle = cfg.color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-recoil * 0.4, 0, cs * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 琥珀核心
    ctx.fillStyle = cfg.color;
    ctx.shadowColor = cfg.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(-recoil * 0.4, 0, cs * 0.085, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawTeslaGeometry(ctx, cs, cfg, tower, time) {
    // 圆形电容底座
    ctx.fillStyle = '#101D33';
    ctx.strokeStyle = cfg.color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, cs * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 同心线圈
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, cs * 0.24, 0, Math.PI * 2);
    ctx.stroke();

    // 旋转电极
    ctx.save();
    ctx.rotate(time * 1.4 + tower.col);
    ctx.strokeStyle = cfg.accent;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * cs * 0.14, Math.sin(a) * cs * 0.14);
      ctx.lineTo(Math.cos(a) * cs * 0.31, Math.sin(a) * cs * 0.31);
      ctx.stroke();
    }
    ctx.restore();

    // 脉动电球核心
    const pulse = 1 + 0.12 * Math.sin(time * 7);
    ctx.fillStyle = cfg.color;
    ctx.shadowColor = cfg.color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, cs * 0.12 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, cs * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }

  drawMissileGeometry(ctx, cs, cfg, tower) {
    // 重型六边形发射台
    ctx.fillStyle = '#1D1829';
    ctx.strokeStyle = cfg.color;
    ctx.lineWidth = 2;
    this.tracePolygon(ctx, 6, cs * 0.38);
    ctx.fill();
    ctx.stroke();

    // 旋转双联装导弹舱
    ctx.save();
    ctx.rotate(tower.angle || 0);
    const recoil = tower.recoil || 0;

    // 发射箱体
    ctx.fillStyle = '#2B223B';
    ctx.strokeStyle = cfg.accent;
    ctx.lineWidth = 1.5;
    ctx.fillRect(-cs * 0.22 - recoil, -cs * 0.2, cs * 0.44, cs * 0.4);
    ctx.strokeRect(-cs * 0.22 - recoil, -cs * 0.2, cs * 0.44, cs * 0.4);

    // 双枚弹头指示灯
    ctx.fillStyle = cfg.color;
    ctx.shadowColor = cfg.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(cs * 0.1 - recoil, -cs * 0.085, 3.6, 0, Math.PI * 2);
    ctx.arc(cs * 0.1 - recoil, cs * 0.085, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawLaserGeometry(ctx, cs, cfg, tower, time) {
    // 棱镜六边形基座
    ctx.fillStyle = '#1B142E';
    ctx.strokeStyle = cfg.color;
    ctx.lineWidth = 1.8;
    this.tracePolygon(ctx, 6, cs * 0.36);
    ctx.fill();
    ctx.stroke();

    // 旋转聚焦镜
    ctx.save();
    ctx.rotate(tower.angle || 0);
    ctx.strokeStyle = cfg.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-cs * 0.12, -cs * 0.18);
    ctx.lineTo(cs * 0.24, 0);
    ctx.lineTo(-cs * 0.12, cs * 0.18);
    ctx.closePath();
    ctx.fillStyle = '#2C1E4D';
    ctx.fill();
    ctx.stroke();

    // 晶体核心
    const glow = 1 + 0.15 * Math.sin(time * 6);
    ctx.fillStyle = cfg.color;
    ctx.shadowColor = cfg.color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, cs * 0.1 * glow, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** 绘制持续激光束（含脉冲外晕与命中等离子灼烧星芒） */
  drawLaserBeams(ctx, towers, time) {
    for (const tower of towers) {
      if (tower.type !== 'laser' || !tower.laserBeam) continue;
      const { x1, y1, x2, y2, heat } = tower.laserBeam;
      const width = 2.2 + heat * 4.0 + Math.sin(time * 42) * 0.6;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#B366FF';
      ctx.lineWidth = width + 4.5;
      ctx.globalAlpha = 0.42;
      ctx.shadowColor = '#B366FF';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.4, width * 0.48);
      ctx.globalAlpha = 0.96;
      ctx.shadowBlur = 8;
      ctx.stroke();

      // 命中点等离子灼烧星芒
      const flareR = 5 + heat * 8 + Math.sin(time * 36) * 2;
      ctx.translate(x2, y2);
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = '#E2C2FF';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(0, 0, flareR * 0.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#E2C2FF';
      ctx.lineWidth = 1.6;
      ctx.rotate(time * 8);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -flareR, Math.sin(a) * -flareR);
        ctx.lineTo(Math.cos(a) * flareR, Math.sin(a) * flareR);
        ctx.stroke();
      }
      ctx.restore();

      // 奇想融合 #4：极光折射棱镜的 3 道冰霜副激光
      if (tower.refractBeams && tower.refractBeams.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        for (const rb of tower.refractBeams) {
          ctx.strokeStyle = '#5CE1FF';
          ctx.lineWidth = 4.2;
          ctx.globalAlpha = 0.55;
          ctx.shadowColor = '#5CE1FF';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.moveTo(rb.x1, rb.y1);
          ctx.lineTo(rb.x2, rb.y2);
          ctx.stroke();

          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.5;
          ctx.globalAlpha = 0.95;
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  /** 绘制奇想 #1 友军叛变重装坦克 */
  drawDefectorTank(ctx, def, time) {
    const sprite = this.assets?.get('tank');
    const size = this.cellSize * 1.04;
    ctx.save();
    ctx.translate(def.x, def.y);

    // 翠绿友军光环
    ctx.save();
    ctx.strokeStyle = '#00E676';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#00E676';
    ctx.shadowBlur = 14;
    ctx.rotate(time * 3);
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, this.cellSize * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    if (sprite) {
      ctx.save();
      if (Math.cos(def.angle) < -0.15) ctx.scale(-1, 1);
      ctx.shadowColor = '#00E676';
      ctx.shadowBlur = 12;
      ctx.drawImage(sprite, -size / 2, -size / 2 - 2, size, size);
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(6, 30, 18, 0.9)';
    ctx.strokeStyle = '#00E676';
    ctx.lineWidth = 1;
    ctx.fillRect(-24, -this.cellSize * 0.62, 48, 14);
    ctx.strokeRect(-24, -this.cellSize * 0.62, 48, 14);
    ctx.fillStyle = '#99FFCB';
    ctx.font = '700 9px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('友军倒戈', 0, -this.cellSize * 0.62 + 10);
    ctx.restore();
  }

  /** 绘制怪物（优先使用高清精灵图，未加载时回退至几何轮廓） */
  drawEnemy(ctx, enemy, time) {
    const cfg = ENEMY_CONFIG[enemy.type];
    const r = cfg.radius * this.cellSize;
    const sprite = this.assets?.get(enemy.type);

    ctx.save();
    ctx.translate(enemy.x, enemy.y);

    // 减速电弧光环
    if (enemy.slowTimer > 0) {
      ctx.save();
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 1.8;
      ctx.globalAlpha = 0.78;
      ctx.setLineDash([4, 4]);
      ctx.rotate(time * 3);
      ctx.beginPath();
      ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (sprite) {
      const isFlying = Boolean(enemy.flying);
      // 接地阴影（空中单位阴影向下偏移，营造明显高空飞越感）
      ctx.fillStyle = isFlying ? 'rgba(0, 0, 0, 0.32)' : 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(
        0,
        isFlying ? r * 0.85 + 14 : r * 0.62,
        r * (isFlying ? 0.85 : 0.95),
        r * 0.42,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      const scaleMap = {
        walker: 0.78,
        runner: 0.78,
        tank: 0.96,
        boss: 1.32,
        fighter: 0.96,
        airboss: 1.95,
        stealth: 0.84,
        medic: 0.94,
        sapper: 0.86,
        carrier: 1.28,
      };
      const drawSize = this.cellSize * (scaleMap[enemy.type] || 0.82);
      const bob = (enemy.type === 'runner' || enemy.type === 'boss' || isFlying)
        ? Math.sin(time * (isFlying ? 6 : 8) + enemy.id) * (isFlying ? 2.8 : 1.8)
        : 0;
      const facingLeft = Math.cos(enemy.angle || 0) < -0.15;

      ctx.save();
      if (enemy.cloaked) ctx.globalAlpha = 0.34;
      if (facingLeft) ctx.scale(-1, 1);
      if (enemy.hitFlash > 0) {
        ctx.shadowColor = '#FFFFFF';
        ctx.shadowBlur = 16;
      } else if (enemy.type === 'boss') {
        ctx.shadowColor = '#B366FF';
        ctx.shadowBlur = 14;
      } else if (enemy.type === 'airboss') {
        ctx.shadowColor = '#FF3366';
        ctx.shadowBlur = 18;
      } else if (enemy.type === 'fighter') {
        ctx.shadowColor = '#38BDF8';
        ctx.shadowBlur = 10;
      }
      const yLift = isFlying ? -8 : -2;
      ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2 + yLift + bob, drawSize, drawSize);
      ctx.restore();

      // 精英护盾力场气泡
      if (enemy.shield > 0) {
        ctx.save();
        ctx.strokeStyle = '#00F0FF';
        ctx.fillStyle = 'rgba(0, 240, 255, 0.12)';
        ctx.lineWidth = 1.8;
        ctx.shadowColor = '#00F0FF';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 深度冻结冰晶囚笼覆盖层
      if (enemy.freezeTimer > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(92, 225, 255, 0.32)';
        ctx.strokeStyle = '#E8FDFF';
        ctx.lineWidth = 1.6;
        ctx.shadowColor = '#5CE1FF';
        ctx.shadowBlur = 12;
        this.tracePolygon(ctx, 6, r * 1.25);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else {
      // 主体几何轮廓（回退）
      ctx.save();
      ctx.rotate(enemy.angle || 0);
      ctx.fillStyle = enemy.hitFlash > 0 ? '#FFFFFF' : cfg.color;
      ctx.strokeStyle = cfg.accent;
      ctx.lineWidth = 1.8;
      ctx.shadowColor = cfg.color;
      ctx.shadowBlur = enemy.type === 'boss' ? 16 : 8;

      if (cfg.shape === 'triangle') {
        ctx.beginPath();
        ctx.moveTo(r * 1.1, 0);
        ctx.lineTo(-r * 0.85, -r * 0.82);
        ctx.lineTo(-r * 0.5, 0);
        ctx.lineTo(-r * 0.85, r * 0.82);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (cfg.shape === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(r * 1.2, 0);
        ctx.lineTo(0, -r * 0.72);
        ctx.lineTo(-r * 1.0, 0);
        ctx.lineTo(0, r * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (cfg.shape === 'hexagon') {
        this.tracePolygon(ctx, 6, r);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(11, 16, 29, 0.75)';
        ctx.lineWidth = 2.5;
        this.tracePolygon(ctx, 6, r * 0.58);
        ctx.stroke();
      } else {
        this.tracePolygon(ctx, 8, r);
        ctx.fill();
        ctx.stroke();
        ctx.save();
        ctx.rotate(-time * 2.2);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        this.tracePolygon(ctx, 4, r * 0.62);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // 仅在受伤或带护盾时显示悬浮血条
    if (enemy.hp < enemy.maxHp || enemy.shield > 0) {
      const barW = Math.max(28, r * 2.4);
      const barH = enemy.type === 'boss' || enemy.type === 'airboss' ? 5 : 4;
      const barY = -r - 12;
      const ratio = Math.max(0, enemy.hp / enemy.maxHp);

      ctx.fillStyle = 'rgba(11, 16, 29, 0.88)';
      ctx.fillRect(-barW / 2 - 1, barY - 1, barW + 2, barH + 2);

      ctx.fillStyle = ratio > 0.5 ? '#00E676' : ratio > 0.25 ? '#FFB800' : '#FF3366';
      ctx.fillRect(-barW / 2, barY, barW * ratio, barH);

      if (enemy.shield > 0 && enemy.maxShield > 0) {
        const sRatio = Math.max(0, enemy.shield / enemy.maxShield);
        ctx.fillStyle = '#00F0FF';
        ctx.fillRect(-barW / 2, barY - 4, barW * sRatio, 2.5);
      }
    }

    ctx.restore();
  }

  /** 绘制子弹、追踪导弹与极寒霜爆弹 */
  drawProjectiles(ctx, projectiles) {
    for (const proj of projectiles) {
      ctx.save();
      ctx.translate(proj.x, proj.y);
      ctx.rotate(proj.angle);

      if (proj.kind === 'bullet') {
        // 拖尾高能曳光弹
        const grad = ctx.createLinearGradient(-14, 0, 5, 0);
        grad.addColorStop(0, 'rgba(255, 184, 0, 0)');
        grad.addColorStop(0.65, '#FFB800');
        grad.addColorStop(1, '#FFFFFF');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.8;
        ctx.shadowColor = '#FFB800';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(5, 0);
        ctx.stroke();
      } else if (proj.kind === 'missile') {
        // 追踪导弹 + 尾焰喷口
        ctx.fillStyle = '#FF3366';
        ctx.shadowColor = '#FF3366';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-5, -3.8);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-5, 3.8);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#FFF176';
        ctx.beginPath();
        ctx.moveTo(-4, -2);
        ctx.lineTo(-11 - Math.random() * 4, 0);
        ctx.lineTo(-4, 2);
        ctx.closePath();
        ctx.fill();
      } else if (proj.kind === 'bomblet') {
        ctx.fillStyle = '#FFB800';
        ctx.shadowColor = '#FF3366';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (proj.kind === 'cryo') {
        // 极寒冰晶彗星弹
        const grad = ctx.createLinearGradient(-15, 0, 7, 0);
        grad.addColorStop(0, 'rgba(92, 225, 255, 0)');
        grad.addColorStop(0.6, '#5CE1FF');
        grad.addColorStop(1, '#FFFFFF');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.shadowColor = '#5CE1FF';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(5, 0);
        ctx.stroke();

        ctx.fillStyle = '#E8FDFF';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(0, -4.5);
        ctx.lineTo(-5, 0);
        ctx.lineTo(0, 4.5);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
  }

  /** 绘制鼠标悬停放塔预览（含射程圈、防堵死红色禁止图标与路径增量提示） */
  drawHoverPreview(ctx, cell, buildType, evalResult, gold, currentPathLen, time) {
    const cfg = TOWER_CONFIG[buildType];
    if (!cfg) return;

    const cs = this.cellSize;
    const x = cell.col * cs;
    const y = cell.row * cs;
    const center = this.cellCenter(cell.col, cell.row);
    const affordable = gold >= cfg.cost;
    const canPlace = evalResult && evalResult.valid && affordable;

    ctx.save();

    // 射程预览圆环
    const baseRange = cfg.levels[0].range;
    if (baseRange > 0) {
      ctx.beginPath();
      ctx.arc(center.x, center.y, baseRange * cs, 0, Math.PI * 2);
      ctx.fillStyle = canPlace ? 'rgba(0, 240, 255, 0.07)' : 'rgba(255, 51, 102, 0.06)';
      ctx.fill();
      ctx.strokeStyle = canPlace ? cfg.color : COLORS.crimson;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 格子高亮框
    ctx.fillStyle = canPlace ? 'rgba(0, 240, 255, 0.14)' : 'rgba(255, 51, 102, 0.22)';
    ctx.fillRect(x + 2, y + 2, cs - 4, cs - 4);
    ctx.strokeStyle = canPlace ? COLORS.cyan : COLORS.crimson;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 2, y + 2, cs - 4, cs - 4);

    if (canPlace) {
      // 半透明塔影
      this.drawTower(
        ctx,
        { type: buildType, col: cell.col, row: cell.row, level: 1, angle: 0, recoil: 0 },
        time,
        false,
        0.58
      );

      // 路径长度变化提示（迷宫规划核心正反馈！）
      const delta = (evalResult.previewLength || 0) - currentPathLen;
      if (delta !== 0) {
        const badgeText = delta > 0 ? `+${delta} 格` : `${delta} 格`;
        const badgeColor = delta > 0 ? '#00FFAA' : '#FFB800';
        ctx.font = '700 11px "JetBrains Mono", Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(11, 16, 29, 0.88)';
        ctx.fillRect(center.x - 24, y - 20, 48, 17);
        ctx.strokeStyle = badgeColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(center.x - 24, y - 20, 48, 17);
        ctx.fillStyle = badgeColor;
        ctx.fillText(badgeText, center.x, y - 8);
      }
    } else {
      // 红色禁止图标 (⊘)
      ctx.strokeStyle = COLORS.crimson;
      ctx.lineWidth = 3;
      ctx.shadowColor = COLORS.crimson;
      ctx.shadowBlur = 10;
      const r = cs * 0.24;
      ctx.beginPath();
      ctx.arc(center.x, center.y, r, 0, Math.PI * 2);
      ctx.moveTo(center.x - r * 0.7, center.y - r * 0.7);
      ctx.lineTo(center.x + r * 0.7, center.y + r * 0.7);
      ctx.stroke();

      // 原因提示条
      const reason = !affordable ? '金币不足' : (evalResult?.reason || '无法放置');
      ctx.shadowBlur = 0;
      ctx.font = '600 11px "PingFang SC", "Microsoft YaHei", sans-serif';
      const textW = ctx.measureText(reason).width + 14;
      const pillX = Math.max(4, Math.min(this.width - textW - 4, center.x - textW / 2));
      const pillY = y > 26 ? y - 24 : y + cs + 6;
      ctx.fillStyle = 'rgba(30, 10, 20, 0.92)';
      ctx.fillRect(pillX, pillY, textW, 20);
      ctx.strokeStyle = COLORS.crimson;
      ctx.lineWidth = 1;
      ctx.strokeRect(pillX, pillY, textW, 20);
      ctx.fillStyle = '#FF8FA8';
      ctx.textAlign = 'center';
      ctx.fillText(reason, pillX + textW / 2, pillY + 14);
    }

    ctx.restore();
  }

  /** 绘制自我意识炮塔的科幻蓝图吐槽气泡（与整体深蓝霓虹视觉 100% 统一） */
  drawSpeechBubbles(ctx, bubbles) {
    for (const b of bubbles) {
      const alpha = Math.min(1, b.life / 0.45);
      const center = this.cellCenter(b.col, b.row);
      const lift = (1 - b.life / b.maxLife) * 8;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '600 11px "PingFang SC", "Microsoft YaHei", sans-serif';
      const padX = 10;
      const boxW = Math.min(220, ctx.measureText(b.text).width + padX * 2);
      const boxH = 24;
      const bx = Math.max(8, Math.min(this.width - boxW - 8, center.x - boxW / 2));
      const by = Math.max(8, center.y - this.cellSize * 0.62 - boxH - lift);

      // 气泡底板
      ctx.fillStyle = 'rgba(9, 16, 32, 0.92)';
      ctx.strokeStyle = b.color || COLORS.cyan;
      ctx.lineWidth = 1.2;
      ctx.shadowColor = b.color || COLORS.cyan;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 5);
      ctx.fill();
      ctx.stroke();

      // 指向尖角
      const tipX = Math.max(bx + 10, Math.min(bx + boxW - 10, center.x));
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(9, 16, 32, 0.92)';
      ctx.beginPath();
      ctx.moveTo(tipX - 5, by + boxH - 1);
      ctx.lineTo(tipX, by + boxH + 5);
      ctx.lineTo(tipX + 5, by + boxH - 1);
      ctx.closePath();
      ctx.fill();

      // 文本
      ctx.fillStyle = '#E6F1FF';
      ctx.textAlign = 'center';
      ctx.fillText(b.text, bx + boxW / 2, by + 16);
      ctx.restore();
    }
  }

  tracePolygon(ctx, sides, radius) {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = (i * Math.PI * 2) / sides - Math.PI / 2;
      const px = Math.cos(a) * radius;
      const py = Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
}
