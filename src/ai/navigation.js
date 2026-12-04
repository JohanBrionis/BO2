import { ARENA, blocked } from '../gameplay/arena.js';
import { RULES } from '../data/rules.js';

const CELL = .5;
const COLS = Math.floor((ARENA.maxX - ARENA.minX) / CELL);
const ROWS = Math.floor((ARENA.maxZ - ARENA.minZ) / CELL);
const TOTAL = COLS * ROWS;
const RADIUS = RULES.zombieRadius + .025;

export class FlowField {
  constructor(arena) {
    this.arena = arena;
    this.free = new Uint8Array(TOTAL);
    this.edges = new Int16Array(TOTAL * 4);
    this.distance = new Int16Array(TOTAL);
    this.toward = new Int16Array(TOTAL);
    this.queue = new Int16Array(TOTAL);
    this.rebuildGrid();
  }

  x(index) { return ARENA.minX + (index % COLS + .5) * CELL; }
  z(index) { return ARENA.minZ + (Math.floor(index / COLS) + .5) * CELL; }

  cell(x, z) {
    const col = Math.min(COLS - 1, Math.max(0, Math.floor((x - ARENA.minX) / CELL)));
    const row = Math.min(ROWS - 1, Math.max(0, Math.floor((z - ARENA.minZ) / CELL)));
    return row * COLS + col;
  }

  rebuildGrid() {
    this.target = -1;
    this.edges.fill(-1);
    for (let i = 0; i < TOTAL; i++) {
      this.free[i] = Number(!blocked(this.arena, this.x(i), this.z(i), RADIUS));
    }
    for (let i = 0; i < TOTAL; i++) {
      if (!this.free[i]) continue;
      const x = this.x(i), z = this.z(i);
      // Check the midpoint as well as the adjacent cell for narrow obstacles.
      const right = i + 1, below = i + COLS;
      if (i % COLS < COLS - 1 && this.free[right] && !blocked(this.arena, x + CELL / 2, z, RADIUS)) {
        this.edges[i * 4] = right;
        this.edges[right * 4 + 1] = i;
      }
      if (below < TOTAL && this.free[below] && !blocked(this.arena, x, z + CELL / 2, RADIUS)) {
        this.edges[i * 4 + 2] = below;
        this.edges[below * 4 + 3] = i;
      }
    }
  }

  nearest(x, z, linked = false) {
    const origin = this.cell(x, z);
    if (this.free[origin] && (!linked || this.distance[origin] >= 0)) return origin;
    const col = origin % COLS, row = Math.floor(origin / COLS);
    let best = -1, distance = Infinity;
    for (let r = Math.max(0, row - 2); r <= Math.min(ROWS - 1, row + 2); r++) {
      for (let c = Math.max(0, col - 2); c <= Math.min(COLS - 1, col + 2); c++) {
        const i = r * COLS + c;
        if (!this.free[i] || (linked && this.distance[i] < 0)) continue;
        const metric = (this.x(i) - x) ** 2 + (this.z(i) - z) ** 2;
        if (metric < distance) { best = i; distance = metric; }
      }
    }
    return best;
  }

  update(x, z) {
    const target = this.nearest(x, z);
    if (target === this.target) return;
    this.target = target;
    this.distance.fill(-1);
    this.toward.fill(-1);
    if (target < 0) return;
    let end = 1;
    this.queue[0] = target;
    this.distance[target] = 0;
    for (let head = 0; head < end; head++) {
      const cell = this.queue[head];
      for (let e = cell * 4; e < cell * 4 + 4; e++) {
        const neighbor = this.edges[e];
        if (neighbor < 0 || this.distance[neighbor] >= 0) continue;
        this.distance[neighbor] = this.distance[cell] + 1;
        this.toward[neighbor] = cell;
        this.queue[end++] = neighbor;
      }
    }
  }

  waypoint(x, z) {
    const cell = this.cell(x, z);
    if (this.distance[cell] < 0) return this.nearest(x, z, true);
    return this.toward[cell];
  }

  canReach(x, z) {
    return this.distance[this.cell(x, z)] >= 0;
  }
}
