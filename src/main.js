/**
 * UI 交互层 (main.js)
 * 支持：拖拽连续铺墙、多地图切换、下波预告、指挥官技能 (Q/W)、BOSS 血条、
 * 索敌模式切换、单塔战绩/MVP、自动连波、1x/2x/3x 倍速与迷宫蓝图存档
 */

import { GRID_CONFIG, INITIAL_STATE, MAP_PRESETS, COMMANDERS, ACHIEVEMENTS, FUSION_RECIPES, TOWER_CONFIG, TOWER_ORDER, ENEMY_CONFIG, TARGET_MODES } from './config.js';
import { GameEngine } from './engine.js';

const canvas = document.getElementById('game-canvas');

// HUD 元素
const elWave = document.getElementById('hud-wave');
const elLives = document.getElementById('hud-lives');
const elGold = document.getElementById('hud-gold');
const elPath = document.getElementById('hud-path');
const elScore = document.getElementById('hud-score');
const elBestWave = document.getElementById('hud-best-wave');
const elBestScore = document.getElementById('hud-best-score');

const mapDropdown = document.getElementById('map-dropdown');
const mapDropdownTrigger = document.getElementById('map-dropdown-trigger');
const mapDropdownLabel = document.getElementById('map-dropdown-label');
const mapDropdownMenu = document.getElementById('map-dropdown-menu');
const mapOptionBtns = document.querySelectorAll('#map-dropdown-menu .map-option');

const diffDropdown = document.getElementById('diff-dropdown');
const diffDropdownTrigger = document.getElementById('diff-dropdown-trigger');
const diffDropdownLabel = document.getElementById('diff-dropdown-label');
const diffDropdownMenu = document.getElementById('diff-dropdown-menu');
const diffOptionBtns = document.querySelectorAll('.diff-option');
const btnWave = document.getElementById('btn-wave');
const btnWaveLabel = document.getElementById('btn-wave-label');
const btnAuto = document.getElementById('btn-auto');
const btnSpeed = document.getElementById('btn-speed');
const btnPause = document.getElementById('btn-pause');
const btnMute = document.getElementById('btn-mute');
const btnCodex = document.getElementById('btn-codex');
const btnHome = document.getElementById('btn-home');
const btnBrandHome = document.getElementById('btn-brand-home');
const btnRestart = document.getElementById('btn-restart');
const btnResume = document.getElementById('btn-resume');
const btnPauseHome = document.getElementById('btn-pause-home');
const btnGameOverRestart = document.getElementById('btn-gameover-restart');
const btnGameOverHome = document.getElementById('btn-gameover-home');
const btnUndo = document.getElementById('btn-undo');
const btnHeatmap = document.getElementById('btn-heatmap');
const btnClearWalls = document.getElementById('btn-clear-walls');
const btnStartMedals = document.getElementById('btn-start-medals');
const modalMedals = document.getElementById('modal-medals');
const medalsGrid = document.getElementById('medals-grid');
const eventBanner = document.getElementById('event-banner');
const gambleBanner = document.getElementById('gamble-banner');
const chipOverlay = document.getElementById('chip-overlay');
const chipCards = document.getElementById('chip-cards');
const negOverlay = document.getElementById('negotiation-overlay');
const negAvatar = document.getElementById('neg-avatar');
const negBadge = document.getElementById('neg-badge');
const negSpeaker = document.getElementById('neg-speaker');
const negMessage = document.getElementById('neg-message');
const btnNegAccept = document.getElementById('btn-neg-accept');
const btnNegReject = document.getElementById('btn-neg-reject');
const popMorale = document.getElementById('pop-morale');

// 胜利弹窗 & 图鉴弹窗
const victoryOverlay = document.getElementById('victory-overlay');
const vicStars = document.getElementById('vic-stars');
const vicDiff = document.getElementById('vic-diff');
const vicScore = document.getElementById('vic-score');
const vicLives = document.getElementById('vic-lives');
const vicKills = document.getElementById('vic-kills');
const vicMvp = document.getElementById('vic-mvp');
const btnVictoryEndless = document.getElementById('btn-victory-endless');
const btnVictoryHome = document.getElementById('btn-victory-home');

const modalCodex = document.getElementById('modal-codex');
const btnCodexClose = document.getElementById('btn-codex-close');
const codexTabs = document.querySelectorAll('.codex-tab');
const codexGrid = document.getElementById('codex-grid');
const startDiffPills = document.querySelectorAll('.start-diff-pill');
const setBgmVolumeInput = document.getElementById('set-bgm-volume');
const setBgmVal = document.getElementById('set-bgm-val');
const setBgmToggle = document.getElementById('set-bgm-toggle');

// 启动界面元素
const startScreen = document.getElementById('start-screen');
const btnEnterGame = document.getElementById('btn-enter-game');
const startBtnMute = document.getElementById('start-btn-mute');
const startBestWave = document.getElementById('start-best-wave');
const startBestScore = document.getElementById('start-best-score');
const startMapPills = document.querySelectorAll('.start-map-pill');
const startLoaderFill = document.getElementById('start-loader-fill');
const startLoaderText = document.getElementById('start-loader-text');

// 启动界面底部三模块：设置 / 退出 / 好友排行
const btnStartSettings = document.getElementById('btn-start-settings');
const btnStartExit = document.getElementById('btn-start-exit');
const btnStartFriends = document.getElementById('btn-start-friends');
const modalSettings = document.getElementById('modal-settings');
const modalLeaderboard = document.getElementById('modal-leaderboard');
const modalExit = document.getElementById('modal-exit');

const setNicknameInput = document.getElementById('set-nickname');
const setVolumeInput = document.getElementById('set-volume');
const setVolumeVal = document.getElementById('set-volume-val');
const setMuteToggle = document.getElementById('set-mute-toggle');
const setTestSfx = document.getElementById('set-test-sfx');
const setAutoToggle = document.getElementById('set-auto-toggle');
const setClearBp = document.getElementById('set-clear-bp');
const setClearRecord = document.getElementById('set-clear-record');
const lbList = document.getElementById('lb-list');
const btnLbPlay = document.getElementById('btn-lb-play');
const btnConfirmExit = document.getElementById('btn-confirm-exit');
const exitModalDesc = document.getElementById('exit-modal-desc');
const exitModalActions = document.getElementById('exit-modal-actions');

const PROFILE_STORAGE_KEY = 'star_orbit_defense_profile_v1';
function loadPlayerNickname() {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p.nickname) return p.nickname;
    }
  } catch { /* ignore */ }
  return '星轨指挥官';
}
function savePlayerNickname(name) {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify({ nickname: name || '星轨指挥官' }));
  } catch { /* ignore */ }
}

const wavePreviewList = document.getElementById('wave-preview-list');
const btnSkillIon = document.getElementById('btn-skill-ion');
const btnSkillOverdrive = document.getElementById('btn-skill-overdrive');
const cdIon = document.getElementById('cd-ion');
const cdOverdrive = document.getElementById('cd-overdrive');
const btnBpSave = document.getElementById('btn-bp-save');
const btnBpLoad = document.getElementById('btn-bp-load');
const btnHudCommander = document.getElementById('btn-hud-commander');
const hudCmdAvatar = document.getElementById('hud-cmd-avatar');
const hudCmdName = document.getElementById('hud-cmd-name');

// 战前指挥官选择 / 背景故事 / 新手引导元素
const onboardingScreen = document.getElementById('onboarding-screen');
const obBg = document.getElementById('ob-bg');
const obSteps = document.querySelectorAll('.ob-step');
const obPane1 = document.getElementById('ob-pane-1');
const obPane2 = document.getElementById('ob-pane-2');
const obPane3 = document.getElementById('ob-pane-3');
const cmdGrid = document.getElementById('cmd-grid');
const storyCmdImg = document.getElementById('story-cmd-img');
const storyCmdCodename = document.getElementById('story-cmd-codename');
const storyCmdQuote = document.getElementById('story-cmd-quote');
const storyCmdTrait = document.getElementById('story-cmd-trait');
const btnObSkip = document.getElementById('btn-ob-skip');
const btnObBackStart = document.getElementById('btn-ob-back-start');
const btnObToStory = document.getElementById('btn-ob-to-story');
const btnObBackCmd = document.getElementById('btn-ob-back-cmd');
const btnObToGuide = document.getElementById('btn-ob-to-guide');
const btnObBackStory = document.getElementById('btn-ob-back-story');
const btnObLaunch = document.getElementById('btn-ob-launch');

const bossBar = document.getElementById('boss-bar');
const bossName = document.getElementById('boss-name');
const bossHpText = document.getElementById('boss-hp-text');
const bossHpFill = document.getElementById('boss-hp-fill');

const towerCardsContainer = document.getElementById('tower-cards');
const popover = document.getElementById('tower-popover');
const popName = document.getElementById('pop-name');
const popLevel = document.getElementById('pop-level');
const popBoost = document.getElementById('pop-boost');
const popStats = document.getElementById('pop-stats');
const popTargetModes = document.getElementById('pop-target-modes');
const popCombatStats = document.getElementById('pop-combat-stats');
const popPassive = document.getElementById('pop-passive');
const popActions = document.getElementById('pop-actions');
const popClose = document.getElementById('pop-close');

const toastContainer = document.getElementById('toast-container');
const pauseOverlay = document.getElementById('pause-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');
const goWave = document.getElementById('go-wave');
const goScore = document.getElementById('go-score');
const goKills = document.getElementById('go-kills');
const goBestWave = document.getElementById('go-best-wave');
const goMvp = document.getElementById('go-mvp');

function setupCanvasDPR() {
  const logicalW = GRID_CONFIG.cols * GRID_CONFIG.cellSize;
  const logicalH = GRID_CONFIG.rows * GRID_CONFIG.cellSize;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = logicalW * dpr;
  canvas.height = logicalH * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
setupCanvasDPR();

const cardMap = new Map();
function buildTowerDock() {
  towerCardsContainer.innerHTML = '';
  for (const type of TOWER_ORDER) {
    const cfg = TOWER_CONFIG[type];
    const card = document.createElement('button');
    card.className = 'tower-card';
    card.dataset.type = type;
    card.title = `${cfg.name} - ${cfg.description}`;
    card.innerHTML = `
      <span class="hotkey-badge">${cfg.hotkey}</span>
      <div class="tower-icon"><img src="./assets/sprites/${type}.png" alt="${cfg.name}" width="34" height="34" style="object-fit:contain;" /></div>
      <div class="tower-info">
        <div class="tower-title-row">
          <span class="tower-name">${cfg.name}</span>
          <span class="tower-cost">${cfg.cost}G</span>
        </div>
        <div class="tower-role">${cfg.role}</div>
      </div>
    `;
    card.addEventListener('click', () => {
      const nextType = engine.selectedBuildType === type ? null : type;
      engine.setBuildType(nextType);
    });
    towerCardsContainer.appendChild(card);
    cardMap.set(type, card);
  }
}

function showToast(message, level = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${level}`;
  el.textContent = message;
  toastContainer.appendChild(el);
  while (toastContainer.children.length > 3) {
    toastContainer.firstChild.remove();
  }
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 2400);
}

let lastPreviewWaveNum = -1;
function renderWavePreview(preview) {
  if (!preview || preview.waveNumber === lastPreviewWaveNum) return;
  lastPreviewWaveNum = preview.waveNumber;

  wavePreviewList.innerHTML = '';
  for (const item of preview.summary) {
    const isBoss = item.type === 'boss' || item.type === 'airboss';
    const chip = document.createElement('span');
    chip.className = `preview-chip${isBoss ? ' boss' : ''}`;

    let tagHtml = '';
    if (isBoss) tagHtml = '<span class="chip-tag boss-tag">BOSS</span>';
    else if (item.cfg.flying) tagHtml = '<span class="chip-tag air">飞行</span>';
    else if (item.cfg.armor > 0) tagHtml = '<span class="chip-tag">高甲</span>';

    chip.innerHTML = `
      <img src="./assets/sprites/${item.type}.png" alt="${item.cfg.name}" />
      <span>${item.cfg.name}</span>
      <span class="chip-count">×${item.count}</span>
      ${tagHtml}
    `;
    wavePreviewList.appendChild(chip);
  }
}

let lastPopoverKey = '';

function updateTowerPopover(snap) {
  const tower = snap.selectedTower;
  if (!tower || snap.phase === 'gameover') {
    popover.classList.add('hidden');
    lastPopoverKey = '';
    return;
  }

  // 若选中的塔、等级、索敌模式、士气状态、金币均未变化，仅刷新实时战绩数字
  const moraleBucket = Math.round((tower.morale ?? 78) / 5);
  const strikeFlag = tower.strikeTimer > 0 ? 1 : 0;
  const praiseCd = Math.ceil(tower.praiseCooldown || 0);
  const fusions = engine.getAvailableFusions(tower);
  const popKey = `${tower.id}:${tower.type}:${tower.level}:${tower.fusionId || ''}:${tower.targetMode || 'first'}:${snap.gold}:${moraleBucket}:${strikeFlag}:${praiseCd}:${tower.hasRivalry ? 1 : 0}:${fusions.length}`;
  if (popKey === lastPopoverKey && !popover.classList.contains('hidden')) {
    if (tower.type !== 'wall') {
      popCombatStats.innerHTML = `
        <span>累计伤害 <strong>${Math.round(tower.totalDamage)}</strong></span>
        <span>击杀 <strong>${tower.kills}</strong></span>
      `;
    }
    return;
  }
  lastPopoverKey = popKey;

  const cfg = TOWER_CONFIG[tower.type];
  const stats = cfg.levels[tower.level - 1];
  const refund = Math.floor(tower.totalInvested * INITIAL_STATE.sellRefundRate);
  const effRange = engine.getTowerEffectiveRange(tower).toFixed(1);

  popName.textContent = tower.fusionName || cfg.name;
  popName.style.color = tower.fusionId ? '#FFD54F' : cfg.color;
  popLevel.textContent = tower.type === 'wall' ? '墙体' : (tower.fusionId ? '★ 违禁融合' : `LV.${tower.level}`);
  popBoost.classList.toggle('hidden', !tower.isBoosted);

  if (tower.type === 'wall') {
    popStats.innerHTML = `
      <div>定位<strong>阻挡改道</strong></div>
      <div>改造<strong>保留差价</strong></div>
    `;
    popMorale.classList.add('hidden');
    popTargetModes.classList.add('hidden');
    popCombatStats.classList.add('hidden');
    popPassive.classList.add('hidden');
  } else {
    if (tower.type === 'tesla') {
      popStats.innerHTML = `
        <div>伤害<strong>${stats.damage}</strong></div>
        <div>射程<strong>${effRange} 格</strong></div>
        <div>连锁<strong>${stats.chainCount} 目标</strong></div>
        <div>减速<strong>${Math.round((1 - stats.slowFactor) * 100)}%</strong></div>
      `;
    } else if (tower.type === 'missile') {
      popStats.innerHTML = `
        <div>伤害<strong>${stats.damage}</strong></div>
        <div>射程<strong>${effRange} 格</strong></div>
        <div>溅射<strong>${stats.splashRadius} 格</strong></div>
        <div>特性<strong>破甲AOE</strong></div>
      `;
    } else if (tower.type === 'laser') {
      popStats.innerHTML = `
        <div>基础DPS<strong>${stats.damage}</strong></div>
        <div>射程<strong>${effRange} 格</strong></div>
        <div>增幅<strong>${stats.maxRampMultiplier}x</strong></div>
        <div>特性<strong>无视护甲</strong></div>
      `;
    } else if (tower.type === 'cryo') {
      popStats.innerHTML = `
        <div>霜爆伤<strong>${stats.damage}</strong></div>
        <div>射程<strong>${effRange} 格</strong></div>
        <div>减速<strong>${Math.round((1 - stats.slowFactor) * 100)}%</strong></div>
        <div>冻结<strong>${stats.freezeDuration > 0 ? `${stats.freezeDuration}s` : 'Lv.2解锁'}</strong></div>
      `;
    } else {
      const airLabel = tower.fusionId === 'aa_gatling'
        ? '<strong style="color:#00F0FF">全空域防空</strong>'
        : '<strong style="color:#FF8FA8">仅对地</strong>';
      popStats.innerHTML = `
        <div>伤害<strong>${stats.damage}</strong></div>
        <div>射程<strong>${effRange} 格</strong></div>
        <div>射速<strong>${engine.getTowerEffectiveFireRate(tower).toFixed(1)}/s</strong></div>
        <div>对空${airLabel}</div>
      `;
    }

    // 自我意识炮塔士气栏与安抚交互（画大饼 / 发奖金）
    const morale = Math.round(tower.morale ?? 78);
    const moodText = tower.strikeTimer > 0
      ? '罢工抗议中!'
      : (tower.overclockTimer > 0 ? '奖金超频 +25%' : (morale >= 85 ? '亢奋 +18%' : (morale < 35 ? '摸鱼不满 -18%' : '正常值班')));
    const moodColor = tower.strikeTimer > 0 ? '#FF3366' : (morale >= 85 || tower.overclockTimer > 0 ? '#FFD54F' : (morale < 35 ? '#FF9E44' : '#00E676'));
    const pCd = Math.ceil(tower.praiseCooldown || 0);
    const rivalryTag = tower.hasRivalry ? ' · ⚡冰火联动+15%' : '';

    popMorale.classList.remove('hidden');
    popMorale.innerHTML = `
      <div class="morale-top">
        <span style="color:${moodColor}">${moodText}${rivalryTag}</span>
        <span>士气 ${morale}%</span>
      </div>
      <div class="morale-bar-track">
        <div class="morale-bar-fill" style="width:${morale}%;background:${moodColor};"></div>
      </div>
      <div class="morale-btns">
        <button type="button" class="morale-act-btn" id="btn-pop-praise" ${pCd > 0 ? 'disabled' : ''}>${pCd > 0 ? `画大饼 (${pCd}s)` : '画大饼 (免费)'}</button>
        <button type="button" class="morale-act-btn bonus" id="btn-pop-bonus" ${snap.gold < 20 ? 'disabled' : ''}>发奖金 (20G)</button>
      </div>
    `;
    popMorale.querySelector('#btn-pop-praise')?.addEventListener('click', () => engine.praiseTower(tower));
    popMorale.querySelector('#btn-pop-bonus')?.addEventListener('click', () => engine.bonusTower(tower));

    // 索敌模式切换（仅对地塔隐藏“防空优先”；圆梦防空机枪已解锁防空！）
    const availableModes = (cfg.canHitAir === false && tower.fusionId !== 'aa_gatling')
      ? TARGET_MODES.filter((m) => m.id !== 'air')
      : TARGET_MODES;
    popTargetModes.classList.remove('hidden');
    popTargetModes.style.gridTemplateColumns = `repeat(${availableModes.length}, 1fr)`;
    popTargetModes.innerHTML = '';
    for (const m of availableModes) {
      const mb = document.createElement('button');
      mb.className = `mode-btn${(tower.targetMode || 'first') === m.id ? ' active' : ''}`;
      mb.textContent = m.label;
      mb.addEventListener('click', () => engine.setTowerTargetMode(tower, m.id));
      popTargetModes.appendChild(mb);
    }

    // 单塔战绩统计
    popCombatStats.classList.remove('hidden');
    popCombatStats.innerHTML = `
      <span>累计伤害 <strong>${Math.round(tower.totalDamage)}</strong></span>
      <span>击杀 <strong>${tower.kills}</strong></span>
    `;

    // Lv.3 满级被动提示
    if (cfg.lv3Passive) {
      popPassive.classList.remove('hidden');
      popPassive.textContent = tower.level === 3
        ? `★ 已觉醒：${cfg.lv3Passive}`
        : `Lv.3 解锁：${cfg.lv3Passive}`;
    } else {
      popPassive.classList.add('hidden');
    }
  }

  popActions.innerHTML = '';
  if (tower.type === 'wall') {
    const title = document.createElement('div');
    title.className = 'pop-convert-title';
    title.textContent = '原地改造为攻击塔：';
    popActions.appendChild(title);

    const grid = document.createElement('div');
    grid.className = 'pop-convert-grid';
    for (const targetType of ['gatling', 'tesla', 'missile', 'laser', 'cryo']) {
      const tCfg = TOWER_CONFIG[targetType];
      const diff = tCfg.cost - TOWER_CONFIG.wall.cost;
      const btn = document.createElement('button');
      btn.className = 'pop-btn';
      btn.disabled = snap.gold < diff;
      btn.innerHTML = `<span style="color:${tCfg.color}">${tCfg.shortName}</span><span class="amber">${diff}G</span>`;
      btn.addEventListener('click', () => engine.convertWall(tower, targetType));
      grid.appendChild(btn);
    }
    popActions.appendChild(grid);
  } else if (tower.level < cfg.maxLevel) {
    const upCost = stats.upgradeCost;
    const upBtn = document.createElement('button');
    upBtn.className = 'pop-btn upgrade';
    upBtn.disabled = snap.gold < upCost;
    upBtn.innerHTML = `<span>升级至 LV.${tower.level + 1} (U)</span><span class="amber">${upCost}G</span>`;
    upBtn.addEventListener('click', () => engine.upgradeTower(tower));
    popActions.appendChild(upBtn);
  } else {
    // 满级塔可检测相邻 Lv.3 搭档进行「黑市违禁融合」
    for (const f of fusions) {
      const fBtn = document.createElement('button');
      fBtn.className = 'pop-btn fusion';
      fBtn.disabled = snap.gold < f.recipe.cost;
      fBtn.title = f.recipe.desc;
      fBtn.innerHTML = `<span>⚡ 违禁融合 → ${f.recipe.name}</span><span class="amber">${f.recipe.cost}G</span>`;
      fBtn.addEventListener('click', () => engine.fuseTowers(tower, f.partner.id, f.recipe.id));
      popActions.appendChild(fBtn);
    }
    const maxBtn = document.createElement('button');
    maxBtn.className = 'pop-btn';
    maxBtn.disabled = true;
    maxBtn.innerHTML = tower.fusionId
      ? `<span>违禁融合体已觉醒</span><span class="amber">FUSED</span>`
      : `<span>已满级觉醒（相邻满级塔可融合）</span><span class="cyan">MAX</span>`;
    popActions.appendChild(maxBtn);
  }

  const sellBtn = document.createElement('button');
  sellBtn.className = 'pop-btn sell';
  sellBtn.innerHTML = `<span>出售回收 70% (S)</span><span>+${refund}G</span>`;
  sellBtn.addEventListener('click', () => engine.sellTower(tower));
  popActions.appendChild(sellBtn);

  popover.classList.remove('hidden');
  const rect = canvas.getBoundingClientRect();
  const scaleX = rect.width / (GRID_CONFIG.cols * GRID_CONFIG.cellSize);
  const scaleY = rect.height / (GRID_CONFIG.rows * GRID_CONFIG.cellSize);
  const towerPxX = (tower.col + 0.5) * GRID_CONFIG.cellSize * scaleX;
  const towerPxY = (tower.row + 0.5) * GRID_CONFIG.cellSize * scaleY;

  const popW = 232;
  const popH = popover.offsetHeight || 240;
  let left = towerPxX + 34;
  if (left + popW > rect.width - 8) left = towerPxX - popW - 34;
  left = Math.max(8, Math.min(rect.width - popW - 8, left));
  let top = towerPxY - popH * 0.45;
  top = Math.max(8, Math.min(rect.height - popH - 8, top));

  popover.style.left = `${left}px`;
  popover.style.top = `${top}px`;
}

function syncUI(snap) {
  elWave.textContent = snap.wave;
  elLives.textContent = snap.lives;
  elGold.textContent = `${snap.gold}G`;
  elPath.textContent = `${snap.pathLength} 格`;
  elScore.textContent = snap.score;
  elBestWave.textContent = snap.records.bestWave;
  elBestScore.textContent = snap.records.bestScore;
  if (startBestWave) startBestWave.textContent = snap.records.bestWave;
  if (startBestScore) startBestScore.textContent = snap.records.bestScore;
  const activePreset = MAP_PRESETS[snap.mapId];
  if (activePreset && mapDropdownLabel) {
    mapDropdownLabel.textContent = `地图: ${activePreset.name}`;
  }
  mapOptionBtns.forEach((opt) => opt.classList.toggle('active', opt.dataset.map === snap.mapId));
  startMapPills.forEach((p) => p.classList.toggle('active', p.dataset.map === snap.mapId));
  startDiffPills.forEach((p) => p.classList.toggle('active', p.dataset.diff === snap.difficulty?.id));
  if (diffDropdownLabel && snap.difficulty) {
    diffDropdownLabel.textContent = `难度: ${snap.difficulty.name}`;
  }
  diffOptionBtns.forEach((opt) => opt.classList.toggle('active', opt.dataset.diff === snap.difficulty?.id));

  // 更新 5 张地图通关星级勋章
  document.querySelectorAll('[data-star-map]').forEach((el) => {
    const stars = snap.mapStars?.[el.dataset.starMap] || 0;
    el.textContent = stars > 0 ? '★'.repeat(stars) : '';
  });

  if (btnUndo) btnUndo.disabled = !snap.canUndo;
  if (btnHeatmap) btnHeatmap.classList.toggle('active', Boolean(snap.showHeatmap));

  // 随机战场事件横幅
  if (eventBanner) {
    if (snap.activeBattleEvent && snap.phase === 'combat') {
      eventBanner.textContent = `⚡ 战场事件「${snap.activeBattleEvent.name}」· ${snap.activeBattleEvent.desc}`;
      eventBanner.classList.remove('hidden');
    } else {
      eventBanner.classList.add('hidden');
    }
  }

  // BOSS 生死豪赌 5 秒倒计时横幅
  if (gambleBanner) {
    if (snap.activeBossGamble && snap.phase === 'combat') {
      gambleBanner.textContent = `🎲 BOSS 生死豪赌倒计时：撑住 ${snap.activeBossGamble.timer.toFixed(1)}s 即赢 +${snap.activeBossGamble.rewardGold}G 与额外芯片！`;
      gambleBanner.classList.remove('hidden');
    } else {
      gambleBanner.classList.add('hidden');
    }
  }

  // 奇想系统 B：敌军全息谈判弹窗
  if (negOverlay) {
    const neg = snap.activeNegotiation;
    if (neg && snap.phase !== 'gameover') {
      negAvatar.src = `./assets/sprites/${neg.speakerType}.png`;
      negBadge.textContent = neg.badge;
      negSpeaker.textContent = neg.speakerName;
      negMessage.textContent = neg.message;
      btnNegAccept.textContent = neg.acceptLabel;
      btnNegReject.textContent = neg.rejectLabel;
      btnNegAccept.disabled = Boolean(neg.cost && snap.gold < neg.cost);
      negOverlay.classList.remove('hidden');
    } else {
      negOverlay.classList.add('hidden');
    }
  }

  // Roguelike 战区芯片三选一弹窗
  if (chipOverlay && chipCards) {
    if (snap.pendingChipChoices && snap.pendingChipChoices.length > 0 && snap.phase !== 'gameover') {
      if (chipOverlay.classList.contains('hidden')) {
        chipCards.innerHTML = '';
        for (const chip of snap.pendingChipChoices) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'chip-card';
          btn.innerHTML = `
            <img src="./assets/ui/chip-${chip.id}.png" alt="${chip.name}" class="chip-icon-art" />
            <span class="chip-card-tag" style="color:${chip.color}">${chip.tag}</span>
            <div class="chip-card-name" style="color:${chip.color}">${chip.name}</div>
            <div class="chip-card-desc">${chip.desc}</div>
          `;
          btn.addEventListener('click', () => engine.selectChip(chip.id));
          chipCards.appendChild(btn);
        }
        chipOverlay.classList.remove('hidden');
      }
    } else {
      chipOverlay.classList.add('hidden');
    }
  }

  if (snap.phase === 'prep') {
    btnWave.disabled = false;
    const nextW = snap.wave + 1;
    btnWaveLabel.textContent = nextW % 5 === 0 ? `迎接第 ${nextW} 波 (BOSS)` : `开始第 ${nextW} 波`;
  } else if (snap.phase === 'combat') {
    btnWave.disabled = true;
    btnWaveLabel.textContent = `第 ${snap.wave} 波战斗中...`;
  } else {
    btnWave.disabled = true;
    btnWaveLabel.textContent = '防线已失守';
  }

  btnAuto.textContent = snap.autoWave ? '自动: 开' : '自动: 关';
  btnAuto.classList.toggle('active', snap.autoWave);

  btnSpeed.textContent = `${snap.speedMultiplier}x`;
  btnSpeed.classList.toggle('active', snap.speedMultiplier > 1);

  btnPause.textContent = snap.isPaused ? '继续' : '暂停';
  btnPause.classList.toggle('active', snap.isPaused);
  pauseOverlay.classList.toggle('hidden', !snap.isPaused || snap.phase === 'gameover');

  btnMute.textContent = snap.muted ? '音效: 关' : '音效: 开';
  btnMute.classList.toggle('active', snap.muted);
  if (startBtnMute) startBtnMute.textContent = snap.muted ? '音效: 关' : '音效: 开';

  // 下波预告
  renderWavePreview(snap.nextWavePreview);

  // 指挥官技能冷却状态
  const ionCd = Math.ceil(snap.skillCooldowns.ionCannon);
  btnSkillIon.disabled = ionCd > 0 || snap.phase === 'gameover';
  btnSkillIon.classList.toggle('active', snap.activeSkillMode === 'ionCannon');
  cdIon.textContent = ionCd > 0 ? `${ionCd}s` : (snap.activeSkillMode === 'ionCannon' ? '瞄准中' : '就绪');

  const odCd = Math.ceil(snap.skillCooldowns.overdrive);
  btnSkillOverdrive.disabled = odCd > 0 || snap.phase === 'gameover';
  btnSkillOverdrive.classList.toggle('active', snap.overdriveTimer > 0);
  cdOverdrive.textContent = snap.overdriveTimer > 0
    ? `超频 ${snap.overdriveTimer.toFixed(1)}s`
    : (odCd > 0 ? `${odCd}s` : '就绪');

  // 顶部巨型 BOSS 血条
  if (snap.activeBosses && snap.activeBosses.length > 0 && snap.phase !== 'gameover') {
    const boss = snap.activeBosses[0];
    bossName.textContent = `${boss.flying ? '✈ ' : '☠ '}${boss.name}`;
    bossHpText.textContent = `${boss.hp} / ${boss.maxHp}`;
    bossHpFill.style.width = `${Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100))}%`;
    bossBar.classList.remove('hidden');
  } else {
    bossBar.classList.add('hidden');
  }

  for (const [type, card] of cardMap.entries()) {
    const cost = engine.getTowerCost(type);
    const costEl = card.querySelector('.tower-cost');
    if (costEl) costEl.textContent = `${cost}G`;
    card.classList.toggle('active', snap.selectedBuildType === type);
    card.classList.toggle('unaffordable', snap.gold < cost);
  }

  if (snap.commander && hudCmdAvatar && hudCmdName) {
    hudCmdAvatar.src = snap.commander.portrait;
    hudCmdName.textContent = snap.commander.name;
    btnHudCommander.title = `${snap.commander.codename} · ${snap.commander.traitName}（点击切换指挥官/查看引导）`;
  }

  updateTowerPopover(snap);

  if (snap.phase === 'victory') {
    const stars = snap.lastVictoryStars || 3;
    vicStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    vicDiff.textContent = snap.difficulty?.name || '标准';
    vicScore.textContent = snap.score;
    vicLives.textContent = snap.lives;
    vicKills.textContent = snap.kills;
    if (snap.mvpTower && snap.mvpTower.totalDamage > 0) {
      const mCfg = TOWER_CONFIG[snap.mvpTower.type];
      vicMvp.textContent = `★ 全场 MVP：${mCfg.name} (LV.${snap.mvpTower.level}) · 输出 ${Math.round(snap.mvpTower.totalDamage)} · 击杀 ${snap.mvpTower.kills}`;
      vicMvp.classList.remove('hidden');
    } else {
      vicMvp.classList.add('hidden');
    }
    victoryOverlay.classList.remove('hidden');
  } else {
    victoryOverlay.classList.add('hidden');
  }

  if (snap.phase === 'gameover') {
    goWave.textContent = snap.wave;
    goScore.textContent = snap.score;
    goKills.textContent = snap.kills;
    goBestWave.textContent = snap.records.bestWave;
    if (snap.mvpTower && snap.mvpTower.totalDamage > 0) {
      const mCfg = TOWER_CONFIG[snap.mvpTower.type];
      goMvp.textContent = `★ 全场 MVP：${mCfg.name} (LV.${snap.mvpTower.level}) · 输出 ${Math.round(snap.mvpTower.totalDamage)} · 击杀 ${snap.mvpTower.kills}`;
      goMvp.classList.remove('hidden');
    } else {
      goMvp.classList.add('hidden');
    }
    gameoverOverlay.classList.remove('hidden');
  } else {
    gameoverOverlay.classList.add('hidden');
  }
}

const engine = new GameEngine(canvas, {
  onStateChange: syncUI,
  onToast: showToast,
});

buildTowerDock();
syncUI(engine.getSnapshot());
engine.start();

// 启动界面资产加载进度条动画
function pollPreloadProgress() {
  if (!startLoaderFill || !startLoaderText) return;
  const pct = Math.min(100, Math.round((engine.assets.loadedCount / Math.max(1, engine.assets.totalCount)) * 100));
  startLoaderFill.style.width = `${Math.max(18, pct)}%`;
  if (pct >= 100) {
    startLoaderText.textContent = '星轨防线战术网络已就绪 · SYSTEM ONLINE (100%)';
  } else {
    startLoaderText.textContent = `正在连接星轨防线网络... ${pct}%`;
    requestAnimationFrame(pollPreloadProgress);
  }
}
pollPreloadProgress();

// 战前 3 步引导流程：指挥官选择 -> 背景故事 -> 新手引导
let selectedCommanderId = engine.commanderId || 'aria';
let currentObStep = 1;

function renderCommanderCards() {
  cmdGrid.innerHTML = '';
  for (const cmd of COMMANDERS) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `cmd-card${cmd.id === selectedCommanderId ? ' active' : ''}`;
    card.innerHTML = `
      <div class="cmd-portrait-wrap">
        <img src="${cmd.portrait}" alt="${cmd.name}" />
        <span class="cmd-role-tag">${cmd.role}</span>
      </div>
      <div class="cmd-body">
        <div class="cmd-name">${cmd.name}</div>
        <div class="cmd-code">${cmd.codename}</div>
        <div class="cmd-trait">
          <strong>★ ${cmd.traitName}</strong>
          ${cmd.traitDesc}
        </div>
      </div>
    `;
    card.addEventListener('click', () => {
      selectedCommanderId = cmd.id;
      engine.setCommander(cmd.id);
      engine.sound.playBuild();
      updateOnboardingCommanderVisuals();
      renderCommanderCards();
    });
    cmdGrid.appendChild(card);
  }
}

function updateOnboardingCommanderVisuals() {
  const cmd = COMMANDERS.find((c) => c.id === selectedCommanderId) || COMMANDERS[0];
  obBg.style.backgroundImage = `url('${cmd.portrait}')`;
  storyCmdImg.src = cmd.portrait;
  storyCmdCodename.textContent = cmd.codename;
  storyCmdQuote.textContent = cmd.quote;
  storyCmdTrait.textContent = `专属被动 · ${cmd.traitName}：${cmd.traitDesc}`;
}

function setOnboardingStep(step) {
  currentObStep = step;
  obPane1.classList.toggle('hidden', step !== 1);
  obPane2.classList.toggle('hidden', step !== 2);
  obPane3.classList.toggle('hidden', step !== 3);
  obSteps.forEach((el) => {
    const s = Number(el.dataset.step);
    el.classList.toggle('active', s === step);
    el.classList.toggle('done', s < step);
  });
}

function openOnboardingFlow(startStep = 1) {
  selectedCommanderId = engine.commanderId || 'aria';
  renderCommanderCards();
  updateOnboardingCommanderVisuals();
  setOnboardingStep(startStep);
  if (startScreen) startScreen.classList.add('hidden');
  onboardingScreen.classList.remove('hidden');
}

function launchIntoBattlefield() {
  engine.setCommander(selectedCommanderId);
  onboardingScreen.classList.add('hidden');
  if (startScreen) startScreen.classList.add('hidden');
  engine.sound.startBgm();
  engine.sound.playWaveStart(false);
  if (engine.isPaused) engine.togglePause();
  const cmd = engine.getCommander();
  showToast(`指挥官「${cmd.name}」已就位（${cmd.traitName}生效中）！`, 'success');
}

function enterGameFromStartScreen() {
  if (!startScreen || startScreen.classList.contains('hidden')) return;
  engine.sound.startBgm();
  engine.sound.playBuild();
  openOnboardingFlow(1);
}

btnObBackStart.addEventListener('click', () => {
  onboardingScreen.classList.add('hidden');
  if (startScreen) startScreen.classList.remove('hidden');
});
btnObToStory.addEventListener('click', () => {
  engine.sound.playBuild();
  updateOnboardingCommanderVisuals();
  setOnboardingStep(2);
});
btnObBackCmd.addEventListener('click', () => {
  engine.sound.playBuild();
  setOnboardingStep(1);
});
btnObToGuide.addEventListener('click', () => {
  engine.sound.playBuild();
  setOnboardingStep(3);
});
btnObBackStory.addEventListener('click', () => {
  engine.sound.playBuild();
  setOnboardingStep(2);
});
btnObLaunch.addEventListener('click', launchIntoBattlefield);
btnObSkip.addEventListener('click', launchIntoBattlefield);

btnHudCommander.addEventListener('click', () => {
  if (engine.phase === 'combat' && !engine.isPaused) engine.togglePause();
  openOnboardingFlow(1);
});

function returnToStartScreen() {
  if (!startScreen) return;
  if (engine.phase === 'combat' && !engine.isPaused) {
    engine.togglePause();
  }
  startScreen.classList.remove('hidden');
}

btnEnterGame.addEventListener('click', enterGameFromStartScreen);
startBtnMute.addEventListener('click', () => {
  engine.sound.setMuted(!engine.sound.muted);
  engine.emitState();
});
startMapPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    lastPreviewWaveNum = -1;
    engine.setMap(pill.dataset.map);
  });
});
btnHome.addEventListener('click', returnToStartScreen);
btnBrandHome.addEventListener('click', returnToStartScreen);
btnPauseHome.addEventListener('click', returnToStartScreen);
btnGameOverHome.addEventListener('click', () => {
  lastPreviewWaveNum = -1;
  engine.reset();
  returnToStartScreen();
});

// 启动界面三模块：设置 / 好友排行 / 退出
const RIVAL_FRIENDS = [
  { name: '凌云舰长', wave: 18, score: 21450 },
  { name: '零度防线', wave: 15, score: 16820 },
  { name: '幽影狙击手', wave: 12, score: 12490 },
  { name: '轨道工程师', wave: 9, score: 8650 },
  { name: '星海新兵', wave: 5, score: 3420 },
];

function closeAllStartModals() {
  modalSettings.classList.add('hidden');
  modalLeaderboard.classList.add('hidden');
  modalExit.classList.add('hidden');
  if (modalMedals) modalMedals.classList.add('hidden');
}

function renderMedals() {
  if (!medalsGrid) return;
  medalsGrid.innerHTML = '';
  for (const a of ACHIEVEMENTS) {
    const unlocked = engine.unlockedAchievements.has(a.id);
    const card = document.createElement('div');
    card.className = `medal-card${unlocked ? ' unlocked' : ''}`;
    card.innerHTML = `
      <div class="medal-icon-wrap">
        <img src="./assets/ui/medal-${a.id}.png" alt="${a.name}" class="medal-3d-art" />
      </div>
      <div>
        <div class="medal-name">${a.name}<span class="medal-title-tag">${unlocked ? `「${a.title}」` : '未解锁'}</span></div>
        <div class="medal-desc">${a.desc}</div>
      </div>
    `;
    medalsGrid.appendChild(card);
  }
}

function syncSettingsModal() {
  setNicknameInput.value = loadPlayerNickname();
  const volPct = Math.round(engine.sound.volume * 100);
  setVolumeInput.value = String(volPct);
  setVolumeVal.textContent = `${volPct}%`;
  const bgmPct = Math.round(engine.sound.bgmVolume * 100);
  setBgmVolumeInput.value = String(bgmPct);
  setBgmVal.textContent = `${bgmPct}%`;
  setMuteToggle.textContent = engine.sound.muted ? '音效: 关' : '音效: 开';
  setMuteToggle.classList.toggle('active', engine.sound.muted);
  setBgmToggle.textContent = engine.sound.bgmMuted ? 'BGM: 关' : 'BGM: 开';
  setBgmToggle.classList.toggle('active', engine.sound.bgmMuted);
  setAutoToggle.textContent = engine.autoWave ? '自动连波: 开' : '自动连波: 关';
  setAutoToggle.classList.toggle('active', engine.autoWave);
}

function renderLeaderboard() {
  const myName = loadPlayerNickname();
  const entries = [
    ...RIVAL_FRIENDS.map((f) => ({ ...f, isMe: false })),
    { name: myName, wave: engine.records.bestWave, score: engine.records.bestScore, isMe: true },
  ].sort((a, b) => b.score - a.score || b.wave - a.wave);

  lbList.innerHTML = '';
  entries.forEach((item, idx) => {
    const rank = idx + 1;
    const rankClass = rank === 1 ? 'top1' : rank === 2 ? 'top2' : rank === 3 ? 'top3' : '';
    const row = document.createElement('div');
    row.className = `lb-row${item.isMe ? ' me' : ''}`;
    row.innerHTML = `
      <div class="lb-rank ${rankClass}">#${rank}</div>
      <div class="lb-name">${item.name}${item.isMe ? '<span class="lb-me-badge">我</span>' : ''}</div>
      <div class="lb-wave">${item.wave} 波</div>
      <div class="lb-score">${item.score.toLocaleString()} 分</div>
    `;
    lbList.appendChild(row);
  });
}

btnStartSettings.addEventListener('click', () => {
  engine.sound.playBuild();
  closeAllStartModals();
  syncSettingsModal();
  modalSettings.classList.remove('hidden');
});

btnStartFriends.addEventListener('click', () => {
  engine.sound.playBuild();
  closeAllStartModals();
  renderLeaderboard();
  modalLeaderboard.classList.remove('hidden');
});

btnStartMedals?.addEventListener('click', () => {
  engine.sound.playBuild();
  closeAllStartModals();
  renderMedals();
  modalMedals.classList.remove('hidden');
});

btnStartExit.addEventListener('click', () => {
  engine.sound.playBuild();
  closeAllStartModals();
  exitModalDesc.textContent = '确认断开星轨防线指挥链路并退出当前终端吗？你的最高纪录与迷宫蓝图已自动保存在本地。';
  exitModalActions.innerHTML = `
    <button class="btn btn-ghost" data-close-modal="modal-exit">继续留守</button>
    <button id="btn-confirm-exit-dyn" class="btn btn-danger-ghost">确认退出</button>
  `;
  exitModalActions.querySelector('[data-close-modal]')?.addEventListener('click', closeAllStartModals);
  exitModalActions.querySelector('#btn-confirm-exit-dyn')?.addEventListener('click', handleConfirmExit);
  modalExit.classList.remove('hidden');
});

function handleConfirmExit() {
  engine.sound.playSell();
  window.close();
  // 浏览器不允许脚本关闭非脚本打开的标签页时，展示优雅的断开待机态
  exitModalDesc.textContent = '星轨指挥链路已安全断开，你现在可以安全关闭当前浏览器标签页，或点击下方按钮重新接入。';
  exitModalActions.innerHTML = `<button class="btn btn-primary" id="btn-reconnect-exit">重新连接指挥中心</button>`;
  exitModalActions.querySelector('#btn-reconnect-exit')?.addEventListener('click', () => {
    engine.sound.playUpgrade();
    closeAllStartModals();
  });
}

btnConfirmExit?.addEventListener('click', handleConfirmExit);

document.querySelectorAll('[data-close-modal]').forEach((btn) => {
  btn.addEventListener('click', closeAllStartModals);
});

[modalSettings, modalLeaderboard, modalExit, modalMedals].forEach((backdrop) => {
  backdrop?.addEventListener('click', (e) => {
    if (e.target === backdrop) closeAllStartModals();
  });
});

setNicknameInput.addEventListener('input', (e) => {
  savePlayerNickname(e.target.value.trim());
});

setVolumeInput.addEventListener('input', (e) => {
  const val = Number(e.target.value) / 100;
  setVolumeVal.textContent = `${e.target.value}%`;
  engine.sound.setVolume(val);
});

setBgmVolumeInput.addEventListener('input', (e) => {
  const val = Number(e.target.value) / 100;
  setBgmVal.textContent = `${e.target.value}%`;
  engine.sound.startBgm();
  engine.sound.setBgmVolume(val);
});

setBgmToggle.addEventListener('click', () => {
  engine.sound.startBgm();
  engine.sound.setBgmMuted(!engine.sound.bgmMuted);
  engine.emitState();
  syncSettingsModal();
});

// 难度切换
startDiffPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    engine.setDifficulty(pill.dataset.diff);
    engine.sound.playBuild();
  });
});

// 胜利弹窗交互
btnVictoryEndless.addEventListener('click', () => engine.continueEndless());
btnVictoryHome.addEventListener('click', () => {
  engine.continueEndless();
  returnToStartScreen();
});

// 撤销建造 / 火力热力图 / 一键回收路障 / 敌军谈判抉择
btnUndo.addEventListener('click', () => engine.undoLastBuild());
btnHeatmap?.addEventListener('click', () => engine.toggleHeatmap());
btnClearWalls?.addEventListener('click', () => engine.clearAllWalls());
btnNegAccept?.addEventListener('click', () => engine.resolveNegotiation(true));
btnNegReject?.addEventListener('click', () => engine.resolveNegotiation(false));

// 星轨战术图鉴渲染与开关
function renderCodex(tab = 'towers') {
  codexTabs.forEach((t) => t.classList.toggle('active', t.dataset.tab === tab));
  codexGrid.innerHTML = '';

  if (tab === 'towers') {
    for (const type of TOWER_ORDER) {
      const cfg = TOWER_CONFIG[type];
      const lv1 = cfg.levels[0];
      const lv3 = cfg.levels[cfg.levels.length - 1];
      const item = document.createElement('div');
      item.className = 'codex-item';
      const airTag = type === 'wall' ? '路障' : (cfg.canHitAir === false ? '仅对地' : '空地双打');
      item.innerHTML = `
        <img src="./assets/sprites/${type}.png" alt="${cfg.name}" />
        <div class="codex-meta">
          <div class="codex-title">
            <span style="color:${cfg.color}">${cfg.name}</span>
            <span class="amber">${engine.getTowerCost(type)}G · ${airTag}</span>
          </div>
          <div class="codex-desc">${cfg.description}</div>
          <div class="codex-stats-row">
            ${type === 'wall'
              ? '<span>可原地差价改造为任意攻击塔</span>'
              : `<span>伤害 ${lv1.damage}→${lv3.damage}</span><span>射程 ${lv1.range}→${lv3.range}格</span>`}
            ${cfg.lv3Passive ? `<span>★Lv.3 ${cfg.lv3Passive}</span>` : ''}
          </div>
        </div>
      `;
      codexGrid.appendChild(item);
    }

    // 额外展示 3 座黑市违禁融合终极塔及其专属新造型
    for (const f of FUSION_RECIPES) {
      const t1 = TOWER_CONFIG[f.types[0]].name;
      const t2 = TOWER_CONFIG[f.types[1]].name;
      const item = document.createElement('div');
      item.className = 'codex-item';
      item.style.borderColor = 'rgba(255, 184, 0, 0.45)';
      item.innerHTML = `
        <img src="./assets/sprites/${f.id}.png" alt="${f.name}" />
        <div class="codex-meta">
          <div class="codex-title">
            <span style="color:${f.color}">★ ${f.name}</span>
            <span class="amber">违禁融合 · ${f.cost}G</span>
          </div>
          <div class="codex-desc">${f.desc}</div>
          <div class="codex-stats-row">
            <span>配方：Lv.3 ${t1} + Lv.3 ${t2}（相邻）</span>
          </div>
        </div>
      `;
      codexGrid.appendChild(item);
    }
  } else {
    for (const cfg of Object.values(ENEMY_CONFIG)) {
      const item = document.createElement('div');
      item.className = 'codex-item';
      item.innerHTML = `
        <img src="./assets/sprites/${cfg.id}.png" alt="${cfg.name}" />
        <div class="codex-meta">
          <div class="codex-title">
            <span style="color:${cfg.color}">${cfg.name}</span>
            <span class="cyan">${cfg.flying ? '✈ 直线飞行' : '地面行军'}</span>
          </div>
          ${cfg.traitDesc ? `<div class="codex-desc">${cfg.traitDesc}</div>` : ''}
          <div class="codex-stats-row">
            <span>基础血量 ${cfg.hp}</span>
            <span>移速 ${cfg.speed}格/s</span>
            <span>护甲 ${Math.round(cfg.armor * 100)}%</span>
            <span>赏金 +${cfg.reward}G</span>
            <span>扣核心 -${cfg.lifeCost}</span>
          </div>
        </div>
      `;
      codexGrid.appendChild(item);
    }
  }
}

function openCodex() {
  renderCodex('towers');
  modalCodex.classList.remove('hidden');
}
function closeCodex() {
  modalCodex.classList.add('hidden');
}

btnCodex.addEventListener('click', openCodex);
btnCodexClose.addEventListener('click', closeCodex);
modalCodex.addEventListener('click', (e) => {
  if (e.target === modalCodex) closeCodex();
});
codexTabs.forEach((tabBtn) => {
  tabBtn.addEventListener('click', () => renderCodex(tabBtn.dataset.tab));
});

setMuteToggle.addEventListener('click', () => {
  engine.sound.setMuted(!engine.sound.muted);
  engine.emitState();
  syncSettingsModal();
});

setTestSfx.addEventListener('click', () => {
  if (engine.sound.muted) engine.sound.setMuted(false);
  engine.sound.playUpgrade();
  syncSettingsModal();
});

setAutoToggle.addEventListener('click', () => {
  engine.toggleAutoWave();
  syncSettingsModal();
});

setClearBp.addEventListener('click', () => {
  try { localStorage.removeItem('star_orbit_defense_blueprints_v1'); } catch { /* ignore */ }
  engine.sound.playSell();
  setClearBp.textContent = '已清空';
  setTimeout(() => { setClearBp.textContent = '清空蓝图'; }, 1200);
});

setClearRecord.addEventListener('click', () => {
  try { localStorage.removeItem('star_orbit_defense_records_v1'); } catch { /* ignore */ }
  engine.records = { bestWave: 0, bestScore: 0 };
  engine.emitState();
  engine.sound.playSell();
  setClearRecord.textContent = '已重置';
  setTimeout(() => { setClearRecord.textContent = '重置纪录'; }, 1200);
});

btnLbPlay.addEventListener('click', () => {
  closeAllStartModals();
  enterGameFromStartScreen();
});

function getCanvasLogicalPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const logicalW = GRID_CONFIG.cols * GRID_CONFIG.cellSize;
  const logicalH = GRID_CONFIG.rows * GRID_CONFIG.cellSize;
  return {
    x: ((event.clientX - rect.left) / rect.width) * logicalW,
    y: ((event.clientY - rect.top) / rect.height) * logicalH,
  };
}

// 统一 Pointer Events（同时兼容桌面键鼠 + 手机/iPad 触屏单指点击与滑动连铺墙！）
let isDraggingWall = false;
let dragDidPlace = false;
let lastDragCellKey = '';

canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  engine.sound.startBgm();
  const pt = getCanvasLogicalPoint(e);
  if (engine.activeSkillMode === 'ionCannon') {
    engine.fireIonCannonAt(pt.x, pt.y);
    return;
  }
  const cell = engine.worldToCell(pt.x, pt.y);
  if (!cell) return;

  if (engine.selectedBuildType === 'wall' && !engine.getTowerAt(cell.col, cell.row)) {
    isDraggingWall = true;
    dragDidPlace = false;
    lastDragCellKey = `${cell.col},${cell.row}`;
    canvas.setPointerCapture?.(e.pointerId);
    if (engine.placeTower(cell.col, cell.row, 'wall', false)) {
      dragDidPlace = true;
    }
  }
});

canvas.addEventListener('pointermove', (e) => {
  const pt = getCanvasLogicalPoint(e);
  const cell = engine.worldToCell(pt.x, pt.y);
  engine.setHoverCell(cell, pt);

  if (isDraggingWall && cell && engine.selectedBuildType === 'wall') {
    const key = `${cell.col},${cell.row}`;
    if (key !== lastDragCellKey) {
      lastDragCellKey = key;
      if (engine.placeTower(cell.col, cell.row, 'wall', true)) {
        dragDidPlace = true;
      }
    }
  }
});

function stopWallDrag() {
  isDraggingWall = false;
  lastDragCellKey = '';
}
window.addEventListener('pointerup', stopWallDrag);
window.addEventListener('pointercancel', stopWallDrag);

canvas.addEventListener('pointerleave', () => {
  if (!isDraggingWall) engine.setHoverCell(null, null);
});

canvas.addEventListener('click', (e) => {
  if (dragDidPlace) {
    dragDidPlace = false;
    return;
  }
  if (engine.activeSkillMode === 'ionCannon') return;

  const pt = getCanvasLogicalPoint(e);
  const cell = engine.worldToCell(pt.x, pt.y);
  if (!cell) return;

  const existing = engine.getTowerAt(cell.col, cell.row);
  if (existing) {
    engine.selectTower(existing);
    return;
  }

  if (engine.selectedBuildType) {
    engine.placeTower(cell.col, cell.row, engine.selectedBuildType);
  } else {
    engine.selectTower(null);
  }
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  engine.activeSkillMode = null;
  engine.setBuildType(null);
  engine.selectTower(null);
});

// 自定义深色科幻地图下拉菜单交互
function closeMapDropdown() {
  mapDropdown.classList.remove('open');
  mapDropdownMenu.classList.add('hidden');
  mapDropdownTrigger.setAttribute('aria-expanded', 'false');
}

function closeDiffDropdown() {
  diffDropdown.classList.remove('open');
  diffDropdownMenu.classList.add('hidden');
  diffDropdownTrigger.setAttribute('aria-expanded', 'false');
}

mapDropdownTrigger.addEventListener('click', (e) => {
  e.stopPropagation();
  closeDiffDropdown();
  const isOpen = mapDropdown.classList.toggle('open');
  mapDropdownMenu.classList.toggle('hidden', !isOpen);
  mapDropdownTrigger.setAttribute('aria-expanded', String(isOpen));
});

diffDropdownTrigger.addEventListener('click', (e) => {
  e.stopPropagation();
  closeMapDropdown();
  const isOpen = diffDropdown.classList.toggle('open');
  diffDropdownMenu.classList.toggle('hidden', !isOpen);
  diffDropdownTrigger.setAttribute('aria-expanded', String(isOpen));
});

diffOptionBtns.forEach((opt) => {
  opt.addEventListener('click', () => {
    engine.setDifficulty(opt.dataset.diff);
    engine.sound.playBuild();
    showToast(`已切换为「${engine.getDifficulty().name}模式」`, 'info');
    closeDiffDropdown();
  });
});

mapOptionBtns.forEach((opt) => {
  opt.addEventListener('click', () => {
    lastPreviewWaveNum = -1;
    engine.setMap(opt.dataset.map);
    closeMapDropdown();
  });
});

document.addEventListener('click', (e) => {
  if (!mapDropdown.contains(e.target)) {
    closeMapDropdown();
  }
  if (!diffDropdown.contains(e.target)) {
    closeDiffDropdown();
  }
});
btnWave.addEventListener('click', () => engine.startNextWave());
btnAuto.addEventListener('click', () => engine.toggleAutoWave());
btnSpeed.addEventListener('click', () => engine.toggleSpeed());
btnPause.addEventListener('click', () => engine.togglePause());
btnResume.addEventListener('click', () => engine.togglePause());
btnMute.addEventListener('click', () => {
  engine.sound.setMuted(!engine.sound.muted);
  engine.emitState();
});
btnRestart.addEventListener('click', () => {
  lastPreviewWaveNum = -1;
  engine.reset();
  showToast('战场已重置，请重新规划迷宫防线', 'info');
});
btnGameOverRestart.addEventListener('click', () => {
  lastPreviewWaveNum = -1;
  engine.reset();
  showToast('新防线部署完毕', 'info');
});
popClose.addEventListener('click', () => engine.selectTower(null));
btnSkillIon.addEventListener('click', () => engine.activateSkill('ionCannon'));
btnSkillOverdrive.addEventListener('click', () => engine.activateSkill('overdrive'));
btnBpSave.addEventListener('click', () => engine.saveBlueprint());
btnBpLoad.addEventListener('click', () => engine.loadBlueprint());

window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;

  // 战前引导界面的键盘快捷操作
  if (onboardingScreen && !onboardingScreen.classList.contains('hidden')) {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (currentObStep === 1) {
        updateOnboardingCommanderVisuals();
        setOnboardingStep(2);
      } else if (currentObStep === 2) {
        setOnboardingStep(3);
      } else {
        launchIntoBattlefield();
      }
    } else if (e.key === 'Escape') {
      launchIntoBattlefield();
    }
    return;
  }

  // 启动界面支持 Esc 关闭子弹窗、Enter / Space 进入游戏
  if (startScreen && !startScreen.classList.contains('hidden')) {
    const anyModalOpen = !modalSettings.classList.contains('hidden')
      || !modalLeaderboard.classList.contains('hidden')
      || !modalExit.classList.contains('hidden');
    if (e.key === 'Escape' && anyModalOpen) {
      closeAllStartModals();
      return;
    }
    if (!anyModalOpen && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      enterGameFromStartScreen();
    }
    return;
  }

  const key = e.key.toLowerCase();
  const idx = ['1', '2', '3', '4', '5', '6'].indexOf(key);
  if (idx !== -1) {
    engine.setBuildType(TOWER_ORDER[idx]);
    return;
  }

  if (key === 'escape') {
    if (!modalCodex.classList.contains('hidden')) {
      closeCodex();
      return;
    }
    engine.activeSkillMode = null;
    engine.setBuildType(null);
    engine.selectTower(null);
  } else if (key === 'c') {
    if (modalCodex.classList.contains('hidden')) openCodex();
    else closeCodex();
  } else if (key === 'z') {
    e.preventDefault();
    engine.undoLastBuild();
  } else if (key === 'tab') {
    e.preventDefault();
    engine.toggleHeatmap();
  } else if (key === ' ') {
    e.preventDefault();
    if (engine.phase === 'prep') engine.startNextWave();
    else if (engine.phase === 'combat') engine.togglePause();
  } else if (key === 'f') {
    engine.toggleSpeed();
  } else if (key === 'q') {
    engine.activateSkill('ionCannon');
  } else if (key === 'w') {
    engine.activateSkill('overdrive');
  } else if (key === 'u' && engine.selectedTower) {
    engine.upgradeTower(engine.selectedTower);
  } else if (key === 's' && engine.selectedTower) {
    engine.sellTower(engine.selectedTower);
  }
});

window.addEventListener('resize', () => {
  if (engine.selectedTower) {
    lastPopoverKey = '';
    updateTowerPopover(engine.getSnapshot());
  }
});

window.addEventListener('beforeunload', () => {
  engine.saveMapProgress();
});
