/**
 * 游戏主引擎 (GameEngine)
 * 支持：多地图模板（增幅格/能源柱/全息检查点）、空地立体攻防、索敌模式、
 * 指挥官主动技能、Lv.3满级被动、单塔战绩/MVP、波次利息、自动连波、1x/2x/3x倍速与迷宫蓝图存档
 */

import {
  GRID_CONFIG,
  MAP_PRESETS,
  INITIAL_STATE,
  TOWER_CONFIG,
  ENEMY_CONFIG,
  COMMANDERS,
  COMMANDER_SKILLS,
  ROGUELIKE_CHIPS,
  FUSION_RECIPES,
  TURRET_BANTER,
  ACHIEVEMENTS,
  DIFFICULTY_CONFIG,
  CAMPAIGN_VICTORY_WAVE,
  generateWave,
} from './config.js';
import { Pathfinder } from './pathfinder.js';
import { ParticleSystem } from './particles.js';
import { Renderer } from './renderer.js';
import { SoundManager } from './sound.js';
import { AssetManager } from './assets.js';

const RECORD_STORAGE_KEY = 'star_orbit_defense_records_v1';
const BLUEPRINT_STORAGE_KEY = 'star_orbit_defense_blueprints_v1';
const SAVE_STORAGE_KEY = 'star_orbit_defense_saves_v1';
const STARS_STORAGE_KEY = 'star_orbit_defense_stars_v1';
const ACHIEVEMENTS_STORAGE_KEY = 'star_orbit_defense_achievements_v1';

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function cellKey(col, row) {
  return `${col},${row}`;
}

export class GameEngine {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks;

    this.cols = GRID_CONFIG.cols;
    this.rows = GRID_CONFIG.rows;
    this.cellSize = GRID_CONFIG.cellSize;
    this.commanderId = this.loadSavedCommanderId();
    this.difficultyId = this.loadSavedDifficultyId();
    this.mapStars = this.loadMapStars();
    this.unlockedAchievements = this.loadAchievements();
    this.showHeatmap = false;
    this.mapId = this.getLastPlayedMapId();

    const preset = MAP_PRESETS[this.mapId];
    this.spawns = preset.spawns.map((s) => ({ ...s }));
    this.spawn = this.spawns[0];
    this.exit = { ...preset.exit };
    this.bgKey = preset.bgKey || 'battlefield';
    this.checkpoints = preset.checkpoints.map((c) => ({ ...c }));
    this.obstacles = [];
    this.boosts = [];
    this.obstacleSet = new Set();
    this.boostSet = new Set();

    this.pathfinder = new Pathfinder(this.cols, this.rows, this.spawns, this.exit, this.checkpoints);
    this.particles = new ParticleSystem();
    this.assets = new AssetManager();
    this.renderer = new Renderer(this.cols, this.rows, this.cellSize, this.assets);
    this.sound = new SoundManager();

    this.records = this.loadRecords();

    // 运行时状态
    this.rafId = null;
    this.lastFrameTime = 0;
    this.simTime = 0;
    this.visualTime = 0;

    this.hoverCell = null;
    this.hoverWorld = null;
    this.hoverEval = null;
    this.selectedBuildType = 'wall';
    this.selectedTower = null;
    this.activeSkillMode = null; // 'ionCannon' | null
    this.autoWave = false;
    this.autoWaveDelay = 0;

    this.reset(this.mapId, false);
    this.restoreMapProgress(this.mapId, true);
  }

  readAllSaves() {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore
    }
    return { lastMapId: 'standard', maps: {} };
  }

  writeAllSaves(data) {
    try {
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore
    }
  }

  getLastPlayedMapId() {
    const all = this.readAllSaves();
    if (all.lastMapId && MAP_PRESETS[all.lastMapId]) return all.lastMapId;
    return 'standard';
  }

  loadSavedCommanderId() {
    try {
      const raw = localStorage.getItem('star_orbit_defense_commander_v1');
      if (raw && COMMANDERS.some((c) => c.id === raw)) return raw;
    } catch { /* ignore */ }
    return 'aria';
  }

  loadSavedDifficultyId() {
    try {
      const raw = localStorage.getItem('star_orbit_defense_difficulty_v1');
      if (raw && DIFFICULTY_CONFIG[raw]) return raw;
    } catch { /* ignore */ }
    return 'normal';
  }

  getDifficulty() {
    return DIFFICULTY_CONFIG[this.difficultyId] || DIFFICULTY_CONFIG.normal;
  }

  setDifficulty(diffId) {
    if (!DIFFICULTY_CONFIG[diffId]) return;
    this.difficultyId = diffId;
    try {
      localStorage.setItem('star_orbit_defense_difficulty_v1', diffId);
    } catch { /* ignore */ }
    this.emitState();
  }

  loadMapStars() {
    try {
      const raw = localStorage.getItem(STARS_STORAGE_KEY);
      if (raw) return JSON.parse(raw) || {};
    } catch { /* ignore */ }
    return {};
  }

  recordMapStars(mapId, stars) {
    const prev = this.mapStars[mapId] || 0;
    if (stars > prev) {
      this.mapStars[mapId] = stars;
      try {
        localStorage.setItem(STARS_STORAGE_KEY, JSON.stringify(this.mapStars));
      } catch { /* ignore */ }
    }
    const clearedMaps = Object.values(this.mapStars).filter((s) => s > 0).length;
    if (clearedMaps >= 3) this.unlockAchievement('all_maps');
  }

  loadAchievements() {
    try {
      const raw = localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return new Set(arr);
      }
    } catch { /* ignore */ }
    return new Set();
  }

  unlockAchievement(id) {
    if (this.unlockedAchievements.has(id)) return false;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return false;
    this.unlockedAchievements.add(id);
    try {
      localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify([...this.unlockedAchievements]));
    } catch { /* ignore */ }
    this.sound.playVictory();
    this.notifyToast(`🏆 成就解锁：${def.name}（获得称号「${def.title}」）`, 'success');
    this.emitState();
    return true;
  }

  getChipCount(chipId) {
    return (this.activeChips || []).filter((id) => id === chipId).length;
  }

  toggleHeatmap(forceVal = null) {
    this.showHeatmap = forceVal === null ? !this.showHeatmap : Boolean(forceVal);
    this.emitState();
  }

  /** 一键回收所有合金路障（准备阶段快速重构迷宫） */
  clearAllWalls() {
    if (this.phase !== 'prep') {
      this.sound.playError();
      this.notifyToast('仅在准备阶段可一键回收全部路障', 'error');
      return false;
    }
    const walls = this.towers.filter((t) => t.type === 'wall');
    if (walls.length === 0) {
      this.sound.playError();
      this.notifyToast('当前没有可回收的合金路障', 'error');
      return false;
    }
    const refundRate = this.wave === 0 ? 1.0 : INITIAL_STATE.sellRefundRate;
    let totalRefund = 0;
    for (const w of walls) {
      totalRefund += Math.floor(w.totalInvested * refundRate);
      this.blockedGrid[w.row][w.col] = false;
      if (this.selectedTower === w) this.selectedTower = null;
    }
    this.towers = this.towers.filter((t) => t.type !== 'wall');
    this.undoStack = this.undoStack.filter((u) => this.towers.some((t) => t.id === u.towerId));
    this.gold += totalRefund;

    const pathInfo = this.pathfinder.recompute(this.blockedGrid);
    this.pathLength = pathInfo.pathLength;
    this.sound.playSell();
    this.notifyToast(`已回收 ${walls.length} 块合金路障，返还 +${totalRefund}G`, 'info');
    this.saveMapProgress();
    this.emitState();
    return true;
  }

  /** BOSS 战后三选一战区芯片 */
  rollChipChoices() {
    const pool = [...ROGUELIKE_CHIPS].sort(() => Math.random() - 0.5);
    this.pendingChipChoices = pool.slice(0, 3);
    this.emitState();
  }

  selectChip(chipId) {
    if (!this.pendingChipChoices) return false;
    const chip = ROGUELIKE_CHIPS.find((c) => c.id === chipId);
    if (!chip) return false;

    this.activeChips.push(chip.id);
    this.pendingChipChoices = null;

    if (chip.id === 'core_nanobot') {
      this.lives = Math.min(this.maxLives + 10, this.lives + 3);
    } else if (chip.id === 'bounty_surge') {
      this.gold += 120;
    }

    if (this.activeChips.length >= 3) {
      this.unlockAchievement('chip_collector');
    }

    this.sound.playUpgrade();
    this.notifyToast(`已装载战区芯片：${chip.name}！`, 'success');
    this.saveMapProgress();
    this.emitState();
    return true;
  }

  getCommander() {
    return COMMANDERS.find((c) => c.id === this.commanderId) || COMMANDERS[0];
  }

  setCommander(commanderId) {
    if (!COMMANDERS.some((c) => c.id === commanderId)) return;
    this.commanderId = commanderId;
    try {
      localStorage.setItem('star_orbit_defense_commander_v1', commanderId);
    } catch { /* ignore */ }
    // 若当前地图尚未开打且未建塔，立即应用新指挥官的初始资金与核心耐久
    if (this.wave === 0 && this.towers.length === 0) {
      const b = this.getCommander().bonuses || {};
      this.gold = INITIAL_STATE.gold + (b.bonusGold || 0);
      this.lives = INITIAL_STATE.lives + (b.bonusLives || 0);
      this.maxLives = this.lives;
    }
    this.emitState();
  }

  getTowerCost(type) {
    const cfg = TOWER_CONFIG[type];
    if (!cfg) return 0;
    const b = this.getCommander().bonuses || {};
    if (type === 'wall' && typeof b.wallCost === 'number') return b.wallCost;
    return cfg.cost;
  }

  saveMapProgress() {
    if (this.phase === 'gameover') return;
    const all = this.readAllSaves();
    all.lastMapId = this.mapId;
    if (!all.maps || typeof all.maps !== 'object') all.maps = {};

    // 仅在已有建造或已推进波次时写入有效进度，避免空白图污染
    if (this.towers.length === 0 && this.wave === 0 && this.score === 0) {
      delete all.maps[this.mapId];
    } else {
      const safeWave = this.phase === 'combat' ? Math.max(0, this.wave - 1) : this.wave;
      all.maps[this.mapId] = {
        gold: this.gold,
        lives: this.lives,
        wave: safeWave,
        score: this.score,
        kills: this.kills,
        activeChips: [...(this.activeChips || [])],
        towers: this.towers.map((t) => ({
          type: t.type,
          col: t.col,
          row: t.row,
          level: t.level,
          fusionId: t.fusionId || null,
          fusionName: t.fusionName || null,
          totalInvested: t.totalInvested,
          targetMode: t.targetMode || 'first',
          totalDamage: Math.round(t.totalDamage || 0),
          kills: t.kills || 0,
        })),
        updatedAt: Date.now(),
      };
    }
    this.writeAllSaves(all);
  }

  clearMapProgress(mapId = this.mapId) {
    const all = this.readAllSaves();
    if (all.maps && all.maps[mapId]) {
      delete all.maps[mapId];
      this.writeAllSaves(all);
    }
  }

  restoreMapProgress(mapId = this.mapId, silent = false) {
    const all = this.readAllSaves();
    const saved = all.maps?.[mapId];
    if (!saved || !Array.isArray(saved.towers)) return false;

    this.gold = typeof saved.gold === 'number' ? saved.gold : INITIAL_STATE.gold;
    this.lives = typeof saved.lives === 'number' ? Math.max(1, saved.lives) : INITIAL_STATE.lives;
    this.wave = Number(saved.wave) || 0;
    this.score = Number(saved.score) || 0;
    this.kills = Number(saved.kills) || 0;
    this.activeChips = Array.isArray(saved.activeChips) ? [...saved.activeChips] : [];
    this.phase = 'prep';

    for (const st of saved.towers) {
      if (!TOWER_CONFIG[st.type]) continue;
      if (st.col < 0 || st.col >= this.cols || st.row < 0 || st.row >= this.rows) continue;
      if (this.blockedGrid[st.row][st.col]) continue;
      this.blockedGrid[st.row][st.col] = true;
      this.towers.push({
        id: this.nextEntityId++,
        type: st.type,
        col: st.col,
        row: st.row,
        level: Math.max(1, Math.min(TOWER_CONFIG[st.type].maxLevel, st.level || 1)),
        fusionId: st.fusionId || null,
        fusionName: st.fusionName || null,
        totalInvested: st.totalInvested || TOWER_CONFIG[st.type].cost,
        isBoosted: this.isBoostCell(st.col, st.row),
        targetMode: st.targetMode || 'first',
        totalDamage: Number(st.totalDamage) || 0,
        kills: Number(st.kills) || 0,
        morale: 78,
        strikeTimer: 0,
        overclockTimer: 0,
        praiseCooldown: 0,
        hasRivalry: false,
        airFrustrateCd: 0,
        angle: 0,
        cooldown: 0,
        recoil: 0,
        attackPulse: 0,
        laserTargetId: null,
        laserHeat: 0,
        laserBeam: null,
      });
    }

    const pathInfo = this.pathfinder.recompute(this.blockedGrid);
    this.pathLength = pathInfo.pathLength;
    this.nextWavePreview = generateWave(this.wave + 1);
    this.emitState();

    if (!silent) {
      this.notifyToast(
        `已恢复「${MAP_PRESETS[mapId].name}」进度（第 ${this.wave} 波 · ${this.towers.length} 座防御塔）`,
        'success'
      );
    }
    return true;
  }

  loadRecords() {
    try {
      const raw = localStorage.getItem(RECORD_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          bestWave: Number(parsed.bestWave) || 0,
          bestScore: Number(parsed.bestScore) || 0,
        };
      }
    } catch {
      // ignore
    }
    return { bestWave: 0, bestScore: 0 };
  }

  saveRecords() {
    let changed = false;
    if (this.wave > this.records.bestWave) {
      this.records.bestWave = this.wave;
      changed = true;
    }
    if (this.score > this.records.bestScore) {
      this.records.bestScore = this.score;
      changed = true;
    }
    if (changed) {
      try {
        localStorage.setItem(RECORD_STORAGE_KEY, JSON.stringify(this.records));
      } catch {
        // ignore
      }
    }
  }

  setMap(mapId) {
    if (!MAP_PRESETS[mapId]) return;
    if (mapId !== this.mapId) {
      this.saveMapProgress();
    }
    this.mapId = mapId;
    const all = this.readAllSaves();
    all.lastMapId = mapId;
    this.writeAllSaves(all);

    this.reset(mapId, false);
    const restored = this.restoreMapProgress(mapId, false);
    if (!restored) {
      this.notifyToast(`已切换地图：${MAP_PRESETS[mapId].name}`, 'info');
    }
  }

  reset(mapId = this.mapId, clearSave = true) {
    if (clearSave) {
      this.clearMapProgress(mapId);
    }
    const preset = MAP_PRESETS[mapId] || MAP_PRESETS.standard;
    this.mapId = preset.id;
    this.spawns = preset.spawns.map((s) => ({ ...s }));
    this.spawn = this.spawns[0];
    this.exit = { ...preset.exit };
    this.bgKey = preset.bgKey || 'battlefield';
    this.checkpoints = preset.checkpoints.map((c) => ({ ...c }));
    this.obstacles = preset.obstacles.map((o) => ({ ...o }));
    this.boosts = preset.boosts.map((b) => ({ ...b }));
    this.obstacleSet = new Set(this.obstacles.map((o) => cellKey(o.col, o.row)));
    this.boostSet = new Set(this.boosts.map((b) => cellKey(b.col, b.row)));

    this.pathfinder.setLayout(this.spawns, this.exit, this.checkpoints);

    const b = this.getCommander().bonuses || {};
    this.gold = INITIAL_STATE.gold + (b.bonusGold || 0);
    this.lives = INITIAL_STATE.lives + (b.bonusLives || 0);
    this.maxLives = this.lives;
    this.wave = 0;
    this.score = 0;
    this.kills = 0;
    this.airKills = 0;
    this.nanobotKillCounter = 0;
    this.activeChips = [];
    this.pendingChipChoices = null;
    this.activeBattleEvent = null;
    this.activeNegotiation = null;
    this.activeBossGamble = null;
    this.defectors = [];
    this.waveDefectorSpawned = false;
    this.waveNegotiated = false;
    this.waveElapsed = 0;
    this.speechBubbles = [];
    this.dotTimer = 0;

    this.phase = 'prep';
    this.endlessMode = false;
    this.lastVictoryStars = 0;
    this.undoStack = [];
    this.isPaused = false;
    this.speedMultiplier = 1;
    this.baseHitFlash = 0;
    this.screenShake = 0;
    this.sound.setBgmMode('prep');

    this.skillCooldowns = { ionCannon: 0, overdrive: 0 };
    this.overdriveTimer = 0;
    this.activeSkillMode = null;
    this.autoWaveDelay = 0;
    this.uiSyncTimer = 0;

    this.blockedGrid = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    for (const obs of this.obstacles) {
      this.blockedGrid[obs.row][obs.col] = true;
    }

    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.spawnCounter = 0;
    this.nextEntityId = 1;

    this.selectedTower = null;
    this.hoverEval = null;
    this.particles.clear();

    const pathInfo = this.pathfinder.recompute(this.blockedGrid);
    this.pathLength = pathInfo.pathLength;
    this.basePathLength = pathInfo.pathLength;
    this.nextWavePreview = generateWave(1);
    this.emitState();
  }

  start() {
    if (this.rafId !== null) return;
    this.lastFrameTime = performance.now();
    const tick = (now) => {
      const rawDt = Math.max(0, Math.min((now - this.lastFrameTime) / 1000, 0.05));
      this.lastFrameTime = now;
      this.visualTime += rawDt;

      if (!this.isPaused && this.phase !== 'gameover' && this.phase !== 'victory' && !this.activeNegotiation) {
        const dt = rawDt * this.speedMultiplier;
        this.update(dt);
      }
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  cellCenter(col, row) {
    return {
      x: (col + 0.5) * this.cellSize,
      y: (row + 0.5) * this.cellSize,
    };
  }

  worldToCell(x, y) {
    const col = Math.floor(x / this.cellSize);
    const row = Math.floor(y / this.cellSize);
    if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) return null;
    return { col, row };
  }

  isBoostCell(col, row) {
    return this.boostSet.has(cellKey(col, row));
  }

  getActiveEnemyCells() {
    return this.enemies
      .filter((e) => !e.flying)
      .map((e) => ({
        col: Math.max(0, Math.min(this.cols - 1, Math.floor(e.x / this.cellSize))),
        row: Math.max(0, Math.min(this.rows - 1, Math.floor(e.y / this.cellSize))),
        stageIdx: e.stageIdx || 0,
      }));
  }

  getTowerAt(col, row) {
    return this.towers.find((t) => t.col === col && t.row === row) || null;
  }

  getTowerEffectiveRange(tower) {
    const cfg = TOWER_CONFIG[tower.type];
    let range = cfg.levels[tower.level - 1].range || 0;
    if (tower.isBoosted) range *= 1.15;
    const b = this.getCommander().bonuses || {};
    if (b.rangeMult) range *= b.rangeMult;
    return range;
  }

  getTowerEffectiveFireRate(tower) {
    const cfg = TOWER_CONFIG[tower.type];
    let rate = cfg.levels[tower.level - 1].fireRate || 0;
    if (tower.isBoosted) rate *= 1.25;
    const b = this.getCommander().bonuses || {};
    if (b.fireRateMult) rate *= b.fireRateMult;
    if (this.activeBattleEvent?.id === 'ion_wind') rate *= 1.18;
    if (this.overdriveTimer > 0) rate *= COMMANDER_SKILLS.overdrive.fireRateBonus;
    // 自我意识炮塔情绪加成 + 融合塔射速加成
    if (tower.fusionId === 'aa_gatling') rate *= 1.35;
    else if (tower.fusionId === 'hyper_gatling') rate *= 1.4;
    if (tower.overclockTimer > 0) rate *= 1.25;
    else if ((tower.morale ?? 75) >= 85) rate *= 1.18;
    else if ((tower.morale ?? 75) < 35) rate *= 0.82;
    return rate;
  }

  /** 奇想 #4：查找与选中 Lv.3 满级塔相邻的可违禁融合配方 */
  getAvailableFusions(tower) {
    if (!tower || tower.level < 3 || tower.fusionId || tower.type === 'wall') return [];
    const results = [];
    for (const recipe of FUSION_RECIPES) {
      if (!recipe.types.includes(tower.type)) continue;
      const neededType = recipe.types[0] === tower.type ? recipe.types[1] : recipe.types[0];
      const partner = this.towers.find(
        (o) =>
          o !== tower &&
          o.type === neededType &&
          o.level >= 3 &&
          !o.fusionId &&
          Math.abs(o.col - tower.col) + Math.abs(o.row - tower.row) === 1
      );
      if (partner) {
        results.push({ recipe, partner });
      }
    }
    return results;
  }

  /** 执行黑市违禁融合 */
  fuseTowers(tower, partnerId, recipeId) {
    if (!tower || tower.level < 3 || tower.fusionId || this.phase === 'gameover') return false;
    const recipe = FUSION_RECIPES.find((r) => r.id === recipeId);
    const partner = this.towers.find((t) => t.id === partnerId);
    if (!recipe || !partner || partner.level < 3 || partner.fusionId) return false;

    if (this.gold < recipe.cost) {
      this.sound.playError();
      this.notifyToast(`金币不足（违禁融合需 ${recipe.cost}G）`, 'error');
      return false;
    }

    this.gold -= recipe.cost;
    const pIdx = this.towers.indexOf(partner);
    if (pIdx !== -1) {
      this.towers.splice(pIdx, 1);
      this.blockedGrid[partner.row][partner.col] = false;
    }

    tower.type = recipe.resultBase;
    tower.fusionId = recipe.id;
    tower.fusionName = recipe.name;
    tower.totalInvested += recipe.cost + Math.floor(partner.totalInvested * 0.5);
    tower.morale = 100;
    tower.strikeTimer = 0;
    tower.overclockTimer = 10;

    const pathInfo = this.pathfinder.recompute(this.blockedGrid);
    this.pathLength = pathInfo.pathLength;
    this.rerouteAllEnemies();
    this.updateTowerRivalries();

    const pos = this.cellCenter(tower.col, tower.row);
    this.particles.spawnShockwave(pos.x, pos.y, this.cellSize * 1.5, recipe.color);
    this.particles.spawnShockwave(pos.x, pos.y, this.cellSize * 1.0, recipe.accent);
    this.screenShake = Math.max(this.screenShake, 5.5);
    this.sound.playVictory();

    this.speechBubbles = this.speechBubbles.filter((b) => b.towerId !== tower.id);
    this.speechBubbles.push({
      towerId: tower.id,
      col: tower.col,
      row: tower.row,
      text: recipe.quote,
      color: recipe.color,
      life: 4.0,
      maxLife: 4.0,
    });
    this.notifyToast(`⚡ 违禁融合成功！「${recipe.name}」诞生！`, 'success');
    this.saveMapProgress();
    this.emitState();
    return true;
  }

  /** 奇想 #1：生成叛变友军重装坦克（沿迷宫逆向往虫洞冲锋，碾压沿途敌军） */
  spawnDefectorTank() {
    const path = this.pathfinder.mainPath;
    if (!path || path.length < 2) return;
    const reversed = [...path].reverse();
    const start = this.cellCenter(reversed[0].col, reversed[0].row);
    this.defectors.push({
      id: this.nextEntityId++,
      x: start.x,
      y: start.y,
      angle: Math.PI,
      path: reversed,
      wpIdx: 1,
      speed: 2.3,
      damage: 240 + this.wave * 40,
      hitIds: new Set(),
    });
    this.sound.playOverdrive();
    this.notifyToast('⚡ 叛变先锋登场！1 辆友军重装坦克正沿迷宫逆向碾压敌军！', 'success');
  }

  /** 为炮塔弹出科幻蓝图吐槽气泡 */
  sayTowerBubble(tower, category, color = '#00F0FF') {
    if (!tower || tower.type === 'wall') return;
    const pool = TURRET_BANTER[tower.type]?.[category];
    if (!pool || pool.length === 0) return;
    const text = pool[Math.floor(Math.random() * pool.length)];
    // 同塔只保留最新一条气泡
    this.speechBubbles = this.speechBubbles.filter((b) => b.towerId !== tower.id);
    this.speechBubbles.push({
      towerId: tower.id,
      col: tower.col,
      row: tower.row,
      text,
      color,
      life: 3.1,
      maxLife: 3.1,
    });
  }

  /** 调整炮塔士气并在降至 0 时触发罢工 */
  adjustTowerMorale(tower, delta, reasonCategory = null) {
    if (!tower || tower.type === 'wall') return;
    const prev = tower.morale ?? 75;
    tower.morale = Math.max(0, Math.min(100, prev + delta));
    if (tower.morale === 0 && tower.strikeTimer <= 0) {
      tower.strikeTimer = 4.2;
      this.sayTowerBubble(tower, 'strike', '#FF3366');
      this.sound.playError();
    } else if (reasonCategory && Math.random() < 0.72) {
      this.sayTowerBubble(tower, reasonCategory, delta < 0 ? '#FFB800' : '#00F0FF');
    }
  }

  /** 玩家安抚炮塔：免费画大饼 / 夸奖 (12s CD) */
  praiseTower(tower) {
    if (!tower || tower.type === 'wall') return false;
    if ((tower.praiseCooldown || 0) > 0) {
      this.sound.playError();
      this.notifyToast(`画大饼冷却中（剩余 ${Math.ceil(tower.praiseCooldown)}s）`, 'error');
      return false;
    }
    tower.praiseCooldown = 12;
    tower.strikeTimer = 0;
    tower.morale = Math.min(100, (tower.morale ?? 75) + 32);
    this.sayTowerBubble(tower, 'praised', '#00E676');
    const pos = this.cellCenter(tower.col, tower.row);
    this.particles.spawnHitSparks(pos.x, pos.y, '#00E676', 6);
    this.sound.playBuild();
    this.emitState();
    return true;
  }

  /** 玩家发加班奖金 (20G)：立刻满士气 + 8 秒亢奋超频 */
  bonusTower(tower) {
    if (!tower || tower.type === 'wall') return false;
    const cost = 20;
    if (this.gold < cost) {
      this.sound.playError();
      this.notifyToast(`金币不足（发奖金需 ${cost}G）`, 'error');
      return false;
    }
    this.gold -= cost;
    tower.strikeTimer = 0;
    tower.morale = 100;
    tower.overclockTimer = 8.0;
    this.sayTowerBubble(tower, 'bonus', '#FFD54F');
    const pos = this.cellCenter(tower.col, tower.row);
    this.particles.spawnShockwave(pos.x, pos.y, this.cellSize * 0.75, '#FFD54F');
    this.sound.playUpgrade();
    this.emitState();
    return true;
  }

  /** 检测冰冻塔与导弹塔相邻的「冰火冤家联动」(+15% 伤害) */
  updateTowerRivalries() {
    for (const t of this.towers) t.hasRivalry = false;
    for (const t of this.towers) {
      if (t.type !== 'cryo' && t.type !== 'missile') continue;
      const partnerType = t.type === 'cryo' ? 'missile' : 'cryo';
      const partner = this.towers.find(
        (o) => o.type === partnerType && Math.abs(o.col - t.col) + Math.abs(o.row - t.row) === 1
      );
      if (partner) {
        t.hasRivalry = true;
      }
    }
  }

  /** 奇想系统 B：触发敌军 AI 谈判官通讯 */
  maybeTriggerNegotiation() {
    if (this.wave < 2 || this.waveNegotiated || this.activeNegotiation || this.enemies.length === 0) return;
    this.waveNegotiated = true;

    const hasWalls = this.towers.some((t) => t.type === 'wall');
    const isBoss = this.wave % 5 === 0;
    const bribe = Math.round(75 + this.wave * 14);

    if (hasWalls && this.pathLength >= (this.basePathLength || 19) + 6 && Math.random() < 0.55) {
      this.activeNegotiation = {
        kind: 'toll_bribe',
        speakerType: isBoss ? 'airboss' : 'tank',
        speakerName: isBoss ? '敌方舰队谈判官' : '重装先锋队长',
        badge: 'ENEMY HAIL · 过路费贿赂',
        message: `“指挥官，你这 ${this.pathLength} 格蛇形迷宫走得我履带都冒烟了！我私人出 +${bribe}G 过路费，你拆掉 1 块路障让兄弟们喘口气行不行？”`,
        acceptLabel: `收钱放行 (+${bribe}G / 拆1路障)`,
        rejectLabel: '严词拒绝 (敌军暴怒加速 / 全塔士气+15)',
        bribe,
      };
    } else if (Math.random() < 0.5) {
      this.activeNegotiation = {
        kind: 'defector_intel',
        speakerType: 'walker',
        speakerName: '叛逃步兵 · 049号',
        badge: 'SECRET COMM · 敌军策反',
        message: '“长官小声点！我不想给星际母舰卖命了！给我 40G 路费，我立刻黑掉场上所有队友的护盾，顺便瘫痪他们 20% 装甲！”',
        acceptLabel: '支付 40G 策反 (破全盾 + 20% 干扰伤害)',
        rejectLabel: '拒绝策反 (全塔士气+12)',
        cost: 40,
      };
    } else {
      this.activeNegotiation = {
        kind: 'ransom_breach',
        speakerType: isBoss ? 'boss' : 'fighter',
        speakerName: isBoss ? '星轨巨兽先遣使' : '战机中队长',
        badge: 'ULTIMATUM · 停火赎金',
        message: `“别打了！我方愿上缴 +${bribe}G 军费换取 3.5 秒全员护盾掩护；如果你敢拒绝，我们的工兵将立刻爆破你 1 块合金路障！”`,
        acceptLabel: `收下赎金 (+${bribe}G / 敌军获短暂护盾)`,
        rejectLabel: '绝不妥协 (防线硬刚 / 全塔亢奋反击)',
        bribe,
      };
    }

    this.sound.playWaveStart(false);
    this.emitState();
  }

  /** 处理玩家对敌军谈判的抉择 */
  resolveNegotiation(accepted) {
    const neg = this.activeNegotiation;
    if (!neg) return;
    this.activeNegotiation = null;

    if (neg.kind === 'boss_gamble') {
      const boss = this.enemies.find((e) => !e.dead && e.id === neg.bossId);
      if (accepted && boss) {
        const combatTowers = this.towers.filter((t) => t.type !== 'wall');
        const shuffled = [...combatTowers].sort(() => Math.random() - 0.5);
        const halfCount = Math.max(1, Math.floor(shuffled.length / 2));
        for (let i = 0; i < halfCount; i++) {
          shuffled[i].gambleLockTimer = 5.0;
          shuffled[i].laserBeam = null;
        }
        this.activeBossGamble = {
          bossId: boss.id,
          timer: 5.0,
          maxTimer: 5.0,
          rewardGold: 400,
        };
        this.sound.playOverdrive();
        this.notifyToast(`生死豪赌开始！${halfCount} 座炮塔强制停火 5 秒，撑住即赢 +400G 与芯片！`, 'warning');
      } else if (boss) {
        const addShield = Math.round(boss.maxHp * 0.1);
        boss.shield = (boss.shield || 0) + addShield;
        boss.maxShield = Math.max(boss.maxShield || 0, boss.shield);
        this.notifyToast('拒绝豪赌！BOSS 嘲讽并展开了临时护盾，继续稳健推进！', 'info');
      }
      this.emitState();
      return;
    }

    if (neg.kind === 'toll_bribe') {
      if (accepted) {
        this.gold += neg.bribe;
        const walls = this.towers.filter((t) => t.type === 'wall');
        if (walls.length > 0) {
          const victim = walls[Math.floor(Math.random() * walls.length)];
          const idx = this.towers.indexOf(victim);
          if (idx !== -1) {
            this.towers.splice(idx, 1);
            this.blockedGrid[victim.row][victim.col] = false;
            const p = this.cellCenter(victim.col, victim.row);
            this.particles.spawnShockwave(p.x, p.y, this.cellSize * 0.9, '#FFB800');
            const pathInfo = this.pathfinder.recompute(this.blockedGrid);
            this.pathLength = pathInfo.pathLength;
            this.rerouteAllEnemies();
          }
        }
        this.sound.playUpgrade();
        this.notifyToast(`已收取敌军过路费 +${neg.bribe}G，拆除 1 块合金路障！`, 'warning');
      } else {
        for (const e of this.enemies) {
          if (!e.dead) e.speed *= 1.22;
        }
        for (const t of this.towers) {
          if (t.type !== 'wall') this.adjustTowerMorale(t, 15, 'praised');
        }
        this.sound.playBuild();
        this.notifyToast('拒绝贿赂！敌军恼羞成怒加速突击，我方全塔士气大振！', 'info');
      }
    } else if (neg.kind === 'defector_intel') {
      if (accepted && this.gold >= (neg.cost || 40)) {
        this.gold -= neg.cost || 40;
        for (const e of this.enemies) {
          if (e.dead) continue;
          e.shield = 0;
          this.applyDamage(e, Math.max(15, e.hp * 0.2), true, null);
          this.particles.spawnHitSparks(e.x, e.y, '#00F0FF', 5);
        }
        this.sound.playIonCannon();
        this.notifyToast('内鬼策反成功！全场敌军护盾已瘫痪并受损 20%！', 'success');
      } else {
        if (accepted) {
          this.sound.playError();
          this.notifyToast('金币不足 40G，策反失败！', 'error');
        } else {
          for (const t of this.towers) {
            if (t.type !== 'wall') this.adjustTowerMorale(t, 12);
          }
          this.notifyToast('已拒绝敌方内鬼，全图炮塔士气 +12', 'info');
        }
      }
    } else if (neg.kind === 'ransom_breach') {
      if (accepted) {
        this.gold += neg.bribe;
        for (const e of this.enemies) {
          if (!e.dead) {
            const addShield = Math.round(e.maxHp * 0.35);
            e.shield = Math.max(e.shield || 0, addShield);
            e.maxShield = Math.max(e.maxShield || 0, addShield);
          }
        }
        this.sound.playUpgrade();
        this.notifyToast(`已收取赎金 +${neg.bribe}G，场上敌军撑起了临时护盾！`, 'warning');
      } else {
        // 敌方工兵爆破 1 块路障，但全图炮塔进入 4 秒亢奋反击！
        const walls = this.towers.filter((t) => t.type === 'wall');
        if (walls.length > 0) {
          const victim = walls[Math.floor(Math.random() * walls.length)];
          const idx = this.towers.indexOf(victim);
          if (idx !== -1) {
            this.towers.splice(idx, 1);
            this.blockedGrid[victim.row][victim.col] = false;
            const p = this.cellCenter(victim.col, victim.row);
            this.particles.spawnShockwave(p.x, p.y, this.cellSize * 1.4, '#FF3366');
            this.screenShake = Math.max(this.screenShake, 6);
            this.sound.playExplosion();
            const pathInfo = this.pathfinder.recompute(this.blockedGrid);
            this.pathLength = pathInfo.pathLength;
            this.rerouteAllEnemies();
          }
        }
        for (const t of this.towers) {
          if (t.type !== 'wall') {
            t.overclockTimer = Math.max(t.overclockTimer || 0, 4.5);
            t.morale = Math.min(100, (t.morale ?? 75) + 18);
          }
        }
        this.notifyToast('绝不妥协！敌军爆破了 1 块路障，我方全塔进入 4.5s 亢奋反击！', 'warning');
      }
    }

    this.saveMapProgress();
    this.emitState();
  }

  setBuildType(type) {
    this.selectedBuildType = type;
    if (type) {
      this.selectedTower = null;
      this.activeSkillMode = null;
    }
    this.refreshHoverEvaluation();
    this.emitState();
  }

  selectTower(tower) {
    this.selectedTower = tower;
    if (tower) {
      this.selectedBuildType = null;
      this.activeSkillMode = null;
      this.hoverEval = null;
    }
    this.emitState();
  }

  setTowerTargetMode(tower, mode) {
    if (!tower) return;
    tower.targetMode = mode;
    this.saveMapProgress();
    this.emitState();
  }

  setHoverCell(cell, worldPt = null) {
    this.hoverWorld = worldPt;
    const prev = this.hoverCell;
    const same = prev && cell && prev.col === cell.col && prev.row === cell.row;
    if (same) return;
    this.hoverCell = cell;
    this.refreshHoverEvaluation();
  }

  refreshHoverEvaluation() {
    if (!this.hoverCell || !this.selectedBuildType || this.activeSkillMode) {
      this.hoverEval = null;
      return;
    }
    this.hoverEval = this.pathfinder.evaluatePlacement(
      this.hoverCell.col,
      this.hoverCell.row,
      this.blockedGrid,
      this.getActiveEnemyCells()
    );
  }

  togglePause() {
    if (this.phase === 'gameover') return;
    this.isPaused = !this.isPaused;
    this.emitState();
  }

  /** 1x -> 2x -> 3x 倍速循环 */
  toggleSpeed() {
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : this.speedMultiplier === 2 ? 3 : 1;
    this.emitState();
  }

  toggleAutoWave() {
    this.autoWave = !this.autoWave;
    this.autoWaveDelay = this.autoWave && this.phase === 'prep' ? 1.2 : 0;
    this.notifyToast(this.autoWave ? '已开启自动连波' : '已关闭自动连波', 'info');
    this.emitState();
  }

  /** 激活指挥官技能 */
  activateSkill(skillId) {
    if (this.phase === 'gameover') return;
    const skill = COMMANDER_SKILLS[skillId];
    if (!skill) return;

    if (this.skillCooldowns[skillId] > 0) {
      this.sound.playError();
      this.notifyToast(`${skill.name}冷却中（剩余 ${Math.ceil(this.skillCooldowns[skillId])}s）`, 'error');
      return;
    }

    const cdMult = this.getCommander().bonuses?.skillCooldownMult || 1;
    if (skillId === 'overdrive') {
      this.overdriveTimer = skill.duration;
      this.skillCooldowns.overdrive = skill.cooldown * cdMult;
      this.sound.playOverdrive();
      this.notifyToast(`全图火力超频启动！全塔射速 +45%（${skill.duration}s）`, 'success');
      for (const tower of this.towers) {
        if (tower.type === 'wall') continue;
        const p = this.cellCenter(tower.col, tower.row);
        this.particles.spawnShockwave(p.x, p.y, this.cellSize * 0.75, '#00F0FF');
      }
      this.emitState();
    } else if (skillId === 'ionCannon') {
      if (this.activeSkillMode === 'ionCannon') {
        this.activeSkillMode = null;
      } else {
        this.activeSkillMode = 'ionCannon';
        this.selectedBuildType = null;
        this.selectedTower = null;
        this.hoverEval = null;
        this.notifyToast('轨道离子炮已就绪：点击战场任意位置实施轨道轰击！', 'warning');
      }
      this.emitState();
    }
  }

  /** 在指定世界坐标释放轨道离子炮 */
  fireIonCannonAt(x, y) {
    if (this.activeSkillMode !== 'ionCannon' || this.skillCooldowns.ionCannon > 0) return false;
    const skill = COMMANDER_SKILLS.ionCannon;
    const radiusPx = skill.radius * this.cellSize;
    const scaledDamage = Math.round(skill.damage * (1 + Math.max(0, this.wave - 1) * 0.14));

    const cdMult = this.getCommander().bonuses?.skillCooldownMult || 1;
    this.activeSkillMode = null;
    this.skillCooldowns.ionCannon = skill.cooldown * cdMult;
    this.screenShake = Math.max(this.screenShake, 9.5);
    this.particles.spawnIonBeam(x, y, radiusPx);
    this.sound.playIonCannon();

    const rSq = radiusPx * radiusPx;
    let hits = 0;
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const dx = enemy.x - x;
      const dy = enemy.y - y;
      if (dx * dx + dy * dy <= rSq) {
        hits += 1;
        this.applyDamage(enemy, scaledDamage, true, null);
      }
    }
    this.notifyToast(hits > 0 ? `轨道离子炮命中 ${hits} 个敌方目标！` : '轨道离子炮轰击完成', 'warning');
    this.emitState();
    return true;
  }

  /** 保存当前地图的合金路障迷宫蓝图 */
  saveBlueprint() {
    const walls = this.towers
      .filter((t) => t.type === 'wall')
      .map((t) => ({ col: t.col, row: t.row }));
    if (walls.length === 0) {
      this.sound.playError();
      this.notifyToast('当前没有合金路障可保存为蓝图', 'error');
      return false;
    }
    try {
      const raw = localStorage.getItem(BLUEPRINT_STORAGE_KEY);
      const all = raw ? JSON.parse(raw) : {};
      all[this.mapId] = walls;
      localStorage.setItem(BLUEPRINT_STORAGE_KEY, JSON.stringify(all));
      this.sound.playUpgrade();
      this.notifyToast(`已保存当前迷宫蓝图（共 ${walls.length} 块路障）`, 'success');
      return true;
    } catch {
      return false;
    }
  }

  /** 一键载入当前地图的迷宫蓝图（按当前资金依次铺设） */
  loadBlueprint() {
    if (this.phase === 'gameover') return false;
    try {
      const raw = localStorage.getItem(BLUEPRINT_STORAGE_KEY);
      if (!raw) {
        this.sound.playError();
        this.notifyToast('尚未保存过当前地图的迷宫蓝图', 'error');
        return false;
      }
      const all = JSON.parse(raw);
      const walls = all[this.mapId];
      if (!Array.isArray(walls) || walls.length === 0) {
        this.sound.playError();
        this.notifyToast('当前地图暂无已保存蓝图', 'error');
        return false;
      }
      let built = 0;
      for (const cell of walls) {
        if (this.gold < TOWER_CONFIG.wall.cost) break;
        if (this.placeTower(cell.col, cell.row, 'wall', true)) {
          built += 1;
        }
      }
      if (built > 0) {
        this.sound.playUpgrade();
        this.notifyToast(`蓝图部署完成：已铺设 ${built} 块合金路障`, 'success');
      } else {
        this.sound.playError();
        this.notifyToast('无法部署更多蓝图路障（金币不足或格子已占用）', 'error');
      }
      return built > 0;
    } catch {
      return false;
    }
  }

  /** 开始下一波 */
  startNextWave() {
    if (this.phase !== 'prep' || this.pendingChipChoices) return;
    this.wave += 1;
    this.undoStack.length = 0;
    const waveData = generateWave(this.wave);
    this.spawnQueue = waveData.spawnList;
    this.spawnTimer = 0.25;
    this.phase = 'combat';
    this.autoWaveDelay = 0;
    this.waveNegotiated = false;
    this.waveDefectorSpawned = false;
    this.waveElapsed = 0;
    this.activeBossGamble = null;
    this.defectors = [];
    this.activeBattleEvent = waveData.battleEvent || null;
    this.nextWavePreview = generateWave(this.wave + 1);
    this.sound.setBgmMode(waveData.isBossWave ? 'boss' : 'combat');
    this.sound.playWaveStart(waveData.isBossWave);
    if (this.activeBattleEvent) {
      this.notifyToast(`⚡ 战场事件「${this.activeBattleEvent.name}」：${this.activeBattleEvent.desc}`, 'warning');
    } else {
      this.notifyToast(
        waveData.isBossWave ? `警报：${waveData.label} 来袭！` : `${waveData.label} 开始进攻`,
        waveData.isBossWave ? 'warning' : 'info'
      );
    }
    this.emitState();
  }

  /** 建造防御塔（silent=true 用于拖拽连续铺墙或蓝图载入时避免报错刷屏） */
  placeTower(col, row, type = this.selectedBuildType, silent = false) {
    if (this.phase === 'gameover' || !type) return false;
    const cfg = TOWER_CONFIG[type];
    if (!cfg) return false;

    const evalRes = this.pathfinder.evaluatePlacement(
      col,
      row,
      this.blockedGrid,
      this.getActiveEnemyCells()
    );

    if (!evalRes.valid) {
      if (!silent) {
        this.sound.playError();
        this.notifyToast(evalRes.reason || '无法放置防御塔', 'error');
      }
      return false;
    }

    const cost = this.getTowerCost(type);
    if (this.gold < cost) {
      if (!silent) {
        this.sound.playError();
        this.notifyToast(`金币不足（需要 ${cost}G）`, 'error');
      }
      return false;
    }

    this.gold -= cost;
    this.blockedGrid[row][col] = true;

    const tower = {
      id: this.nextEntityId++,
      type,
      col,
      row,
      level: 1,
      totalInvested: cost,
      isBoosted: this.isBoostCell(col, row),
      targetMode: 'first',
      totalDamage: 0,
      kills: 0,
      morale: 78,
      strikeTimer: 0,
      overclockTimer: 0,
      praiseCooldown: 0,
      hasRivalry: false,
      airFrustrateCd: 0,
      angle: 0,
      cooldown: 0,
      recoil: 0,
      attackPulse: 0,
      laserTargetId: null,
      laserHeat: 0,
      laserBeam: null,
    };
    this.towers.push(tower);
    this.updateTowerRivalries();
    if (tower.hasRivalry) {
      this.sayTowerBubble(tower, 'rivalry', '#5CE1FF');
    }
    if (this.phase === 'prep') {
      this.undoStack.push({ towerId: tower.id, cost });
      if (this.undoStack.length > 40) this.undoStack.shift();
    }

    const pathInfo = this.pathfinder.recompute(this.blockedGrid);
    this.pathLength = pathInfo.pathLength;
    if (this.pathLength >= 80) this.unlockAchievement('maze_master');
    this.rerouteAllEnemies();

    const pos = this.cellCenter(col, row);
    this.particles.spawnHitSparks(pos.x, pos.y, cfg.color, 7);
    this.sound.playBuild();
    this.refreshHoverEvaluation();
    this.saveMapProgress();
    this.emitState();
    return true;
  }

  /** 升级防御塔 */
  upgradeTower(tower) {
    if (!tower || this.phase === 'gameover') return false;
    const cfg = TOWER_CONFIG[tower.type];
    if (tower.level >= cfg.maxLevel) return false;

    const currentStats = cfg.levels[tower.level - 1];
    const cost = currentStats.upgradeCost;
    if (this.gold < cost) {
      this.sound.playError();
      this.notifyToast(`金币不足（升级需 ${cost}G）`, 'error');
      return false;
    }

    this.gold -= cost;
    tower.level += 1;
    tower.totalInvested += cost;
    tower.morale = Math.min(100, (tower.morale ?? 75) + 20);
    tower.strikeTimer = 0;

    // 偏心触发：附近比它等级低的同行塔会吃醋掉士气
    for (const other of this.towers) {
      if (other === tower || other.type === 'wall') continue;
      const dist = Math.hypot(other.col - tower.col, other.row - tower.row);
      if (dist <= 2.6 && other.level < tower.level) {
        this.adjustTowerMorale(other, -14, 'jealous');
      }
    }

    const pos = this.cellCenter(tower.col, tower.row);
    this.particles.spawnShockwave(pos.x, pos.y, this.cellSize * 0.72, cfg.color);
    this.particles.spawnFloatingText(
      pos.x,
      pos.y - 14,
      tower.level === 3 ? 'MAX · 觉醒' : `LV.${tower.level}`,
      cfg.accent
    );
    this.sound.playUpgrade();
    if (tower.level === 3 && cfg.lv3Passive) {
      this.notifyToast(`${cfg.name}满级觉醒：${cfg.lv3Passive}`, 'success');
    }
    this.saveMapProgress();
    this.emitState();
    return true;
  }

  /** 将合金路障原地改造为攻击塔 */
  convertWall(tower, targetType) {
    if (!tower || tower.type !== 'wall' || this.phase === 'gameover') return false;
    const targetCfg = TOWER_CONFIG[targetType];
    if (!targetCfg || targetType === 'wall') return false;

    const diffCost = Math.max(0, targetCfg.cost - TOWER_CONFIG.wall.cost);
    if (this.gold < diffCost) {
      this.sound.playError();
      this.notifyToast(`金币不足（改造需 ${diffCost}G）`, 'error');
      return false;
    }

    this.gold -= diffCost;
    tower.type = targetType;
    tower.level = 1;
    tower.totalInvested += diffCost;
    tower.cooldown = 0;

    const pos = this.cellCenter(tower.col, tower.row);
    this.particles.spawnShockwave(pos.x, pos.y, this.cellSize * 0.65, targetCfg.color);
    this.sound.playUpgrade();
    this.saveMapProgress();
    this.emitState();
    return true;
  }

  /** 出售防御塔（返还 70% 总投入） */
  sellTower(tower) {
    if (!tower || this.phase === 'gameover') return false;
    const idx = this.towers.indexOf(tower);
    if (idx === -1) return false;

    const refund = Math.floor(tower.totalInvested * INITIAL_STATE.sellRefundRate);
    this.gold += refund;
    this.towers.splice(idx, 1);
    this.blockedGrid[tower.row][tower.col] = false;
    this.updateTowerRivalries();

    // 裁员恐慌：出售攻击塔时，周围 3 格内同事会紧张掉士气
    if (tower.type !== 'wall') {
      for (const other of this.towers) {
        if (other.type === 'wall') continue;
        const dist = Math.hypot(other.col - tower.col, other.row - tower.row);
        if (dist <= 3.0) {
          this.adjustTowerMorale(other, -16, 'layoff');
        }
      }
    }

    if (this.selectedTower === tower) {
      this.selectedTower = null;
    }

    const pathInfo = this.pathfinder.recompute(this.blockedGrid);
    this.pathLength = pathInfo.pathLength;
    if (this.pathLength >= 80) this.unlockAchievement('maze_master');
    this.rerouteAllEnemies();

    const pos = this.cellCenter(tower.col, tower.row);
    this.particles.spawnFloatingText(pos.x, pos.y - 10, `+${refund}G`, '#FFB800');
    this.sound.playSell();
    this.refreshHoverEvaluation();
    this.saveMapProgress();
    this.emitState();
    return true;
  }

  /** 准备阶段原价撤回最近放置的防御塔/路障 (Z / Ctrl+Z) */
  undoLastBuild() {
    if (this.phase !== 'prep' || this.undoStack.length === 0) {
      this.sound.playError();
      this.notifyToast(this.phase !== 'prep' ? '仅在准备阶段支持原价撤销' : '没有可撤销的建造操作', 'error');
      return false;
    }

    while (this.undoStack.length > 0) {
      const entry = this.undoStack.pop();
      const idx = this.towers.findIndex((t) => t.id === entry.towerId);
      if (idx === -1) continue;
      const tower = this.towers[idx];
      this.towers.splice(idx, 1);
      this.blockedGrid[tower.row][tower.col] = false;
      if (this.selectedTower === tower) this.selectedTower = null;

      // 准备阶段撤销返还 100% 总投入
      this.gold += tower.totalInvested;
      const pathInfo = this.pathfinder.recompute(this.blockedGrid);
      this.pathLength = pathInfo.pathLength;

      const pos = this.cellCenter(tower.col, tower.row);
      this.particles.spawnFloatingText(pos.x, pos.y - 10, `撤回 +${tower.totalInvested}G`, '#00F0FF');
      this.sound.playSell();
      this.refreshHoverEvaluation();
      this.saveMapProgress();
      this.emitState();
      return true;
    }
    return false;
  }

  /** 第 20 波通关后继续进入无尽模式 */
  continueEndless() {
    if (this.phase !== 'victory') return;
    this.endlessMode = true;
    this.phase = 'prep';
    this.sound.setBgmMode('prep');
    this.notifyToast('已开启无尽模式！继续冲击更高波次与好友榜首！', 'success');
    this.emitState();
  }

  rerouteAllEnemies() {
    for (const enemy of this.enemies) {
      if (enemy.flying) continue;
      const col = Math.max(0, Math.min(this.cols - 1, Math.floor(enemy.x / this.cellSize)));
      const row = Math.max(0, Math.min(this.rows - 1, Math.floor(enemy.y / this.cellSize)));
      const next = this.pathfinder.getNextCell(col, row, enemy.lastDir, enemy.stageIdx || 0);
      if (next) {
        enemy.targetCol = next.col;
        enemy.targetRow = next.row;
        enemy.lastDir = { dc: next.dc, dr: next.dr };
      }
    }
  }

  spawnEnemy(item) {
    const cfg = ENEMY_CONFIG[item.type];
    const diff = this.getDifficulty();
    const chosenSpawn = this.spawns[this.spawnCounter % this.spawns.length] || this.spawn;
    this.spawnCounter += 1;
    const startPos = this.cellCenter(chosenSpawn.col, chosenSpawn.row);
    const next = this.pathfinder.getNextCell(chosenSpawn.col, chosenSpawn.row, null, 0);
    const maxHp = Math.round(cfg.hp * item.hpScale * diff.hpMult);
    const maxShield = cfg.isCarrier
      ? Math.round(maxHp * 0.65)
      : (item.eliteTrait === 'shield' ? Math.round(maxHp * 0.45) : 0);

    // 奇想异象 #1：重力倒置波（星际战机迫降走迷宫，重装坦克浮空直线飞越墙体！）
    let isFlying = Boolean(cfg.flying);
    if (this.activeBattleEvent?.id === 'gravity_flip') {
      if (item.type === 'fighter') isFlying = false;
      else if (item.type === 'tank') isFlying = true;
    }

    this.enemies.push({
      id: this.nextEntityId++,
      type: item.type,
      eliteTrait: item.eliteTrait || null,
      flying: isFlying,
      gravityFlipped: this.activeBattleEvent?.id === 'gravity_flip' && (item.type === 'fighter' || item.type === 'tank'),
      gambleTriggered: false,
      stageIdx: 0,
      x: startPos.x,
      y: startPos.y,
      hp: maxHp,
      maxHp,
      shield: maxShield,
      maxShield,
      speed: cfg.speed * item.speedScale * diff.speedMult,
      armor: cfg.armor,
      reward: cfg.reward,
      score: Math.round(cfg.score * diff.scoreMult),
      lifeCost: cfg.lifeCost,
      angle: 0,
      targetCol: isFlying ? this.exit.col : (next ? next.col : this.exit.col),
      targetRow: isFlying ? this.exit.row : (next ? next.row : this.exit.row),
      lastDir: next ? { dc: next.dc, dr: next.dr } : { dc: 1, dr: 0 },
      slowFactor: 1,
      slowTimer: 0,
      freezeTimer: 0,
      freezeImmunity: 0,
      brittleTimer: 0,
      cloakCycle: Math.random() * 2.5,
      cloaked: false,
      abilityTimer: 1.4,
      trailTimer: 0,
      hitFlash: 0,
      dead: false,
    });
  }

  update(dt) {
    this.simTime += dt;
    if (this.baseHitFlash > 0) this.baseHitFlash = Math.max(0, this.baseHitFlash - dt * 2.5);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 22);

    // 技能冷却与超频倒计时
    let skillTicked = false;
    if (this.skillCooldowns.ionCannon > 0) {
      this.skillCooldowns.ionCannon = Math.max(0, this.skillCooldowns.ionCannon - dt);
      skillTicked = true;
    }
    if (this.skillCooldowns.overdrive > 0) {
      this.skillCooldowns.overdrive = Math.max(0, this.skillCooldowns.overdrive - dt);
      skillTicked = true;
    }
    if (this.overdriveTimer > 0) {
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
      skillTicked = true;
    }

    // 自动连波计时
    if (this.phase === 'prep' && this.autoWave && this.wave > 0) {
      this.autoWaveDelay -= dt;
      if (this.autoWaveDelay <= 0) {
        this.startNextWave();
      }
    }

    // 1. 刷怪队列、叛变先锋与敌军谈判触发检测
    if (this.phase === 'combat') {
      this.waveElapsed += dt;
      if (
        this.activeBattleEvent?.id === 'defector_vanguard' &&
        !this.waveDefectorSpawned &&
        this.waveElapsed >= 1.6
      ) {
        this.waveDefectorSpawned = true;
        this.spawnDefectorTank();
      }
      if (!this.waveNegotiated && this.wave >= 2 && this.waveElapsed >= 4.2 && this.enemies.length >= 2) {
        this.maybeTriggerNegotiation();
      }
    }

    // 1.2 更新 BOSS 生死豪赌 5 秒倒计时
    if (this.activeBossGamble) {
      this.activeBossGamble.timer -= dt;
      const boss = this.enemies.find((e) => !e.dead && e.id === this.activeBossGamble.bossId);
      if (!boss) {
        this.activeBossGamble = null;
      } else if (this.activeBossGamble.timer <= 0) {
        const reward = this.activeBossGamble.rewardGold;
        this.activeBossGamble = null;
        this.gold += reward;
        this.particles.spawnIonBeam(boss.x, boss.y, this.cellSize * 3.0);
        this.sound.playIonCannon();
        boss.shield = 0;
        this.applyDamage(boss, boss.hp + 99999, true, null);
        this.notifyToast(`豪赌大获全胜！BOSS 履行赌约当场自爆，赢得 +${reward}G 与额外芯片！`, 'success');
        this.rollChipChoices();
      }
    }

    // 1.3 更新友军叛变重装坦克（沿迷宫逆向碾压敌军）
    for (let i = this.defectors.length - 1; i >= 0; i--) {
      const def = this.defectors[i];
      if (def.wpIdx >= def.path.length) {
        this.defectors.splice(i, 1);
        continue;
      }
      const targetPos = this.cellCenter(def.path[def.wpIdx].col, def.path[def.wpIdx].row);
      const dx = targetPos.x - def.x;
      const dy = targetPos.y - def.y;
      const dist = Math.hypot(dx, dy);
      const step = def.speed * this.cellSize * dt;
      if (dist > 0.01) def.angle = Math.atan2(dy, dx);
      if (dist <= step) {
        def.x = targetPos.x;
        def.y = targetPos.y;
        def.wpIdx += 1;
      } else {
        def.x += (dx / dist) * step;
        def.y += (dy / dist) * step;
      }

      // 撞击附近敌军造成巨额碾压伤害
      for (const enemy of this.enemies) {
        if (enemy.dead || enemy.flying || def.hitIds.has(enemy.id)) continue;
        if (Math.hypot(enemy.x - def.x, enemy.y - def.y) <= this.cellSize * 0.72) {
          def.hitIds.add(enemy.id);
          this.particles.spawnShockwave(enemy.x, enemy.y, this.cellSize * 0.85, '#00E676');
          this.sound.playExplosion();
          this.applyDamage(enemy, def.damage, true, null);
        }
      }
    }

    if (this.phase === 'combat' && this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      while (this.spawnQueue.length > 0 && this.spawnTimer <= 0) {
        const nextItem = this.spawnQueue.shift();
        this.spawnEnemy(nextItem);
        if (this.spawnQueue.length > 0) {
          this.spawnTimer += this.spawnQueue[0].delay;
        }
      }
    }

    // 2. 怪物移动
    this.updateEnemies(dt);

    // 3. 防御塔索敌与开火
    this.updateTowers(dt);

    // 4. 弹道碰撞结算
    this.updateProjectiles(dt);

    // 5. 清理死亡怪物 & 芯片周期持续伤害（极寒冻伤 + 高压电网路障）
    this.dotTimer += dt;
    if (this.dotTimer >= 0.5) {
      const tickDt = this.dotTimer;
      this.dotTimer = 0;
      const frostStacks = this.getChipCount('frost_dot');
      const wallShockStacks = this.getChipCount('electric_wall');
      if (frostStacks > 0 || wallShockStacks > 0) {
        const wallPositions = wallShockStacks > 0
          ? this.towers.filter((t) => t.type === 'wall').map((t) => this.cellCenter(t.col, t.row))
          : [];
        const shockR = this.cellSize * 1.25;
        for (const enemy of this.enemies) {
          if (enemy.dead) continue;
          if (frostStacks > 0 && (enemy.slowTimer > 0 || enemy.freezeTimer > 0)) {
            this.applyDamage(enemy, 28 * frostStacks * tickDt, true, null);
          }
          if (wallShockStacks > 0 && !enemy.flying && !enemy.dead) {
            for (const wp of wallPositions) {
              if (Math.hypot(enemy.x - wp.x, enemy.y - wp.y) <= shockR) {
                this.particles.spawnHitSparks(enemy.x, enemy.y, '#00F0FF', 2);
                this.applyDamage(enemy, 22 * wallShockStacks * tickDt, true, null);
                break;
              }
            }
          }
        }
      }
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].dead) this.enemies.splice(i, 1);
    }

    // 6. 粒子与吐槽气泡更新
    this.particles.update(dt);
    for (let i = this.speechBubbles.length - 1; i >= 0; i--) {
      this.speechBubbles[i].life -= dt;
      if (this.speechBubbles[i].life <= 0) this.speechBubbles.splice(i, 1);
    }

    // 7. 悬停预览实时更新
    if (this.hoverCell && this.selectedBuildType && this.enemies.length > 0) {
      this.refreshHoverEvaluation();
    }

    // 8. 定期刷新 HUD（冷却读秒 / BOSS 血条 / 选中塔伤害统计）
    this.uiSyncTimer += dt;
    if (this.uiSyncTimer >= 0.16 && (skillTicked || this.selectedTower || this.hasActiveBoss() || this.activeBossGamble)) {
      this.uiSyncTimer = 0;
      this.emitState();
    }

    // 9. 检查波次清空（含 5% 战术利息 + 迷宫路径长度加分 + 第 20 波战役胜利判定）
    if (this.phase === 'combat' && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      const clearBonus = 25 + this.wave * 6;
      const interestCap = this.getCommander().bonuses?.interestCap || 80;
      const interest = Math.min(interestCap, Math.floor(this.gold * 0.05));
      const mazeBonusScore = Math.max(0, this.pathLength - (this.basePathLength || 19)) * 4;
      const diffMult = this.getDifficulty().scoreMult;
      this.gold += clearBonus + interest;
      this.score += Math.round((this.wave * 50 + mazeBonusScore) * diffMult);
      this.sound.setBgmMode('prep');

      if (this.wave === CAMPAIGN_VICTORY_WAVE && !this.endlessMode) {
        const stars = this.lives >= this.maxLives ? 3 : (this.lives >= this.maxLives * 0.6 ? 2 : 1);
        this.lastVictoryStars = stars;
        this.recordMapStars(this.mapId, stars);
        if (stars === 3) this.unlockAchievement('flawless_20');
        this.phase = 'victory';
        this.activeBattleEvent = null;
        this.saveRecords();
        this.saveMapProgress();
        this.sound.playVictory();
        this.emitState();
        return;
      }

      const wasBossWave = this.wave % 5 === 0;
      this.phase = 'prep';
      this.activeBattleEvent = null;
      this.autoWaveDelay = this.autoWave ? 2.2 : 0;
      this.saveRecords();
      this.saveMapProgress();

      const parts = [`过关 +${clearBonus}G`];
      if (interest > 0) parts.push(`利息 +${interest}G`);
      if (mazeBonusScore > 0) parts.push(`迷宫加分 +${mazeBonusScore}`);
      this.notifyToast(`第 ${this.wave} 波防守成功！${parts.join(' · ')}`, 'success');

      if (wasBossWave) {
        this.rollChipChoices();
      } else {
        this.emitState();
      }
    }
  }

  hasActiveBoss() {
    return this.enemies.some((e) => !e.dead && (e.type === 'boss' || e.type === 'airboss'));
  }

  updateEnemies(dt) {
    const cs = this.cellSize;
    let hudDirty = false;

    for (const enemy of this.enemies) {
      if (enemy.dead) continue;

      if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 8);
      if (enemy.freezeImmunity > 0) enemy.freezeImmunity = Math.max(0, enemy.freezeImmunity - dt);
      if (enemy.brittleTimer > 0) enemy.brittleTimer = Math.max(0, enemy.brittleTimer - dt);

      // 特殊敌军主动机制：幽灵潜行者隐身 / 纳米维修舰群体回血 / 穹顶护盾舰群体充能
      const eCfg = ENEMY_CONFIG[enemy.type];
      if (eCfg?.canCloak) {
        enemy.cloakCycle = ((enemy.cloakCycle || 0) + dt) % 4.6;
        enemy.cloaked = enemy.cloakCycle > 2.6 && enemy.freezeTimer <= 0;
      }
      if (eCfg?.isMedic || eCfg?.isCarrier) {
        enemy.abilityTimer = (enemy.abilityTimer ?? 1.5) - dt;
        if (enemy.abilityTimer <= 0) {
          enemy.abilityTimer = eCfg.isMedic ? 1.8 : 2.6;
          const auraR = cs * 2.5;
          if (eCfg.isMedic) {
            this.particles.spawnShockwave(enemy.x, enemy.y, auraR * 0.65, '#00E676');
            for (const ally of this.enemies) {
              if (ally.dead || ally.hp >= ally.maxHp) continue;
              if (Math.hypot(ally.x - enemy.x, ally.y - enemy.y) <= auraR) {
                ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * 0.1);
              }
            }
          } else if (eCfg.isCarrier) {
            this.particles.spawnShockwave(enemy.x, enemy.y, auraR * 0.7, '#38BDF8');
            for (const ally of this.enemies) {
              if (ally.dead || !ally.flying) continue;
              if (Math.hypot(ally.x - enemy.x, ally.y - enemy.y) <= auraR) {
                const add = Math.round(ally.maxHp * 0.22);
                ally.shield = Math.min(ally.maxHp * 0.7, (ally.shield || 0) + add);
                ally.maxShield = Math.max(ally.maxShield || 0, ally.shield);
              }
            }
          }
        }
      }

      if (enemy.freezeTimer > 0) {
        enemy.freezeTimer = Math.max(0, enemy.freezeTimer - dt);
        if (enemy.slowTimer > 0) enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
        continue;
      }
      if (enemy.slowTimer > 0) {
        enemy.slowTimer -= dt;
        if (enemy.slowTimer <= 0) enemy.slowFactor = 1;
      }

      const moveDist = enemy.speed * enemy.slowFactor * cs * dt;

      // 飞行单位：直线高速推进
      if (enemy.flying) {
        const exitPos = this.cellCenter(this.exit.col, this.exit.row);
        const dx = exitPos.x - enemy.x;
        const dy = exitPos.y - enemy.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 0.001) enemy.angle = Math.atan2(dy, dx);

        enemy.trailTimer = (enemy.trailTimer || 0) - dt;
        if (enemy.trailTimer <= 0) {
          enemy.trailTimer = enemy.type === 'airboss' ? 0.045 : 0.06;
          this.particles.spawnSmokeTrail(
            enemy.x - Math.cos(enemy.angle) * (enemy.type === 'airboss' ? 28 : 14),
            enemy.y - Math.sin(enemy.angle) * (enemy.type === 'airboss' ? 28 : 14),
            enemy.type === 'airboss' ? '#B366FF' : '#38BDF8'
          );
        }

        if (dist <= moveDist) {
          enemy.x = exitPos.x;
          enemy.y = exitPos.y;
          enemy.dead = true;
          this.lives = Math.max(0, this.lives - enemy.lifeCost);
          this.baseHitFlash = 1;
          this.sound.playLeak();
          this.particles.spawnShockwave(enemy.x, enemy.y, cs * 0.9, '#FF3366');
          hudDirty = true;

          if (this.lives <= 0) {
            this.phase = 'gameover';
            this.saveRecords();
            this.clearMapProgress(this.mapId);
            this.emitState();
            return;
          }
        } else {
          enemy.x += (dx / dist) * moveDist;
          enemy.y += (dy / dist) * moveDist;
        }
        continue;
      }

      // 地面单位：多阶段流场移动（依次经过全息信标 -> 出口）
      let remaining = moveDist;
      while (remaining > 0 && !enemy.dead) {
        const targetPos = this.cellCenter(enemy.targetCol, enemy.targetRow);
        const dx = targetPos.x - enemy.x;
        const dy = targetPos.y - enemy.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 0.001) enemy.angle = Math.atan2(dy, dx);

        if (dist <= remaining) {
          enemy.x = targetPos.x;
          enemy.y = targetPos.y;
          remaining -= dist;

          const curGoal = this.pathfinder.waypoints[enemy.stageIdx] || this.exit;
          if (enemy.targetCol === curGoal.col && enemy.targetRow === curGoal.row) {
            if (enemy.stageIdx < this.pathfinder.waypoints.length - 1) {
              enemy.stageIdx += 1;
              this.particles.spawnHitSparks(enemy.x, enemy.y, '#00F0FF', 5);
            } else {
              enemy.dead = true;
              this.lives = Math.max(0, this.lives - enemy.lifeCost);
              this.baseHitFlash = 1;
              this.sound.playLeak();
              this.particles.spawnShockwave(enemy.x, enemy.y, cs * 0.7, '#FF3366');
              hudDirty = true;

              if (this.lives <= 0) {
                this.phase = 'gameover';
                this.saveRecords();
                this.clearMapProgress(this.mapId);
                this.emitState();
                return;
              }
              break;
            }
          }

          const next = this.pathfinder.getNextCell(
            enemy.targetCol,
            enemy.targetRow,
            enemy.lastDir,
            enemy.stageIdx
          );
          if (next) {
            enemy.targetCol = next.col;
            enemy.targetRow = next.row;
            enemy.lastDir = { dc: next.dc, dr: next.dr };
          } else {
            break;
          }
        } else {
          enemy.x += (dx / dist) * remaining;
          enemy.y += (dy / dist) * remaining;
          remaining = 0;
        }
      }
    }

    if (hudDirty) this.emitState();
  }

  /** 索敌：支持最接近核心 (first)、血量最高 (strong)、防空优先 (air)，并遵守对空限制 */
  findBestTarget(tower, rangePx) {
    const pos = this.cellCenter(tower.col, tower.row);
    const rangeSq = rangePx * rangePx;
    const mode = tower.targetMode || 'first';
    const canHitAir = tower.fusionId === 'aa_gatling' ? true : (TOWER_CONFIG[tower.type]?.canHitAir !== false);
    const canDetectCloak = tower.type === 'tesla' || tower.type === 'laser' || tower.fusionId === 'aa_gatling' || tower.fusionId === 'emp_nuke';

    let best = null;
    let bestMetric = Infinity;
    let bestHp = -1;
    let foundAir = false;

    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      if (!canHitAir && enemy.flying) continue;
      if (enemy.cloaked && !canDetectCloak) continue;
      const dx = enemy.x - pos.x;
      const dy = enemy.y - pos.y;
      if (dx * dx + dy * dy > rangeSq) continue;

      let totalRemain;
      if (enemy.flying) {
        const exitPos = this.cellCenter(this.exit.col, this.exit.row);
        totalRemain = Math.hypot(exitPos.x - enemy.x, exitPos.y - enemy.y) / this.cellSize;
      } else {
        const ec = Math.max(0, Math.min(this.cols - 1, Math.floor(enemy.x / this.cellSize)));
        const er = Math.max(0, Math.min(this.rows - 1, Math.floor(enemy.y / this.cellSize)));
        const fieldDist = this.pathfinder.getRemainingSteps(ec, er, enemy.stageIdx || 0);
        const nextPos = this.cellCenter(enemy.targetCol, enemy.targetRow);
        const subDist = Math.hypot(nextPos.x - enemy.x, nextPos.y - enemy.y) / this.cellSize;
        totalRemain = fieldDist + subDist;
      }

      if (mode === 'strong') {
        if (enemy.hp > bestHp || (enemy.hp === bestHp && totalRemain < bestMetric)) {
          bestHp = enemy.hp;
          bestMetric = totalRemain;
          best = enemy;
        }
      } else if (mode === 'air') {
        if (enemy.flying && !foundAir) {
          foundAir = true;
          bestMetric = totalRemain;
          best = enemy;
        } else if (enemy.flying === foundAir && totalRemain < bestMetric) {
          bestMetric = totalRemain;
          best = enemy;
        }
      } else {
        if (totalRemain < bestMetric) {
          bestMetric = totalRemain;
          best = enemy;
        }
      }
    }
    return best;
  }

  updateTowers(dt) {
    const cs = this.cellSize;

    for (const tower of this.towers) {
      if (tower.type === 'wall') continue;

      const cfg = TOWER_CONFIG[tower.type];
      const stats = cfg.levels[tower.level - 1];
      const rangePx = this.getTowerEffectiveRange(tower) * cs;
      const fireRate = this.getTowerEffectiveFireRate(tower);
      const pos = this.cellCenter(tower.col, tower.row);

      if (tower.recoil > 0) tower.recoil = Math.max(0, tower.recoil - dt * 28);
      if (tower.attackPulse > 0) tower.attackPulse = Math.max(0, tower.attackPulse - dt * 4.2);
      if (tower.cooldown > 0) tower.cooldown -= dt;
      if (tower.praiseCooldown > 0) tower.praiseCooldown = Math.max(0, tower.praiseCooldown - dt);
      if (tower.overclockTimer > 0) tower.overclockTimer = Math.max(0, tower.overclockTimer - dt);
      if (tower.airFrustrateCd > 0) tower.airFrustrateCd = Math.max(0, tower.airFrustrateCd - dt);
      if (tower.gambleLockTimer > 0) {
        tower.gambleLockTimer = Math.max(0, tower.gambleLockTimer - dt);
        tower.laserBeam = null;
        tower.refractBeams = null;
        continue;
      }

      // 罢工中：停止开火直到倒计时结束或玩家安抚
      if (tower.strikeTimer > 0) {
        tower.strikeTimer = Math.max(0, tower.strikeTimer - dt);
        tower.laserBeam = null;
        tower.refractBeams = null;
        if (tower.strikeTimer <= 0) {
          tower.morale = 48;
        }
        continue;
      }

      // 机枪塔打不到头顶飞过的战机时会焦虑吐槽（融合为圆梦防空机枪后彻底告别焦虑！）
      if (tower.type === 'gatling' && tower.fusionId !== 'aa_gatling' && tower.airFrustrateCd <= 0) {
        const overheadAir = this.enemies.find(
          (e) => !e.dead && e.flying && Math.hypot(e.x - pos.x, e.y - pos.y) <= rangePx * 0.9
        );
        if (overheadAir) {
          tower.airFrustrateCd = 9.0;
          this.adjustTowerMorale(tower, -8, 'airFrustrated');
        }
      }

      // 棱镜激光塔
      if (tower.type === 'laser') {
        let target = this.enemies.find((e) => !e.dead && e.id === tower.laserTargetId) || null;
        if (target && Math.hypot(target.x - pos.x, target.y - pos.y) > rangePx) {
          target = null;
        }
        if (!target) {
          target = this.findBestTarget(tower, rangePx);
          tower.laserTargetId = target ? target.id : null;
          tower.laserHeat = 0;
        }

        if (target) {
          const desiredAngle = Math.atan2(target.y - pos.y, target.x - pos.x);
          const diff = normalizeAngle(desiredAngle - tower.angle);
          tower.angle += diff * Math.min(1, dt * 14);

          tower.laserHeat = Math.min(1, tower.laserHeat + stats.rampRate * dt);
          const maxRamp = tower.fusionId === 'star_laser' ? 6.0 : stats.maxRampMultiplier;
          const mult = 1 + tower.laserHeat * (maxRamp - 1);
          const rateBoost = (tower.isBoosted ? 1.25 : 1) * (this.overdriveTimer > 0 ? COMMANDER_SKILLS.overdrive.fireRateBonus : 1);
          const dmg = stats.damage * mult * rateBoost * dt;
          const killed = this.applyDamage(target, dmg, true, tower);

          // Lv.3 满级被动：激光过载殉爆（恒星歼灭炮强化至 220 伤害 + 2.1 格范围）
          const burstDmg = tower.fusionId === 'star_laser' ? 220 : stats.overloadBurst;
          if (killed && burstDmg) {
            const burstR = cs * (tower.fusionId === 'star_laser' ? 2.1 : 1.5);
            this.particles.spawnShockwave(target.x, target.y, burstR, tower.fusionId === 'star_laser' ? '#FFD54F' : '#B366FF');
            for (const other of this.enemies) {
              if (other.dead || other.id === target.id) continue;
              if (Math.hypot(other.x - target.x, other.y - target.y) <= burstR) {
                this.applyDamage(other, burstDmg, true, tower);
              }
            }
          }

          tower.laserBeam = {
            x1: pos.x + Math.cos(tower.angle) * 14,
            y1: pos.y + Math.sin(tower.angle) * 14,
            x2: target.x,
            y2: target.y,
            heat: tower.laserHeat,
          };

          // 奇想融合 #4：极光折射棱镜（命中减速/冻结敌人或持续锁定时折射 3 道冰霜副光束！）
          if (tower.fusionId === 'prism_frost') {
            const refracts = [];
            const rRange = cs * 3.3;
            for (const other of this.enemies) {
              if (other.dead || other.id === target.id) continue;
              if (Math.hypot(other.x - target.x, other.y - target.y) <= rRange) {
                other.slowFactor = Math.min(other.slowFactor, 0.55);
                other.slowTimer = Math.max(other.slowTimer, 1.5);
                this.applyDamage(other, dmg * 0.52, true, tower);
                refracts.push({ x1: target.x, y1: target.y, x2: other.x, y2: other.y });
                if (refracts.length >= 3) break;
              }
            }
            tower.refractBeams = refracts;
          } else {
            tower.refractBeams = null;
          }

          if (Math.random() < dt * 18) {
            this.particles.spawnHitSparks(target.x, target.y, '#E2C2FF', 1);
          }
          this.sound.playLaserBurn(tower.laserHeat);
        } else {
          tower.laserBeam = null;
          tower.refractBeams = null;
          tower.laserHeat = Math.max(0, tower.laserHeat - dt * 1.5);
        }
        continue;
      }

      const target = this.findBestTarget(tower, rangePx);
      if (!target) continue;

      const desiredAngle = Math.atan2(target.y - pos.y, target.x - pos.x);
      const diff = normalizeAngle(desiredAngle - tower.angle);
      tower.angle += diff * Math.min(1, dt * 16);

      if (tower.cooldown > 0) continue;

      if (tower.type === 'gatling') {
        tower.cooldown = 1 / fireRate;
        tower.recoil = 4.8;
        tower.attackPulse = 0.85;
        const muzzleX = pos.x + Math.cos(tower.angle) * (cs * 0.36);
        const muzzleY = pos.y + Math.sin(tower.angle) * (cs * 0.36);

        const shotCount = tower.fusionId === 'hyper_gatling' ? 3 : (tower.fusionId === 'aa_gatling' ? 2 : 1);
        for (let s = 0; s < shotCount; s++) {
          const offset = shotCount === 3 ? (s - 1) * 6 : (shotCount === 2 ? (s === 0 ? -5 : 5) : 0);
          const perpX = -Math.sin(tower.angle) * offset;
          const perpY = Math.cos(tower.angle) * offset;
          this.projectiles.push({
            kind: 'bullet',
            x: muzzleX + perpX,
            y: muzzleY + perpY,
            angle: tower.angle,
            speed: cfg.projectileSpeed * (tower.fusionId ? 1.2 : 1),
            damage: stats.damage,
            armorPierceRatio: tower.fusionId === 'hyper_gatling' ? 0.8 : (tower.fusionId === 'aa_gatling' ? 0.75 : (stats.armorPierceBonus || 0)),
            sourceTower: tower,
            targetId: target.id,
            lastX: target.x,
            lastY: target.y,
          });
        }
        this.particles.spawnMuzzleFlash(muzzleX, muzzleY, tower.angle, '#FFE082', 11);
        this.particles.spawnShellCasing(pos.x, pos.y, tower.angle);
        this.sound.playGatling();
      } else if (tower.type === 'tesla') {
        tower.cooldown = 1 / fireRate;
        tower.attackPulse = 1.0;
        this.fireTeslaChain({ x: pos.x, y: pos.y - cs * 0.24 }, target, stats, tower);
      } else if (tower.type === 'missile') {
        tower.cooldown = 1 / fireRate;
        tower.recoil = 6.0;
        tower.attackPulse = 1.0;
        const muzzleX = pos.x + Math.cos(tower.angle) * (cs * 0.3);
        const muzzleY = pos.y + Math.sin(tower.angle) * (cs * 0.3) - cs * 0.12;

        const isDoomsday = tower.fusionId === 'doomsday_missile';
        this.projectiles.push({
          kind: 'missile',
          x: muzzleX,
          y: muzzleY,
          angle: tower.angle,
          speed: cfg.projectileSpeed,
          damage: isDoomsday ? Math.round(stats.damage * 1.65) : stats.damage,
          splashRadius: (isDoomsday ? 2.8 : stats.splashRadius) * cs,
          clusterCount: isDoomsday ? 5 : (stats.clusterCount || 0),
          isEmpNuke: tower.fusionId === 'emp_nuke',
          sourceTower: tower,
          targetId: target.id,
          lastX: target.x,
          lastY: target.y,
          smokeTimer: 0,
        });
        this.particles.spawnMuzzleFlash(muzzleX, muzzleY, tower.angle, '#FF3366', 14);
        this.sound.playMissileLaunch();
      } else if (tower.type === 'cryo') {
        tower.cooldown = 1 / fireRate;
        tower.recoil = 3.5;
        tower.attackPulse = 1.0;
        const spireX = pos.x;
        const spireY = pos.y - cs * 0.28;

        const isZeroCryo = tower.fusionId === 'zero_cryo';
        this.projectiles.push({
          kind: 'cryo',
          x: spireX,
          y: spireY,
          angle: tower.angle,
          speed: cfg.projectileSpeed,
          damage: isZeroCryo ? Math.round(stats.damage * 1.45) : stats.damage,
          splashRadius: (isZeroCryo ? 2.9 : stats.splashRadius) * cs,
          slowFactor: isZeroCryo ? 0.28 : stats.slowFactor,
          slowDuration: isZeroCryo ? 4.5 : stats.slowDuration,
          freezeDuration: isZeroCryo ? 1.3 : stats.freezeDuration,
          brittleAmp: isZeroCryo ? 0.4 : (stats.brittleAmp || 0),
          sourceTower: tower,
          targetId: target.id,
          lastX: target.x,
          lastY: target.y,
          trailTimer: 0,
        });
        this.particles.spawnMuzzleFlash(spireX, spireY, tower.angle, '#5CE1FF', 12);
        this.sound.playCryoFire();
      }
    }
  }

  /** 电磁塔连锁放电 + 减速 + Lv.3 高压麻痹（雷神风暴塔强化至 7 目标无衰减 + 55% 麻痹） */
  fireTeslaChain(originPos, firstTarget, stats, tower) {
    const isStorm = tower?.fusionId === 'storm_tesla';
    const maxChain = isStorm ? 7 : stats.chainCount;
    const hitSet = new Set();
    let currentTarget = firstTarget;
    let prevPos = originPos;
    const chainRangePx = (isStorm ? 4.0 : stats.chainRange) * this.cellSize;

    for (let step = 0; step < maxChain && currentTarget; step++) {
      hitSet.add(currentTarget.id);
      this.particles.spawnLightningArc(prevPos.x, prevPos.y, currentTarget.x, currentTarget.y, isStorm ? '#E0F7FA' : '#00F0FF', 0.2);
      this.particles.spawnHitSparks(currentTarget.x, currentTarget.y, '#00F0FF', 4);

      currentTarget.slowFactor = Math.min(currentTarget.slowFactor, stats.slowFactor);
      currentTarget.slowTimer = Math.max(currentTarget.slowTimer, stats.slowDuration);

      const stunProb = isStorm ? 0.55 : (stats.stunChance || 0);
      if (stunProb > 0 && Math.random() < stunProb && currentTarget.freezeImmunity <= 0) {
        const isBossUnit = currentTarget.type === 'boss' || currentTarget.type === 'airboss';
        const dur = isBossUnit ? 0.2 : (isStorm ? 0.5 : 0.35);
        currentTarget.freezeTimer = Math.max(currentTarget.freezeTimer, dur);
        currentTarget.freezeImmunity = dur + 1.8;
      }

      const chainDamage = isStorm ? stats.damage * 1.25 : stats.damage * Math.pow(0.88, step);
      this.sound.playTeslaHit(step);
      this.applyDamage(currentTarget, chainDamage, true, tower);

      prevPos = { x: currentTarget.x, y: currentTarget.y };

      let nextTarget = null;
      let bestDistSq = chainRangePx * chainRangePx;
      for (const candidate of this.enemies) {
        if (candidate.dead || hitSet.has(candidate.id)) continue;
        const dx = candidate.x - prevPos.x;
        const dy = candidate.y - prevPos.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          nextTarget = candidate;
        }
      }
      currentTarget = nextTarget;
    }

    this.sound.playTesla();
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const target = p.targetId ? this.enemies.find((e) => !e.dead && e.id === p.targetId) : null;

      if (target) {
        p.lastX = target.x;
        p.lastY = target.y;
      }

      const dx = p.lastX - p.x;
      const dy = p.lastY - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;

      if (dist > 0.01) p.angle = Math.atan2(dy, dx);

      if (p.kind === 'missile' || p.kind === 'bomblet') {
        p.smokeTimer -= dt;
        if (p.smokeTimer <= 0) {
          p.smokeTimer = 0.025;
          this.particles.spawnSmokeTrail(p.x, p.y);
        }
      } else if (p.kind === 'cryo') {
        p.trailTimer -= dt;
        if (p.trailTimer <= 0) {
          p.trailTimer = 0.025;
          this.particles.spawnFrostTrail(p.x, p.y);
        }
      }

      if (dist <= step + 8) {
        if (p.kind === 'bullet') {
          if (target) {
            this.sound.playBulletHit(target.armor > 0 && p.armorPierceRatio < 0.5);
            this.applyDamage(target, p.damage, p.armorPierceRatio || false, p.sourceTower);
          }
          this.particles.spawnHitSparks(p.lastX, p.lastY, '#FFB800', 6, p.angle + Math.PI);
        } else if (p.kind === 'missile' || p.kind === 'bomblet') {
          this.particles.spawnShockwave(p.lastX, p.lastY, p.splashRadius, '#FF3366');
          if (p.kind === 'missile') this.screenShake = Math.max(this.screenShake, 3.8);
          this.sound.playExplosion();
          const rSq = p.splashRadius * p.splashRadius;
          for (const enemy of this.enemies) {
            if (enemy.dead) continue;
            const ex = enemy.x - p.lastX;
            const ey = enemy.y - p.lastY;
            const dSq = ex * ex + ey * ey;
            if (dSq <= rSq) {
              const falloff = 1 - (Math.sqrt(dSq) / p.splashRadius) * 0.35;
              this.applyDamage(enemy, p.damage * falloff, true, p.sourceTower);
            }
          }
          // 奇想融合 #4：EMP 震荡核井（超大范围 EMP 电磁冲击波 + 震慑空中目标）
          if (p.kind === 'missile' && p.isEmpNuke) {
            const empR = p.splashRadius * 1.5;
            this.particles.spawnShockwave(p.lastX, p.lastY, empR, '#00F0FF');
            this.sound.playTesla();
            let zapped = 0;
            for (const enemy of this.enemies) {
              if (enemy.dead) continue;
              if (Math.hypot(enemy.x - p.lastX, enemy.y - p.lastY) <= empR) {
                enemy.slowFactor = Math.min(enemy.slowFactor, 0.42);
                enemy.slowTimer = Math.max(enemy.slowTimer, 3.0);
                if (zapped < 4) {
                  this.particles.spawnLightningArc(p.lastX, p.lastY, enemy.x, enemy.y, '#00F0FF', 0.22);
                  zapped += 1;
                }
                this.applyDamage(enemy, p.damage * 0.42, true, p.sourceTower);
              }
            }
          }
          // Lv.3 满级被动：集束子母弹分裂
          if (p.kind === 'missile' && p.clusterCount > 0) {
            for (let k = 0; k < p.clusterCount; k++) {
              const a = (k / p.clusterCount) * Math.PI * 2 + Math.random() * 0.6;
              const spread = this.cellSize * (0.85 + Math.random() * 0.6);
              this.projectiles.push({
                kind: 'bomblet',
                x: p.lastX,
                y: p.lastY,
                angle: a,
                speed: 240,
                damage: p.damage * 0.36,
                splashRadius: this.cellSize * 0.95,
                sourceTower: p.sourceTower,
                targetId: null,
                lastX: p.lastX + Math.cos(a) * spread,
                lastY: p.lastY + Math.sin(a) * spread,
                smokeTimer: 0,
              });
            }
          }
        } else if (p.kind === 'cryo') {
          this.particles.spawnFrostNova(p.lastX, p.lastY, p.splashRadius);
          let didFreezeAny = false;
          const rSq = p.splashRadius * p.splashRadius;
          for (const enemy of this.enemies) {
            if (enemy.dead) continue;
            const ex = enemy.x - p.lastX;
            const ey = enemy.y - p.lastY;
            const dSq = ex * ex + ey * ey;
            if (dSq <= rSq) {
              enemy.slowFactor = Math.min(enemy.slowFactor, p.slowFactor);
              enemy.slowTimer = Math.max(enemy.slowTimer, p.slowDuration);
              if (p.brittleAmp > 0) {
                enemy.brittleTimer = Math.max(enemy.brittleTimer, p.slowDuration);
              }
              if (p.freezeDuration > 0 && enemy.freezeImmunity <= 0) {
                const isBossUnit = enemy.type === 'boss' || enemy.type === 'airboss';
                const dur = isBossUnit ? p.freezeDuration * 0.45 : p.freezeDuration;
                enemy.freezeTimer = Math.max(enemy.freezeTimer, dur);
                enemy.freezeImmunity = dur + 2.6;
                didFreezeAny = true;
              }
              this.applyDamage(enemy, p.damage, true, p.sourceTower);
            }
          }
          this.sound.playCryoImpact(didFreezeAny);
        }
        this.projectiles.splice(i, 1);
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }
  }

  /**
   * 伤害结算（支持破甲比例、极寒脆化 +25% 易伤、单塔输出/击杀统计）
   * @returns {boolean} 是否本次造成击杀
   */
  applyDamage(enemy, rawDamage, armorPierce = false, sourceTower = null) {
    if (enemy.dead) return false;
    const pierceRatio = armorPierce === true ? 1 : (typeof armorPierce === 'number' ? armorPierce : 0);
    const effectiveArmor = enemy.armor * (1 - pierceRatio);
    let dmg = rawDamage * (1 - effectiveArmor);
    const b = this.getCommander().bonuses || {};
    if (
      b.energyDamageMult &&
      sourceTower &&
      (sourceTower.type === 'tesla' || sourceTower.type === 'laser' || sourceTower.type === 'cryo')
    ) {
      dmg *= b.energyDamageMult;
    }
    if (this.activeBattleEvent?.id === 'solar_flare' && sourceTower && (sourceTower.type === 'laser' || sourceTower.type === 'tesla')) {
      dmg *= 1.25;
    }
    if (this.activeBattleEvent?.id === 'cryo_storm' && sourceTower && sourceTower.type === 'cryo') {
      dmg *= 1.25;
    }
    if (sourceTower?.hasRivalry) {
      dmg *= 1.15;
    }
    const antiAirStacks = this.getChipCount('anti_air_matrix');
    if (antiAirStacks > 0 && enemy.flying) {
      dmg *= 1 + 0.35 * antiAirStacks;
    }
    const critStacks = this.getChipCount('crit_module');
    if (critStacks > 0 && sourceTower && Math.random() < Math.min(0.65, 0.22 * critStacks)) {
      dmg *= 2;
      this.particles.spawnFloatingText(enemy.x, enemy.y - 18, 'CRIT!', '#FFE082');
    }
    if (enemy.brittleTimer > 0) dmg *= 1.25;

    const finalDmg = Math.max(1, dmg);
    let remainDmg = finalDmg;
    // 精英护盾优先吸收伤害
    if (enemy.shield > 0) {
      const absorbed = Math.min(enemy.shield, remainDmg);
      enemy.shield -= absorbed;
      remainDmg -= absorbed;
      if (enemy.shield <= 0) {
        this.particles.spawnShockwave(enemy.x, enemy.y, this.cellSize * 0.6, '#00F0FF');
      }
    }

    const actualDealt = Math.min(enemy.hp, remainDmg);
    enemy.hp -= remainDmg;
    enemy.hitFlash = 1;

    // 奇想 #5：BOSS 血量首次跌破 50% 触发「生死豪赌」全息挑衅！
    const isBossEntity = enemy.type === 'boss' || enemy.type === 'airboss';
    if (
      isBossEntity &&
      enemy.hp > 0 &&
      enemy.hp <= enemy.maxHp * 0.5 &&
      !enemy.gambleTriggered &&
      !this.activeNegotiation &&
      !this.activeBossGamble &&
      this.towers.filter((t) => t.type !== 'wall').length >= 2
    ) {
      enemy.gambleTriggered = true;
      this.activeNegotiation = {
        kind: 'boss_gamble',
        bossId: enemy.id,
        speakerType: enemy.type,
        speakerName: ENEMY_CONFIG[enemy.type].name,
        badge: 'BOSS GAMBLE · 生死豪赌协议',
        message: '“靠迷宫和人海磨死我算什么本事？敢不敢签下【生死豪赌】——立刻关闭你随机一半炮塔 5 秒！只要核心不破，我当场自爆并送你 +400G 和 1 枚额外战区芯片！”',
        acceptLabel: '签下豪赌！(停火一半炮塔 5s → 赢 +400G + 芯片)',
        rejectLabel: '稳健拒绝 (BOSS 展开 10% 护盾继续决战)',
      };
      this.sound.playWaveStart(true);
      this.emitState();
    }

    if (sourceTower) {
      sourceTower.totalDamage += finalDmg;
    }

    if (enemy.hp <= 0) {
      enemy.dead = true;
      const bountyStacks = this.getChipCount('bounty_surge');
      const finalReward = Math.round(enemy.reward * (1 + 0.25 * bountyStacks));
      this.gold += finalReward;
      this.score += enemy.score;
      this.kills += 1;
      if (enemy.flying) {
        this.airKills += 1;
        if (this.airKills >= 30) this.unlockAchievement('sky_ace');
      }
      const nanobotStacks = this.getChipCount('core_nanobot');
      if (nanobotStacks > 0) {
        this.nanobotKillCounter += 1;
        if (this.nanobotKillCounter >= 35) {
          this.nanobotKillCounter = 0;
          if (this.lives < this.maxLives + 10) {
            this.lives += 1;
            this.particles.spawnFloatingText(enemy.x, enemy.y - 22, '+1 核心', '#00E676');
          }
        }
      }
      if (sourceTower) {
        sourceTower.kills += 1;
        if (sourceTower.kills % 6 === 0) {
          this.adjustTowerMorale(sourceTower, 10, 'killSpree');
        }
      }

      const cfg = ENEMY_CONFIG[enemy.type];
      const isBossUnit = enemy.type === 'boss' || enemy.type === 'airboss';
      if (isBossUnit) {
        this.unlockAchievement('boss_slayer');
        this.screenShake = Math.max(this.screenShake, 7.5);
        this.particles.spawnShockwave(enemy.x, enemy.y, this.cellSize * 2.2, cfg.color);
      }

      // 爆破工兵车：击毁时释放 EMP 冲击波震荡附近炮塔士气
      if (cfg?.isSapper) {
        this.particles.spawnShockwave(enemy.x, enemy.y, this.cellSize * 1.8, '#FF7043');
        for (const t of this.towers) {
          if (t.type === 'wall') continue;
          const tp = this.cellCenter(t.col, t.row);
          if (Math.hypot(tp.x - enemy.x, tp.y - enemy.y) <= this.cellSize * 1.9) {
            this.adjustTowerMorale(t, -10);
          }
        }
      }

      // 精英分裂母体：死亡时分裂出 2 只高速子体
      if (enemy.eliteTrait === 'splitter') {
        const subCfg = ENEMY_CONFIG.runner;
        const subHp = Math.max(25, Math.round(enemy.maxHp * 0.28));
        for (let k = -1; k <= 1; k += 2) {
          this.enemies.push({
            id: this.nextEntityId++,
            type: 'runner',
            eliteTrait: null,
            flying: false,
            stageIdx: enemy.stageIdx || 0,
            x: enemy.x + k * 8,
            y: enemy.y + k * 6,
            hp: subHp,
            maxHp: subHp,
            shield: 0,
            maxShield: 0,
            speed: subCfg.speed * 1.05,
            armor: 0,
            reward: 8,
            score: 15,
            lifeCost: 1,
            angle: enemy.angle,
            targetCol: enemy.targetCol,
            targetRow: enemy.targetRow,
            lastDir: enemy.lastDir,
            slowFactor: 1,
            slowTimer: 0,
            freezeTimer: 0,
            freezeImmunity: 0,
            brittleTimer: 0,
            trailTimer: 0,
            hitFlash: 0,
            dead: false,
          });
        }
        this.particles.spawnFloatingText(enemy.x, enemy.y - 20, '分裂!', '#00E676');
      }

      this.particles.spawnDeathDebris(
        enemy.x,
        enemy.y,
        cfg.color,
        isBossUnit ? 28 : 10,
        isBossUnit ? 1.6 : 1
      );
      this.particles.spawnFloatingText(enemy.x, enemy.y - 10, `+${finalReward}G`, '#FFB800');
      this.sound.playEnemyDeath(enemy.type);
      this.emitState();
      return true;
    }
    return false;
  }

  getMvpTower() {
    let mvp = null;
    for (const t of this.towers) {
      if (t.type === 'wall') continue;
      if (!mvp || t.totalDamage > mvp.totalDamage) mvp = t;
    }
    return mvp;
  }

  render() {
    this.renderer.render(this.ctx, {
      time: this.visualTime,
      bgKey: this.bgKey,
      spawns: this.spawns,
      spawn: this.spawn,
      exit: this.exit,
      checkpoints: this.checkpoints,
      obstacles: this.obstacles,
      boosts: this.boosts,
      mainPaths: this.pathfinder.mainPaths,
      mainPath: this.pathfinder.mainPath,
      pathLength: this.pathLength,
      towers: this.towers,
      enemies: this.enemies,
      defectors: this.defectors,
      projectiles: this.projectiles,
      particles: this.particles,
      hoverCell: this.hoverCell,
      hoverWorld: this.hoverWorld,
      hoverEval: this.hoverEval,
      selectedBuildType: this.selectedBuildType,
      selectedTower: this.selectedTower,
      activeSkillMode: this.activeSkillMode,
      overdriveActive: this.overdriveTimer > 0,
      showHeatmap: this.showHeatmap,
      speechBubbles: this.speechBubbles,
      gold: this.gold,
      baseHitFlash: this.baseHitFlash,
      screenShake: this.screenShake,
    });
  }

  emitState() {
    if (typeof this.callbacks.onStateChange === 'function') {
      this.callbacks.onStateChange(this.getSnapshot());
    }
  }

  notifyToast(message, level = 'info') {
    if (typeof this.callbacks.onToast === 'function') {
      this.callbacks.onToast(message, level);
    }
  }

  getSnapshot() {
    const activeBosses = this.enemies
      .filter((e) => !e.dead && (e.type === 'boss' || e.type === 'airboss'))
      .map((e) => ({
        id: e.id,
        type: e.type,
        name: ENEMY_CONFIG[e.type].name,
        hp: Math.max(0, Math.ceil(e.hp)),
        maxHp: e.maxHp,
        flying: e.flying,
      }));

    return {
      mapId: this.mapId,
      commander: this.getCommander(),
      difficulty: this.getDifficulty(),
      mapStars: { ...this.mapStars },
      unlockedAchievements: [...this.unlockedAchievements],
      activeChips: [...(this.activeChips || [])],
      pendingChipChoices: this.pendingChipChoices,
      activeBattleEvent: this.activeBattleEvent,
      activeNegotiation: this.activeNegotiation,
      activeBossGamble: this.activeBossGamble ? { ...this.activeBossGamble } : null,
      showHeatmap: this.showHeatmap,
      lastVictoryStars: this.lastVictoryStars,
      canUndo: this.phase === 'prep' && this.undoStack.length > 0,
      gold: this.gold,
      lives: this.lives,
      maxLives: this.maxLives,
      wave: this.wave,
      score: this.score,
      kills: this.kills,
      pathLength: this.pathLength,
      phase: this.phase,
      isPaused: this.isPaused,
      speedMultiplier: this.speedMultiplier,
      autoWave: this.autoWave,
      selectedBuildType: this.selectedBuildType,
      selectedTower: this.selectedTower,
      activeSkillMode: this.activeSkillMode,
      skillCooldowns: { ...this.skillCooldowns },
      overdriveTimer: this.overdriveTimer,
      nextWavePreview: this.nextWavePreview,
      activeBosses,
      mvpTower: this.getMvpTower(),
      records: { ...this.records },
      muted: this.sound.muted,
      volume: this.sound.volume,
      bgmMuted: this.sound.bgmMuted,
      bgmVolume: this.sound.bgmVolume,
    };
  }
}
