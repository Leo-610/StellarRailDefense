/**
 * 星轨防线 (Mazing Tower Defense) - 核心数据结构与配置表
 */

export const GRID_CONFIG = {
  cols: 20,
  rows: 14,
  cellSize: 48,
  spawn: { col: 0, row: 6 },
  exit: { col: 19, row: 6 },
};

/**
 * 战术地图预设 (MAP_PRESETS)
 * 支持：过载增幅格 (boost: +25%射速 +15%射程)、不可建造能源柱 (obstacles)、全息检查点 (checkpoints)
 */
export const MAP_PRESETS = {
  standard: {
    id: 'standard',
    name: '标准轨道甲板',
    tag: '单入口',
    desc: '经典开阔自由迷宫，含 4 处过载增幅格',
    bgKey: 'battlefield',
    spawns: [{ col: 0, row: 6 }],
    exit: { col: 19, row: 6 },
    checkpoints: [],
    obstacles: [],
    boosts: [
      { col: 6, row: 4 },
      { col: 6, row: 8 },
      { col: 13, row: 4 },
      { col: 13, row: 8 },
    ],
  },
  matrix: {
    id: 'matrix',
    name: '过载能源矩阵',
    tag: '双入口',
    desc: '上下双虫洞夹击 + 中央能源柱与高密增幅核心',
    bgKey: 'bg_matrix',
    spawns: [
      { col: 0, row: 3 },
      { col: 0, row: 10 },
    ],
    exit: { col: 19, row: 6 },
    checkpoints: [],
    obstacles: [
      { col: 6, row: 3 }, { col: 6, row: 10 },
      { col: 10, row: 5 }, { col: 10, row: 7 },
      { col: 14, row: 3 }, { col: 14, row: 10 },
    ],
    boosts: [
      { col: 5, row: 6 },
      { col: 9, row: 6 },
      { col: 11, row: 6 },
      { col: 14, row: 6 },
      { col: 10, row: 3 },
      { col: 10, row: 10 },
    ],
  },
  checkpoint: {
    id: 'checkpoint',
    name: '冰封折返前哨',
    tag: '双信标',
    desc: '地面敌军必须先经过双全息信标再前往核心，适合折返迷宫',
    bgKey: 'bg_cryo',
    spawns: [{ col: 0, row: 6 }],
    exit: { col: 19, row: 6 },
    checkpoints: [
      { col: 14, row: 2 },
      { col: 5, row: 11 },
    ],
    obstacles: [
      { col: 9, row: 6 },
      { col: 10, row: 6 },
    ],
    boosts: [
      { col: 10, row: 3 },
      { col: 10, row: 9 },
      { col: 5, row: 6 },
      { col: 14, row: 6 },
    ],
  },
  volcano: {
    id: 'volcano',
    name: '熔核裂谷矿台',
    tag: '双翼入口',
    desc: '西翼与北翼双虫洞正交突袭，考验十字交叉火力网',
    bgKey: 'bg_magma',
    spawns: [
      { col: 0, row: 6 },
      { col: 9, row: 0 },
    ],
    exit: { col: 19, row: 6 },
    checkpoints: [],
    obstacles: [
      { col: 7, row: 4 }, { col: 12, row: 4 },
      { col: 7, row: 9 }, { col: 12, row: 9 },
    ],
    boosts: [
      { col: 9, row: 6 },
      { col: 5, row: 6 },
      { col: 14, row: 6 },
      { col: 9, row: 3 },
      { col: 15, row: 9 },
    ],
  },
  void: {
    id: 'void',
    name: '虚空深渊要塞',
    tag: '三入口',
    desc: '上中下三虫洞全面总攻！高难终极多线防线',
    bgKey: 'bg_void',
    spawns: [
      { col: 0, row: 2 },
      { col: 0, row: 6 },
      { col: 0, row: 11 },
    ],
    exit: { col: 19, row: 6 },
    checkpoints: [],
    obstacles: [
      { col: 8, row: 4 }, { col: 8, row: 9 },
      { col: 13, row: 4 }, { col: 13, row: 9 },
    ],
    boosts: [
      { col: 6, row: 6 },
      { col: 11, row: 6 },
      { col: 15, row: 6 },
      { col: 11, row: 2 },
      { col: 11, row: 11 },
      { col: 16, row: 3 },
    ],
  },
};

export const CAMPAIGN_VICTORY_WAVE = 20;

export const DIFFICULTY_CONFIG = {
  normal: {
    id: 'normal',
    name: '标准',
    desc: '经典平衡体验',
    hpMult: 1.0,
    speedMult: 1.0,
    scoreMult: 1.0,
  },
  hard: {
    id: 'hard',
    name: '困难',
    desc: '敌军血量 +32% · 得分 +35%',
    hpMult: 1.32,
    speedMult: 1.07,
    scoreMult: 1.35,
  },
  nightmare: {
    id: 'nightmare',
    name: '噩梦',
    desc: '敌军血量 +75% · 得分 +80%',
    hpMult: 1.75,
    speedMult: 1.15,
    scoreMult: 1.8,
  },
};

export const TARGET_MODES = [
  { id: 'first', label: '最接近核心' },
  { id: 'strong', label: '血量最高' },
  { id: 'air', label: '防空优先' },
];

export const COMMANDERS = [
  {
    id: 'aria',
    name: '艾莉亚',
    codename: 'ARIA · 轨道总指挥官',
    role: '经济统筹',
    portrait: './assets/commanders/cmd-aria.jpg',
    quote: '“每一分轨道能源都必须精准投入，迷宫越深，敌人的绝望就越长。”',
    traitName: '战术统筹',
    traitDesc: '初始资金 +50G，每波战术利息上限提升至 100G',
    bonuses: { bonusGold: 50, interestCap: 100 },
  },
  {
    id: 'marcus',
    name: '马库斯',
    codename: 'MARCUS · 铁壁元帅',
    role: '要塞防御',
    portrait: './assets/commanders/cmd-marcus.jpg',
    quote: '“只要我还站在指挥桥上，这面合金防线就绝不会被击穿。”',
    traitName: '钢铁要塞',
    traitDesc: '核心基地耐久 +5（25点），合金路障造价降至 10G',
    bonuses: { bonusLives: 5, wallCost: 10 },
  },
  {
    id: 'leo',
    name: '里昂',
    codename: 'LEO · 疾风王牌',
    role: '火力压制',
    portrait: './assets/commanders/cmd-leo.jpg',
    quote: '“先用火力撕碎敌人的先锋，再把轨道离子炮留给它们的母舰。”',
    traitName: '武器超载',
    traitDesc: '全图防御塔射速 +10%，指挥官技能冷却缩短 15%',
    bonuses: { fireRateMult: 1.1, skillCooldownMult: 0.85 },
  },
  {
    id: 'nova',
    name: '诺娃',
    codename: 'NOVA · 极光首席',
    role: '能量科技',
    portrait: './assets/commanders/cmd-nova.jpg',
    quote: '“电弧、极寒与棱镜光束的协同共振，足以冻结整片深空航道。”',
    traitName: '量子增幅',
    traitDesc: '电磁/激光/冰冻塔伤害 +12%，全图防御塔射程 +8%',
    bonuses: { energyDamageMult: 1.12, rangeMult: 1.08 },
  },
];

export const COMMANDER_SKILLS = {
  ionCannon: {
    id: 'ionCannon',
    name: '轨道离子炮',
    hotkey: 'Q',
    cooldown: 28,
    damage: 260,
    radius: 2.8, // 格
    color: '#FF3366',
  },
  overdrive: {
    id: 'overdrive',
    name: '全图火力超频',
    hotkey: 'W',
    cooldown: 32,
    duration: 6.5,
    fireRateBonus: 1.45,
    color: '#00F0FF',
  },
};

/**
 * Roguelike 战区芯片（每击败第 5/10/15... 波 BOSS 后三选一，可叠加）
 */
export const ROGUELIKE_CHIPS = [
  {
    id: 'crit_module',
    name: '高能暴击核心',
    tag: '输出',
    color: '#FFB800',
    desc: '全图所有防御塔攻击获得 22% 几率触发 2 倍暴击伤害',
  },
  {
    id: 'frost_dot',
    name: '绝对零度冻伤',
    tag: '冰霜',
    color: '#5CE1FF',
    desc: '所有被减速或冻结的敌人每秒额外承受 28 点无视护甲冻伤',
  },
  {
    id: 'core_nanobot',
    name: '纳米核心修复',
    tag: '生存',
    color: '#00E676',
    desc: '立即恢复 3 点核心耐久，此后每击杀 35 个敌军回复 1 点核心',
  },
  {
    id: 'electric_wall',
    name: '高压电网路障',
    tag: '迷宫',
    color: '#00F0FF',
    desc: '地面敌人经过合金路障周围时每秒受到 22 点连锁电击伤害',
  },
  {
    id: 'bounty_surge',
    name: '战利品超频',
    tag: '经济',
    color: '#FFD54F',
    desc: '所有敌军击杀赏金 +25%，立即获得 +120G 轨道空投军费',
  },
  {
    id: 'anti_air_matrix',
    name: '轨道制空矩阵',
    tag: '防空',
    color: '#FF3366',
    desc: '全图防御塔对空中飞行单位（战机/飞船BOSS）伤害 +35%',
  },
];

/**
 * 随机战场事件（第 4 波起概率触发，增加战局策略变数）
 */
export const BATTLE_EVENTS = [
  {
    id: 'solar_flare',
    name: '太阳耀斑',
    desc: '能量过载：激光塔与电磁塔伤害 +25%',
    color: '#FFB800',
  },
  {
    id: 'cryo_storm',
    name: '深空寒潮',
    desc: '极寒降临：冰冻塔减速与霜爆伤害 +25%',
    color: '#5CE1FF',
  },
  {
    id: 'ion_wind',
    name: '轨道离子风',
    desc: '推进增幅：全图防御塔射速 +18%',
    color: '#00F0FF',
  },
  {
    id: 'gravity_flip',
    name: '奇想异象 · 重力倒置',
    desc: '空地法则反转：星际战机迫降走迷宫，重装坦克浮空直线飞越墙体！',
    color: '#D500F9',
    isAnomaly: true,
  },
  {
    id: 'defector_vanguard',
    name: '奇想异象 · 叛变先锋',
    desc: '1 辆敌方重装坦克觉醒倒戈，沿迷宫逆向冲锋碾碎沿途敌军！',
    color: '#00E676',
    isAnomaly: true,
  },
];

/**
 * 奇想系统 #4：违禁黑市融合配方（两座相邻 Lv.3 满级塔非法拼装）
 */
export const FUSION_RECIPES = [
  {
    id: 'prism_frost',
    name: '极光折射棱镜',
    types: ['laser', 'cryo'],
    resultBase: 'laser',
    cost: 60,
    color: '#5CE1FF',
    accent: '#E2C2FF',
    desc: '激光命中减速/冻结敌人时向周围折射 3 道冰霜副光束',
    quote: '极寒与棱镜完美融合，折射一切！',
  },
  {
    id: 'emp_nuke',
    name: 'EMP 震荡核井',
    types: ['missile', 'tesla'],
    resultBase: 'missile',
    cost: 60,
    color: '#FF3366',
    accent: '#00F0FF',
    desc: '导弹爆炸同步释放全屏 EMP 脉冲，强力减速并震慑空中目标',
    quote: '核爆配雷电，这就是黑市违禁科技！',
  },
  {
    id: 'aa_gatling',
    name: '圆梦防空机枪',
    types: ['gatling', 'tesla'],
    resultBase: 'gatling',
    cost: 50,
    color: '#FFB800',
    accent: '#00F0FF',
    desc: '彻底解锁全空域对空能力 + 射速 +35% + 双发高能穿甲曳光弹',
    quote: '老板！我终于能打飞机了！！',
  },
  // 同类满级塔超阶融合（两座相邻同类型 Lv.3 融合）
  {
    id: 'hyper_gatling',
    name: '暴风加特林堡垒',
    types: ['gatling', 'gatling'],
    resultBase: 'gatling',
    cost: 60,
    color: '#FFB800',
    accent: '#FFF176',
    desc: '三联装扇形暴风齐射 + 射速 +40% + 80% 穿甲，地面绞肉机',
    quote: '三管齐射！地面部队别想踏进半步！',
  },
  {
    id: 'storm_tesla',
    name: '雷神风暴塔',
    types: ['tesla', 'tesla'],
    resultBase: 'tesla',
    cost: 70,
    color: '#00F0FF',
    accent: '#E0F7FA',
    desc: '雷暴连锁提升至 7 目标且无衰减 + 55% 高压麻痹定身',
    quote: '百万伏特雷暴矩阵，全屏电疗启动！',
  },
  {
    id: 'doomsday_missile',
    name: '末日核弹井',
    types: ['missile', 'missile'],
    resultBase: 'missile',
    cost: 80,
    color: '#FF3366',
    accent: '#FFD54F',
    desc: '伤害 +65% + 2.8 格核爆范围 + 命中分裂 5 枚集束子母弹',
    quote: '末日齐射！让整个星区颤抖吧！',
  },
  {
    id: 'star_laser',
    name: '恒星歼灭炮',
    types: ['laser', 'laser'],
    resultBase: 'laser',
    cost: 85,
    color: '#D500F9',
    accent: '#FFD54F',
    desc: '最高升温增幅飙升至 6.0x + 击杀触发 220 伤害恒星过载殉爆',
    quote: '恒星级等离子聚焦，一切护甲化为尘埃！',
  },
  {
    id: 'zero_cryo',
    name: '绝对零度圣殿',
    types: ['cryo', 'cryo'],
    resultBase: 'cryo',
    cost: 70,
    color: '#5CE1FF',
    accent: '#FFFFFF',
    desc: '2.9 格极寒领域 + 72% 强减速 + 1.3s 深度冻结 + 40% 脆化易伤',
    quote: '时间与温度在此同时冻结！',
  },
];

/**
 * 奇想系统 A：有自我意识的「职场炮塔」台词库（按性格与触发事件）
 */
export const TURRET_BANTER = {
  gatling: {
    airFrustrated: ['又飞过去了！给我装对空瞄具啊！', '只会打地显得我很呆诶…', '老板，天上那个我真够不着！'],
    jealous: ['凭啥先升隔壁不升我？', '我射速这么累还没涨薪！', '指挥官明显偏心！'],
    layoff: ['连旁边都裁了？下个是我吗？', '别卖我！我还能再突突十波！'],
    strike: ['累了，带薪罢工 4 秒！', '不给画饼不干活了！'],
    praised: ['哼，看你这么诚恳，继续突突！', '嘴真甜，勉强原谅你！'],
    bonus: ['收到加班费！枪管冒火！！', '老板大气！直接拉满射速！'],
    killSpree: ['全场输出靠我撑着！', '谁说对地塔不能当 MVP？'],
  },
  tesla: {
    jealous: ['隔壁升完级，我电压都不稳了…', '明明是我帮大家减速的！'],
    layoff: ['裁员潮来了？我先省点电…', '别拆我，拆了我谁控场？'],
    strike: ['欠费停电！摸鱼 4 秒！', '情绪过载，暂停放电！'],
    praised: ['好吧，电弧重新充能！', '既然你都夸我了，滋滋滋！'],
    bonus: ['电费结清！百万伏特全开！', '津贴到位，电死它们！'],
    killSpree: ['感受连锁雷电的艺术吧！', '拐角电疗，专业对口！'],
  },
  missile: {
    jealous: ['我造价这么贵居然不先升我？', '弹药库表示强烈抗议！'],
    layoff: ['裁员？小心我导弹走火啊！', '刚搬来的邻居怎么没了？'],
    rivalry: ['冰冻塔离我远点，冻住我尾焰了！', '一冰一火，咱俩算冤家联动！'],
    strike: ['导弹卡壳（其实是想摸鱼）！', '申请调休 4 秒！'],
    praised: ['行，看在指挥官面子上继续轰！', '收到表扬，锁定目标！'],
    bonus: ['军费到账！全弹发射！！', '这波爆炸算老板请客！'],
    killSpree: ['艺术就是大范围爆炸！', '重甲坦克？一发入魂！'],
  },
  laser: {
    jealous: ['这么高级的棱镜你居然不升级？', '我可是打 BOSS 的王牌！'],
    layoff: ['优化掉隔壁了？我得卷起来了…', '别裁我，我破甲很强的！'],
    strike: ['棱镜过热，强制午休 4 秒！', '情绪低落，拒绝聚焦！'],
    praised: ['嗯，指挥官眼光不错。', '光束重新校准完毕！'],
    bonus: ['能量津贴到位！融化一切！', '超频模式，启动！'],
    killSpree: ['在纯能量面前，护甲毫无意义。', '精准蒸发！'],
  },
  cryo: {
    jealous: ['心里拔凉拔凉的，不升我吗？', '我控场功劳最大好不好！'],
    layoff: ['好冷血的指挥官，真卖了啊！', '别拆我，我还想再下场雪…'],
    rivalry: ['导弹塔太吵了，把我的冰都震碎了！', '勉强配合你打个冰火联动吧！'],
    strike: ['心寒了，暂停制冷 4 秒！', '罢工抗议，拒绝降雪！'],
    praised: ['心里暖了一点点，继续控场！', '霜爆系统恢复上线！'],
    bonus: ['收到奖金！绝对零度全开！！', '极寒领域，全面展开！'],
    killSpree: ['全部给我乖乖冻住！', '零下两百度的优雅！'],
  },
};

/**
 * 指挥官荣誉成就勋章（持久化至 localStorage）
 */
export const ACHIEVEMENTS = [
  { id: 'maze_master', name: '迷宫建筑师', title: '迷宫大师', desc: '单局路径总长度达到 80 格以上', icon: '🌀' },
  { id: 'sky_ace', name: '制空权掌控者', title: '防空王牌', desc: '单局累计击落 30 架飞行单位', icon: '✈️' },
  { id: 'boss_slayer', name: '巨舰终结者', title: '弑神舰长', desc: '击毁任意地面 BOSS 或太空飞船 BOSS', icon: '💥' },
  { id: 'flawless_20', name: '完美星轨防线', title: '零伤统帅', desc: '满血三星通关第 20 波战役', icon: '🛡️' },
  { id: 'chip_collector', name: '科技芯片大师', title: '超频先驱', desc: '单局装备 3 枚以上 Roguelike 战区芯片', icon: '⚡' },
  { id: 'all_maps', name: '全星域制霸', title: '星海霸主', desc: '在至少 3 张不同地图取得通关星级', icon: '🏆' },
];

export const INITIAL_STATE = {
  gold: 320,
  lives: 20,
  wave: 0,
  score: 0,
  sellRefundRate: 0.7,
};

export const COLORS = {
  bg: '#0B101D',
  bgPanel: '#11182B',
  gridLine: '#1E2A45',
  gridMajor: '#2A3B61',
  cyan: '#00F0FF',
  amber: '#FFB800',
  crimson: '#FF3366',
  emerald: '#00E676',
  violet: '#B366FF',
  slate: '#7C8EA6',
  text: '#E6F1FF',
};

/**
 * 防御塔配置表 (TOWER_CONFIG)
 * 支持 Lv.1 -> Lv.3 升级，Wall 支持原地改造为其他攻击塔
 */
export const TOWER_CONFIG = {
  wall: {
    id: 'wall',
    name: '合金路障',
    shortName: '路障',
    hotkey: '1',
    role: '迷宫骨架',
    description: '极低造价构筑迷宫，可随时原地改造为攻击塔',
    color: '#6E85A8',
    accent: '#9CB4D8',
    cost: 15,
    maxLevel: 1,
    convertible: true,
    levels: [
      { damage: 0, range: 0, fireRate: 0, upgradeCost: 0 },
    ],
  },
  gatling: {
    id: 'gatling',
    name: '机枪塔',
    shortName: '机枪',
    hotkey: '2',
    role: '对地速射',
    description: '高射速物理压制，擅长清理地面步兵与疾行者（无法攻击飞行单位）',
    color: '#FFB800',
    accent: '#FFE082',
    cost: 55,
    maxLevel: 3,
    canHitAir: false,
    projectileSpeed: 680,
    levels: [
      { damage: 14, range: 3.2, fireRate: 4.5, upgradeCost: 50 },
      { damage: 22, range: 3.6, fireRate: 5.5, upgradeCost: 85 },
      { damage: 34, range: 4.1, fireRate: 6.8, armorPierceBonus: 0.5, upgradeCost: 0 },
    ],
    lv3Passive: '钨芯穿甲弹（无视 50% 护甲）',
  },
  tesla: {
    id: 'tesla',
    name: '电磁塔',
    shortName: '电磁',
    hotkey: '3',
    role: '连锁减速',
    description: '释放跳跃电弧连锁打击并减速敌人，拐角核心',
    color: '#00F0FF',
    accent: '#A6F9FF',
    cost: 80,
    maxLevel: 3,
    canHitAir: true,
    levels: [
      { damage: 20, range: 3.0, fireRate: 1.35, chainCount: 2, chainRange: 2.5, slowFactor: 0.65, slowDuration: 2.0, upgradeCost: 75 },
      { damage: 32, range: 3.4, fireRate: 1.55, chainCount: 3, chainRange: 2.7, slowFactor: 0.58, slowDuration: 2.4, upgradeCost: 115 },
      { damage: 48, range: 3.8, fireRate: 1.8, chainCount: 4, chainRange: 3.0, slowFactor: 0.50, slowDuration: 2.8, stunChance: 0.35, upgradeCost: 0 },
    ],
    lv3Passive: '高压麻痹（35% 几率短暂麻痹 0.35s）',
  },
  missile: {
    id: 'missile',
    name: '导弹塔',
    shortName: '导弹',
    hotkey: '4',
    role: '远程溅射',
    description: '超远射程追踪导弹，大范围爆炸溅射并破甲',
    color: '#FF3366',
    accent: '#FF8FA8',
    cost: 110,
    maxLevel: 3,
    canHitAir: true,
    projectileSpeed: 310,
    armorPierce: true,
    levels: [
      { damage: 55, range: 5.0, fireRate: 0.65, splashRadius: 1.5, upgradeCost: 95 },
      { damage: 88, range: 5.6, fireRate: 0.78, splashRadius: 1.75, upgradeCost: 145 },
      { damage: 138, range: 6.2, fireRate: 0.92, splashRadius: 2.0, clusterCount: 3, upgradeCost: 0 },
    ],
    lv3Passive: '集束子母弹（命中分裂 3 枚二次爆弹）',
  },
  laser: {
    id: 'laser',
    name: '棱镜激光',
    shortName: '激光',
    hotkey: '5',
    role: '持续破甲',
    description: '持续锁定同一目标伤害指数攀升，专克重甲与Boss',
    color: '#B366FF',
    accent: '#E2C2FF',
    cost: 130,
    maxLevel: 3,
    canHitAir: true,
    armorPierce: true,
    levels: [
      { damage: 26, range: 3.8, fireRate: 1, maxRampMultiplier: 2.6, rampRate: 0.45, upgradeCost: 110 },
      { damage: 42, range: 4.3, fireRate: 1, maxRampMultiplier: 3.2, rampRate: 0.55, upgradeCost: 165 },
      { damage: 66, range: 4.8, fireRate: 1, maxRampMultiplier: 4.0, rampRate: 0.7, overloadBurst: 110, upgradeCost: 0 },
    ],
    lv3Passive: '过载殉爆（击杀目标触发范围等离子爆破）',
  },
  cryo: {
    id: 'cryo',
    name: '冰冻塔',
    shortName: '冰冻',
    hotkey: '6',
    role: '霜爆冻结',
    description: '发射极寒霜爆弹造成范围冰冻减速并留下极寒力场，Lv.2+附带短暂深度冻结',
    color: '#5CE1FF',
    accent: '#D6F8FF',
    cost: 90,
    maxLevel: 3,
    canHitAir: true,
    projectileSpeed: 420,
    armorPierce: true,
    levels: [
      { damage: 24, range: 3.5, fireRate: 0.95, splashRadius: 1.6, slowFactor: 0.5, slowDuration: 2.8, freezeDuration: 0, upgradeCost: 85 },
      { damage: 38, range: 3.9, fireRate: 1.1, splashRadius: 1.85, slowFactor: 0.42, slowDuration: 3.3, freezeDuration: 0.45, upgradeCost: 130 },
      { damage: 58, range: 4.3, fireRate: 1.25, splashRadius: 2.15, slowFactor: 0.34, slowDuration: 3.8, freezeDuration: 0.8, brittleAmp: 0.25, upgradeCost: 0 },
    ],
    lv3Passive: '极寒脆化（被减速/冻结敌人受到伤害 +25%）',
  },
};

export const TOWER_ORDER = ['wall', 'gatling', 'tesla', 'missile', 'laser', 'cryo'];

/**
 * 怪物配置表 (ENEMY_CONFIG)
 */
export const ENEMY_CONFIG = {
  walker: {
    id: 'walker',
    name: '步兵',
    hp: 80,
    speed: 1.55, // 格/秒
    armor: 0,
    reward: 12,
    score: 20,
    lifeCost: 1,
    radius: 0.27, // 相对格尺寸
    color: '#FF9E44',
    accent: '#FFD199',
    shape: 'triangle',
  },
  runner: {
    id: 'runner',
    name: '疾行者',
    hp: 52,
    speed: 2.65,
    armor: 0,
    reward: 14,
    score: 25,
    lifeCost: 1,
    radius: 0.22,
    color: '#00E676',
    accent: '#A9FFD2',
    shape: 'diamond',
  },
  tank: {
    id: 'tank',
    name: '重装坦克',
    hp: 290,
    speed: 0.92,
    armor: 0.4, // 物理机枪减免40%
    reward: 28,
    score: 55,
    lifeCost: 2,
    radius: 0.34,
    color: '#FF5277',
    accent: '#FFA8BB',
    shape: 'hexagon',
  },
  boss: {
    id: 'boss',
    name: '星轨巨兽',
    hp: 1350,
    speed: 0.72,
    armor: 0.3,
    reward: 140,
    score: 300,
    lifeCost: 5,
    radius: 0.44,
    color: '#D500F9',
    accent: '#F5B8FF',
    shape: 'octagon',
    flying: false,
  },
  fighter: {
    id: 'fighter',
    name: '星际战机',
    hp: 76,
    speed: 2.15,
    armor: 0,
    reward: 18,
    score: 35,
    lifeCost: 1,
    radius: 0.28,
    color: '#38BDF8',
    accent: '#BAE6FD',
    shape: 'diamond',
    flying: true,
  },
  airboss: {
    id: 'airboss',
    name: '星际母舰 BOSS',
    hp: 1650,
    speed: 0.66,
    armor: 0.25,
    reward: 180,
    score: 400,
    lifeCost: 6,
    radius: 0.56,
    color: '#FF3366',
    accent: '#FF99B5',
    shape: 'octagon',
    flying: true,
    traitDesc: '巨型高空母舰，直线突袭且半血触发「生死豪赌」',
  },
  stealth: {
    id: 'stealth',
    name: '幽灵潜行者',
    hp: 110,
    speed: 2.05,
    armor: 0.1,
    reward: 22,
    score: 45,
    lifeCost: 1,
    radius: 0.27,
    color: '#A855F7',
    accent: '#E9D5FF',
    shape: 'diamond',
    flying: false,
    canCloak: true,
    traitDesc: '周期性进入光学隐身；电磁/激光/防空融合塔可直接破隐',
  },
  medic: {
    id: 'medic',
    name: '纳米维修舰',
    hp: 210,
    speed: 1.25,
    armor: 0.2,
    reward: 30,
    score: 60,
    lifeCost: 2,
    radius: 0.33,
    color: '#00E676',
    accent: '#B9F6CA',
    shape: 'hexagon',
    flying: false,
    isMedic: true,
    traitDesc: '每 1.8 秒释放纳米修复波，为周围友军回复 10% 生命值',
  },
  sapper: {
    id: 'sapper',
    name: '爆破工兵车',
    hp: 135,
    speed: 2.15,
    armor: 0.15,
    reward: 24,
    score: 50,
    lifeCost: 2,
    radius: 0.29,
    color: '#FF7043',
    accent: '#FFCCBC',
    shape: 'triangle',
    flying: false,
    isSapper: true,
    traitDesc: '高速突击，被击毁时释放 EMP 冲击波震荡周围炮塔士气',
  },
  carrier: {
    id: 'carrier',
    name: '穹顶护盾舰',
    hp: 340,
    speed: 1.15,
    armor: 0.2,
    reward: 42,
    score: 85,
    lifeCost: 3,
    radius: 0.4,
    color: '#38BDF8',
    accent: '#E0F2FE',
    shape: 'octagon',
    flying: true,
    isCarrier: true,
    traitDesc: '高空重型辅助巡洋舰，自带厚重能量护盾并为附近战机充能',
  },
};

/**
 * 动态波次生成器
 * 每 5 波出现 Boss，难度平滑递增
 */
export function generateWave(waveNumber) {
  const hpScale = Math.pow(1.22, waveNumber - 1);
  const speedScale = Math.min(1.38, 1 + (waveNumber - 1) * 0.02);
  const groups = [];

  if (waveNumber === 1) {
    groups.push({ type: 'walker', count: 6, interval: 0.95 });
    groups.push({ type: 'fighter', count: 3, interval: 1.15, delayBefore: 0.9 });
  } else if (waveNumber === 2) {
    groups.push({ type: 'walker', count: 8, interval: 0.8 });
    groups.push({ type: 'fighter', count: 5, interval: 0.9, delayBefore: 0.8 });
    groups.push({ type: 'runner', count: 4, interval: 0.65, delayBefore: 0.8 });
  } else if (waveNumber === 3) {
    groups.push({ type: 'runner', count: 8, interval: 0.55 });
    groups.push({ type: 'tank', count: 3, interval: 1.5, delayBefore: 0.8 });
    groups.push({ type: 'fighter', count: 6, interval: 0.75, delayBefore: 0.8 });
  } else if (waveNumber === 4) {
    groups.push({ type: 'walker', count: 8, interval: 0.65 });
    groups.push({ type: 'sapper', count: 4, interval: 0.95, delayBefore: 0.6 });
    groups.push({ type: 'tank', count: 3, interval: 1.35, delayBefore: 0.7 });
    groups.push({ type: 'medic', count: 2, interval: 1.5, delayBefore: 0.6 });
    groups.push({ type: 'fighter', count: 6, interval: 0.7, delayBefore: 0.7 });
  } else if (waveNumber % 5 === 0) {
    const isDualBoss = waveNumber % 10 === 0;
    groups.push({ type: 'tank', count: 3 + Math.floor(waveNumber / 5), interval: 1.2 });
    groups.push({ type: 'medic', count: 2, interval: 1.4, delayBefore: 0.6 });
    groups.push({ type: 'airboss', count: 1, interval: 3.0, delayBefore: 1.4 });
    if (isDualBoss) {
      groups.push({ type: 'boss', count: 1, interval: 3.0, delayBefore: 1.8 });
    }
    groups.push({ type: 'carrier', count: Math.min(3, Math.floor(waveNumber / 5)), interval: 1.8, delayBefore: 0.8 });
    groups.push({ type: 'fighter', count: 5 + Math.floor(waveNumber * 0.6), interval: 0.65, delayBefore: 0.8 });
  } else {
    const baseCount = 8 + Math.floor(waveNumber * 1.4);
    groups.push({ type: 'walker', count: Math.floor(baseCount * 0.3), interval: Math.max(0.38, 0.72 - waveNumber * 0.02) });
    groups.push({ type: 'stealth', count: Math.max(3, Math.floor(baseCount * 0.2)), interval: Math.max(0.45, 0.82 - waveNumber * 0.015), delayBefore: 0.6 });
    groups.push({ type: 'sapper', count: Math.max(2, Math.floor(baseCount * 0.16)), interval: Math.max(0.5, 0.85 - waveNumber * 0.015), delayBefore: 0.6 });
    groups.push({ type: 'medic', count: Math.max(1, Math.floor(waveNumber / 4)), interval: 1.3, delayBefore: 0.5 });
    groups.push({ type: 'carrier', count: waveNumber >= 7 ? Math.max(1, Math.floor(waveNumber / 6)) : 0, interval: 1.8, delayBefore: 0.6 });
    groups.push({ type: 'fighter', count: Math.max(4, Math.floor(baseCount * 0.22)), interval: Math.max(0.45, 0.78 - waveNumber * 0.015), delayBefore: 0.7 });
    groups.push({ type: 'tank', count: Math.max(2, Math.floor(baseCount * 0.16)), interval: Math.max(0.85, 1.35 - waveNumber * 0.025), delayBefore: 0.8 });
  }

  // 展平为生成队列（第 3 波起按比例注入「护盾」与「分裂」精英词条）
  const spawnList = [];
  let idxCounter = 0;
  for (const g of groups) {
    for (let i = 0; i < g.count; i++) {
      idxCounter += 1;
      let eliteTrait = null;
      if (waveNumber >= 3 && g.type === 'walker' && idxCounter % 4 === 0) {
        eliteTrait = 'shield';
      } else if (waveNumber >= 4 && g.type === 'tank' && i % 2 === 1) {
        eliteTrait = 'splitter';
      } else if (waveNumber >= 6 && g.type === 'fighter' && i % 3 === 2) {
        eliteTrait = 'shield';
      }
      spawnList.push({
        type: g.type,
        delay: i === 0 ? (g.delayBefore || 0) : g.interval,
        hpScale,
        speedScale,
        eliteTrait,
      });
    }
  }

  // 第 3 波起周期性触发奇想异象波（重力倒置 / 叛变先锋）或普通战场事件
  let battleEvent = null;
  if (waveNumber === 3 || (waveNumber > 3 && waveNumber % 4 === 3)) {
    battleEvent = BATTLE_EVENTS.find((e) => e.id === 'gravity_flip');
  } else if (waveNumber >= 6 && waveNumber % 4 === 2) {
    battleEvent = BATTLE_EVENTS.find((e) => e.id === 'defector_vanguard');
  } else if (waveNumber >= 4 && waveNumber % 3 === 1) {
    const normals = BATTLE_EVENTS.filter((e) => !e.isAnomaly);
    battleEvent = normals[(Math.floor(waveNumber / 3) - 1) % normals.length];
  }

  const label = waveNumber % 5 === 0
    ? `第 ${waveNumber} 波 · BOSS 警报`
    : `第 ${waveNumber} 波`;

  const summary = [];
  const countMap = new Map();
  for (const item of spawnList) {
    countMap.set(item.type, (countMap.get(item.type) || 0) + 1);
  }
  for (const [type, count] of countMap.entries()) {
    summary.push({ type, count, cfg: ENEMY_CONFIG[type] });
  }

  return {
    waveNumber,
    label,
    isBossWave: waveNumber % 5 === 0,
    battleEvent,
    spawnList,
    summary,
  };
}
