/**
 * 寻路模块 (Pathfinder)
 * 支持：多入口 (Multiple Spawns) + 多阶段全息检查点 (Checkpoints) 反向 BFS 流场
 * - 放塔前校验【所有入口 -> 所有检查点 -> 出口】及【场上所有存活地面怪物】全链路连通
 * - 同时生成所有入口的正式路径 (mainPaths) 与悬停预览路径 (previewPaths)
 */

const DIRS = [
  { dc: 1, dr: 0 },  // 右
  { dc: -1, dr: 0 }, // 左
  { dc: 0, dr: 1 },  // 下
  { dc: 0, dr: -1 }, // 上
];

export class Pathfinder {
  constructor(cols, rows, spawns, exit, checkpoints = []) {
    this.cols = cols;
    this.rows = rows;
    this.spawns = Array.isArray(spawns) ? spawns.map((s) => ({ ...s })) : [{ ...spawns }];
    this.exit = { ...exit };
    this.checkpoints = checkpoints.map((c) => ({ ...c }));
    this.waypoints = [...this.checkpoints, this.exit];
    this.stageFields = [];
    this.distField = this.createEmptyField();
    this.mainPaths = [];
    this.mainPath = [];
    this.stageRemainingBase = [];
  }

  setLayout(spawns, exit, checkpoints = []) {
    this.spawns = Array.isArray(spawns) ? spawns.map((s) => ({ ...s })) : [{ ...spawns }];
    this.exit = { ...exit };
    this.checkpoints = checkpoints.map((c) => ({ ...c }));
    this.waypoints = [...this.checkpoints, this.exit];
  }

  createEmptyField() {
    return Array.from({ length: this.rows }, () => Array(this.cols).fill(Infinity));
  }

  inBounds(col, row) {
    return col >= 0 && col < this.cols && row >= 0 && row < this.rows;
  }

  computeDistanceFieldTo(target, blockedGrid, extraBlocked = null) {
    const dist = this.createEmptyField();
    const queue = [];
    let head = 0;

    dist[target.row][target.col] = 0;
    queue.push(target.col, target.row);

    while (head < queue.length) {
      const c = queue[head++];
      const r = queue[head++];
      const nextDist = dist[r][c] + 1;

      for (let i = 0; i < DIRS.length; i++) {
        const nc = c + DIRS[i].dc;
        const nr = r + DIRS[i].dr;
        if (!this.inBounds(nc, nr)) continue;
        if (dist[nr][nc] !== Infinity) continue;
        if (blockedGrid[nr][nc]) continue;
        if (extraBlocked && extraBlocked.col === nc && extraBlocked.row === nr) continue;

        dist[nr][nc] = nextDist;
        queue.push(nc, nr);
      }
    }

    return dist;
  }

  extractSegment(distField, start, goal) {
    if (!this.inBounds(start.col, start.row)) return [];
    if (distField[start.row][start.col] === Infinity) return [];

    const path = [{ col: start.col, row: start.row }];
    let c = start.col;
    let r = start.row;
    let prevDirIdx = -1;
    const maxSteps = this.cols * this.rows + 2;

    for (let step = 0; step < maxSteps; step++) {
      if (c === goal.col && r === goal.row) break;

      const curDist = distField[r][c];
      let bestC = -1;
      let bestR = -1;
      let bestDist = curDist;
      let bestDirIdx = -1;

      for (let i = 0; i < DIRS.length; i++) {
        const nc = c + DIRS[i].dc;
        const nr = r + DIRS[i].dr;
        if (!this.inBounds(nc, nr)) continue;
        const nd = distField[nr][nc];
        if (nd < bestDist) {
          bestDist = nd;
          bestC = nc;
          bestR = nr;
          bestDirIdx = i;
        } else if (nd === bestDist && nd < curDist && i === prevDirIdx) {
          bestC = nc;
          bestR = nr;
          bestDirIdx = i;
        }
      }

      if (bestC === -1) break;
      c = bestC;
      r = bestR;
      prevDirIdx = bestDirIdx;
      path.push({ col: c, row: r });
    }

    return path;
  }

  buildFullPathFrom(spawnCell, fields) {
    const full = [];
    let from = spawnCell;
    for (let i = 0; i < this.waypoints.length; i++) {
      const seg = this.extractSegment(fields[i], from, this.waypoints[i]);
      if (seg.length === 0) return [];
      if (full.length > 0) seg.shift();
      full.push(...seg);
      from = this.waypoints[i];
    }
    return full;
  }

  /** 更新所有阶段流场与全部入口路径 */
  recompute(blockedGrid) {
    this.stageFields = this.waypoints.map((wp) => this.computeDistanceFieldTo(wp, blockedGrid));
    this.distField = this.stageFields[this.stageFields.length - 1];
    this.mainPaths = this.spawns.map((sp) => this.buildFullPathFrom(sp, this.stageFields));
    this.mainPath = this.mainPaths[0] || [];

    this.stageRemainingBase = new Array(this.waypoints.length).fill(0);
    for (let i = this.waypoints.length - 2; i >= 0; i--) {
      const wp = this.waypoints[i];
      const nextDist = this.stageFields[i + 1][wp.row][wp.col];
      this.stageRemainingBase[i] = this.stageRemainingBase[i + 1] + (Number.isFinite(nextDist) ? nextDist : 0);
    }

    const totalLength = this.mainPaths.reduce((sum, p) => sum + Math.max(0, p.length - 1), 0);
    return {
      distField: this.distField,
      paths: this.mainPaths,
      path: this.mainPath,
      pathLength: totalLength,
    };
  }

  getNextCell(col, row, preferredDir = null, stageIdx = 0) {
    const field = this.stageFields[stageIdx] || this.distField;
    const goal = this.waypoints[stageIdx] || this.exit;
    if (!this.inBounds(col, row)) return null;
    if (col === goal.col && row === goal.row) return null;

    const curDist = field[row][col];
    let best = null;
    let bestDist = curDist;

    for (let i = 0; i < DIRS.length; i++) {
      const nc = col + DIRS[i].dc;
      const nr = row + DIRS[i].dr;
      if (!this.inBounds(nc, nr)) continue;
      const nd = field[nr][nc];
      if (nd < bestDist) {
        bestDist = nd;
        best = { col: nc, row: nr, dc: DIRS[i].dc, dr: DIRS[i].dr };
      } else if (
        nd === bestDist &&
        nd < curDist &&
        preferredDir &&
        DIRS[i].dc === preferredDir.dc &&
        DIRS[i].dr === preferredDir.dr
      ) {
        best = { col: nc, row: nr, dc: DIRS[i].dc, dr: DIRS[i].dr };
      }
    }

    return best;
  }

  getRemainingSteps(col, row, stageIdx = 0) {
    const field = this.stageFields[stageIdx] || this.distField;
    if (!this.inBounds(col, row)) return Infinity;
    const d = field[row][col];
    return d + (this.stageRemainingBase[stageIdx] || 0);
  }

  /** 放塔前预判所有入口的连通性 + 生成全部入口的预览路径 */
  evaluatePlacement(col, row, blockedGrid, activeEnemyCells = []) {
    if (!this.inBounds(col, row)) {
      return { valid: false, reason: '超出边界', previewPaths: [], previewPath: [] };
    }
    for (const sp of this.spawns) {
      if (sp.col === col && sp.row === row) {
        return { valid: false, reason: '不可封堵入口', previewPaths: [], previewPath: [] };
      }
    }
    if (col === this.exit.col && row === this.exit.row) {
      return { valid: false, reason: '不可封堵核心基地', previewPaths: [], previewPath: [] };
    }
    for (const cp of this.checkpoints) {
      if (cp.col === col && cp.row === row) {
        return { valid: false, reason: '不可封堵全息信标', previewPaths: [], previewPath: [] };
      }
    }
    if (blockedGrid[row][col]) {
      return { valid: false, reason: '该格不可建造', previewPaths: [], previewPath: [] };
    }
    for (const enemyCell of activeEnemyCells) {
      if (enemyCell.col === col && enemyCell.row === row) {
        return { valid: false, reason: '该格有敌方单位通行', previewPaths: [], previewPath: [] };
      }
    }

    const extra = { col, row };
    const previewFields = this.waypoints.map((wp) => this.computeDistanceFieldTo(wp, blockedGrid, extra));

    // 校验所有入口都能到达第一阶段目标
    for (const sp of this.spawns) {
      if (previewFields[0][sp.row][sp.col] === Infinity) {
        return { valid: false, reason: '无法完全封死路径', previewPaths: [], previewPath: [] };
      }
    }
    // 校验检查点之间的链路连通
    for (let i = 0; i < this.checkpoints.length; i++) {
      const cp = this.checkpoints[i];
      if (previewFields[i + 1][cp.row][cp.col] === Infinity) {
        return { valid: false, reason: '无法完全封死路径', previewPaths: [], previewPath: [] };
      }
    }

    // 校验场上所有存活地面怪物仍能抵达其当前阶段目标
    for (const enemyCell of activeEnemyCells) {
      const sIdx = enemyCell.stageIdx || 0;
      const field = previewFields[sIdx] || previewFields[previewFields.length - 1];
      if (this.inBounds(enemyCell.col, enemyCell.row) && field[enemyCell.row][enemyCell.col] === Infinity) {
        return { valid: false, reason: '无法封死场上怪物的路径', previewPaths: [], previewPath: [] };
      }
    }

    const previewPaths = this.spawns.map((sp) => this.buildFullPathFrom(sp, previewFields));
    const previewLength = previewPaths.reduce((sum, p) => sum + Math.max(0, p.length - 1), 0);
    return {
      valid: true,
      reason: '',
      previewPaths,
      previewPath: previewPaths[0] || [],
      previewLength,
    };
  }
}
