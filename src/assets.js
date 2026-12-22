/**
 * 数字资产预加载模块 (AssetManager)
 * 集中管理战场底图、传送门、防御塔与敌方单位精灵图，未加载完成时自动回退至程序化绘制
 */

const ASSET_MANIFEST = {
  battlefield: './assets/battlefield-deck.jpg',
  bg_matrix: './assets/battlefield-matrix.jpg',
  bg_cryo: './assets/battlefield-cryo.jpg',
  bg_magma: './assets/battlefield-magma.jpg',
  bg_void: './assets/battlefield-void.jpg',
  spawn: './assets/sprites/spawn.png',
  core: './assets/sprites/core.png',
  wall: './assets/sprites/wall.png',
  gatling: './assets/sprites/gatling.png',
  tesla: './assets/sprites/tesla.png',
  missile: './assets/sprites/missile.png',
  laser: './assets/sprites/laser.png',
  cryo: './assets/sprites/cryo.png',
  prism_frost: './assets/sprites/prism_frost.png',
  emp_nuke: './assets/sprites/emp_nuke.png',
  aa_gatling: './assets/sprites/aa_gatling.png',
  hyper_gatling: './assets/sprites/hyper_gatling.png',
  storm_tesla: './assets/sprites/storm_tesla.png',
  doomsday_missile: './assets/sprites/doomsday_missile.png',
  star_laser: './assets/sprites/star_laser.png',
  zero_cryo: './assets/sprites/zero_cryo.png',
  walker: './assets/sprites/walker.png',
  runner: './assets/sprites/runner.png',
  tank: './assets/sprites/tank.png',
  boss: './assets/sprites/boss.png',
  fighter: './assets/sprites/fighter.png',
  airboss: './assets/sprites/airboss.png',
  stealth: './assets/sprites/stealth.png',
  medic: './assets/sprites/medic.png',
  sapper: './assets/sprites/sapper.png',
  carrier: './assets/sprites/carrier.png',
};

export class AssetManager {
  constructor() {
    this.images = new Map();
    this.loadedCount = 0;
    this.totalCount = Object.keys(ASSET_MANIFEST).length;
    this.preloadAll();
  }

  preloadAll() {
    for (const [key, src] of Object.entries(ASSET_MANIFEST)) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this.loadedCount += 1;
      };
      img.src = src;
      this.images.set(key, img);
    }
  }

  get(key) {
    const img = this.images.get(key);
    if (!img || !img.complete || img.naturalWidth === 0) return null;
    return img;
  }
}
