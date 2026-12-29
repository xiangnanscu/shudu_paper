import type { Grid, GridSize, SudokuPuzzle } from "../types/sudoku";
import { GRID_SPECS, getBlockCells, getBlockIndex } from "./grid";
import rawClassesCsv from "./sudoku-classes.csv?raw";
import rawClassesCsv6 from "./sudoku-classes-6x6.csv?raw";

export interface SudokuClassRecord {
  puzzle: string;
  solution: string;
  workload: number;
}

/**
 * 解析按工作量升序排好序的原始 CSV 表格数据
 * 列：puzzle,solution,工作量 (四宫格为 workloadNaked，六宫格为唯余 + 摒除模型的 workload)
 */
function parseClassesCsv(csv: string): SudokuClassRecord[] {
  const lines = csv.trim().split(/\r?\n/);
  const records: SudokuClassRecord[] = [];
  // 跳过第 0 行表头
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const parts = line.split(",");
    if (parts.length >= 3) {
      records.push({
        puzzle: parts[0],
        solution: parts[1],
        workload: parseFloat(parts[2]),
      });
    }
  }
  return records;
}

export const SUDOKU_CLASSES: Record<GridSize, SudokuClassRecord[]> = {
  4: parseClassesCsv(rawClassesCsv),
  6: parseClassesCsv(rawClassesCsv6),
};

// ---------------------------------------------------------------- 几何结构与对称变换群
function buildUnits(size: GridSize): number[][] {
  const idx = Array.from({ length: size }, (_, i) => i);
  return [
    ...idx.map((r) => idx.map((c) => r * size + c)),
    ...idx.map((c) => idx.map((r) => r * size + c)),
    ...idx.map((b) => getBlockCells(b, size).map(([r, c]) => r * size + c)),
  ];
}

function buildPeers(size: GridSize): number[][] {
  const p = Array.from({ length: size * size }, () => new Set<number>());
  for (const u of UNITS[size]) {
    for (const i of u) {
      for (const j of u) {
        if (i !== j) p[i].add(j);
      }
    }
  }
  return p.map((s) => [...s]);
}

/** 每种规格的全部行、列、宫单元（格子以行优先的一维下标表示） */
export const UNITS: Record<GridSize, number[][]> = { 4: buildUnits(4), 6: buildUnits(6) };

/** 每个格子的同行、同列、同宫格子 */
export const PEERS: Record<GridSize, number[][]> = { 4: buildPeers(4), 6: buildPeers(6) };

/** 根据一维盘面长度识别规格：16 格为四宫格，36 格为六宫格 */
function sizeOfCells(length: number): GridSize {
  return length === 36 ? 6 : 4;
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 随机行（列）重排：只在带内换行，或整带互换，保证宫结构不被破坏 */
function randomLinePerm(size: GridSize, bandSize: number, rng: () => number): number[] {
  const bands = shuffle(
    Array.from({ length: size / bandSize }, (_, b) => b),
    rng
  );
  return bands.flatMap((b) =>
    shuffle(
      Array.from({ length: bandSize }, (_, i) => b * bandSize + i),
      rng
    )
  );
}

/**
 * 随机格子位置变换：行重排 × 列重排 × 转置
 * 转置只适用于正方形宫（四宫格共 128 种）；六宫格的 2x3 宫转置后宫形会变，故不转置（共 3456 种）
 */
export function randomCellMap(size: GridSize, rng: () => number = Math.random): number[] {
  const { boxRows, boxCols } = GRID_SPECS[size];
  const rp = randomLinePerm(size, boxRows, rng);
  const cp = randomLinePerm(size, boxCols, rng);
  const transpose = boxRows === boxCols && rng() < 0.5;
  return Array.from({ length: size * size }, (_, i) => {
    const nr = rp[Math.floor(i / size)];
    const nc = cp[i % size];
    return transpose ? nc * size + nr : nr * size + nc;
  });
}

/** 随机数字重命名：dp[d-1] 为数字 d 的新名字 */
export function randomDigitPerm(size: GridSize, rng: () => number = Math.random): number[] {
  return shuffle(
    Array.from({ length: size }, (_, i) => i + 1),
    rng
  );
}

function popcount(x: number): number {
  let n = 0;
  for (; x; x &= x - 1) n++;
  return n;
}

// ---------------------------------------------------------------- 变换与求解
export function transform(str: string, m: number[], dp: number[]): string {
  const out = new Array(str.length);
  for (let i = 0; i < str.length; i++) {
    const d = str.charCodeAt(i) - 48;
    out[m[i]] = d ? dp[d - 1] : 0;
  }
  return out.join("");
}

export function instantiate(
  cls: { puzzle: string; solution: string },
  rng: () => number = Math.random
): { puzzle: string; solution: string } {
  const size = sizeOfCells(cls.puzzle.length);
  const m = randomCellMap(size, rng);
  const dp = randomDigitPerm(size, rng);
  return {
    puzzle: transform(cls.puzzle, m, dp),
    solution: transform(cls.solution, m, dp),
  };
}

/** 随机生成一个合法终盘：标准循环模式 + 随机行列重排与数字重命名 */
export function randomSolution(size: GridSize, rng: () => number = Math.random): Grid {
  const { boxRows, boxCols } = GRID_SPECS[size];
  let base = "";
  for (let r = 0; r < size; r++) {
    const offset = (r % boxRows) * boxCols + Math.floor(r / boxRows);
    for (let c = 0; c < size; c++) base += ((offset + c) % size) + 1;
  }
  return stringToGrid(transform(base, randomCellMap(size, rng), randomDigitPerm(size, rng)));
}

export function stringToGrid(str: string): Grid {
  const size = sizeOfCells(str.length);
  return Array.from({ length: size }, (_, r) =>
    Array.from(str.slice(r * size, (r + 1) * size), Number)
  );
}

export function gridToString(grid: Grid): string {
  return grid.map((row) => row.join("")).join("");
}

/**
 * 回溯求解，最多数到 limit 个解；返回 { count, first }
 */
export function solve(
  puzzle: string | number[],
  limit = 2
): { count: number; first: string | null } {
  const g = Array.from(puzzle, Number);
  const size = sizeOfCells(g.length);
  const peers = PEERS[size];
  const all = (1 << size) - 1;
  let count = 0;
  let first: string | null = null;
  const rec = () => {
    if (count >= limit) return;
    let best = -1;
    let bestMask = 0;
    let bestN = size + 1;
    for (let i = 0; i < g.length; i++) {
      if (g[i]) continue;
      let seen = 0;
      for (const j of peers[i]) if (g[j]) seen |= 1 << (g[j] - 1);
      const free = all & ~seen;
      const n = popcount(free);
      if (n < bestN) {
        bestN = n;
        best = i;
        bestMask = free;
        if (n === 0) return;
      }
    }
    if (best < 0) {
      count++;
      if (!first) first = g.join("");
      return;
    }
    for (let d = 0; d < size; d++) {
      if ((bestMask >> d) & 1) {
        g[best] = d + 1;
        rec();
        g[best] = 0;
      }
    }
  };
  rec();
  return { count, first };
}

/**
 * 计算工作量模型
 * mode: 'naked' 只用唯余法；'full' 唯余 + 摒除
 */
export function profile(
  puzzleDigits: number[],
  mode: "naked" | "full" = "naked"
): { widths: number[]; rounds: number; workload: number } {
  const cells = puzzleDigits.length;
  const size = sizeOfCells(cells);
  const cand = new Array(cells).fill((1 << size) - 1);
  const placed = new Array(cells).fill(false);
  const place = (i: number, d: number) => {
    const bit = 1 << (d - 1);
    if (!(cand[i] & bit)) throw new Error("inconsistent puzzle");
    cand[i] = bit;
    placed[i] = true;
    for (const j of PEERS[size][i]) cand[j] &= ~bit;
  };
  for (let i = 0; i < cells; i++) {
    if (puzzleDigits[i]) place(i, puzzleDigits[i]);
  }

  let remaining = placed.filter((x) => !x).length;
  const widths: number[] = [];
  let cost = 0;
  while (remaining > 0) {
    const moves = new Map<number, number>();
    for (let i = 0; i < cells; i++) {
      if (!placed[i] && popcount(cand[i]) === 1) {
        moves.set(i, Math.log2(cand[i]) + 1);
      }
    }
    if (mode === "full") {
      for (const u of UNITS[size]) {
        for (let d = 0; d < size; d++) {
          let cnt = 0;
          let last = -1;
          for (const i of u) {
            if ((cand[i] >> d) & 1) {
              cnt++;
              last = i;
            }
          }
          if (cnt === 1 && !placed[last] && !moves.has(last)) {
            moves.set(last, d + 1);
          }
        }
      }
    }
    if (moves.size === 0) {
      throw new Error("stuck: needs a technique beyond singles");
    }
    const n = moves.size;
    cost += n * (1 + Math.log(remaining / n));
    widths.push(n);
    for (const [i, d] of moves) place(i, d);
    remaining -= n;
  }
  return {
    widths,
    rounds: widths.length,
    workload: Math.round(cost * 1e4) / 1e4,
  };
}

// ---------------------------------------------------------------- 动态分档切片算法
/**
 * 根据当前分档制（totalTiers）与指定档位（tierIndex: 0 到 totalTiers - 1），
 * 计算对应的类库索引区间 [startIndex, endIndex)
 */
export function getTierSlice(
  tierIndex: number,
  totalTiers: number,
  gridSize: GridSize = 4
): { start: number; end: number; count: number } {
  const total = SUDOKU_CLASSES[gridSize].length;
  const clampedTotal = Math.max(1, totalTiers);
  const clampedIndex = Math.max(0, Math.min(clampedTotal - 1, tierIndex));
  const start = Math.floor((clampedIndex * total) / clampedTotal);
  const end = Math.floor(((clampedIndex + 1) * total) / clampedTotal);
  return { start, end, count: end - start };
}

// ---------------------------------------------------------------- 数独主引擎
export class SudokuEngine {
  /**
   * 检查在 (r, c) 填入 val 是否合法（满足行、列、宫规则）
   */
  static isValid(grid: Grid, r: number, c: number, val: number): boolean {
    const size = grid.length as GridSize;
    for (let i = 0; i < size; i++) {
      if (grid[r][i] === val || grid[i][c] === val) return false;
    }
    if (
      getBlockCells(getBlockIndex(r, c, size), size).some(([br, bc]) => grid[br][bc] === val)
    ) {
      return false;
    }
    return true;
  }

  /**
   * 统计解的数量，用来严格保障唯一解
   */
  static countSolutions(grid: Grid, limit = 2): number {
    return solve(gridToString(grid), limit).count;
  }

  /**
   * 获取按工作量升序排列的全部类库数据
   */
  static getAllClasses(gridSize: GridSize = 4): SudokuClassRecord[] {
    return SUDOKU_CLASSES[gridSize];
  }

  /**
   * 核心出题方法：根据动态难度档位生成试题
   *
   * @param tierIndex 当前档位索引 (0 到 totalTiers - 1)
   * @param totalTiers 总档位数 (默认 6，可调整为 3、5 档等)
   * @param tierName 档位名称（如 "简单", "适中", "4级", "6级" 等）
   * @param id 题目编号
   * @param usedIndices 本试卷已使用的题目索引集合，避免试卷内拓扑重复
   * @param gridSize 宫格规格 (4 四宫格 / 6 六宫格)
   * @param rng 随机数生成器
   */
  static generatePuzzleByDynamicTier(
    tierIndex: number,
    totalTiers = 6,
    tierName = "",
    id = 1,
    usedIndices?: Set<number>,
    gridSize: GridSize = 4,
    rng: () => number = Math.random
  ): SudokuPuzzle {
    const { start, end } = getTierSlice(tierIndex, totalTiers, gridSize);

    // 候选索引列表：优先选本套卷子尚未用过的等价类
    let chosenIdx: number;
    const candidates: number[] = [];
    if (usedIndices) {
      for (let i = start; i < end; i++) {
        if (!usedIndices.has(i)) candidates.push(i);
      }
    }

    if (candidates.length > 0) {
      chosenIdx = candidates[Math.floor(rng() * candidates.length)];
    } else {
      chosenIdx = start + Math.floor(rng() * (end - start));
    }

    if (usedIndices) {
      usedIndices.add(chosenIdx);
    }

    const cls = SUDOKU_CLASSES[gridSize][chosenIdx];
    // 随机施加对称与数字置换变换
    const inst = instantiate(cls, rng);

    // 计算实际已知数（线索数）
    let cluesCount = 0;
    for (let i = 0; i < inst.puzzle.length; i++) {
      if (inst.puzzle[i] !== "0") cluesCount++;
    }

    const puzzleGrid = stringToGrid(inst.puzzle);
    const solutionGrid = stringToGrid(inst.solution);

    return {
      id,
      targetClues: cluesCount,
      cluesCount,
      puzzle: puzzleGrid,
      solution: solutionGrid,
      ...(gridSize === 4 ? { workloadNaked: cls.workload } : { workload: cls.workload }),
      tierIndex,
      totalTiers,
      tierName,
    };
  }

  /**
   * 兼容方法：快速生成试题
   */
  static generatePuzzle(
    targetCluesOrTier: number | string = "medium",
    id = 1
  ): SudokuPuzzle {
    let tierIndex = 1;
    const totalTiers = 3;
    if (typeof targetCluesOrTier === "number") {
      if (targetCluesOrTier >= 9) tierIndex = 0;
      else if (targetCluesOrTier >= 6) tierIndex = 1;
      else tierIndex = 2;
    } else if (targetCluesOrTier === "easy") {
      tierIndex = 0;
    } else if (targetCluesOrTier === "hard") {
      tierIndex = 2;
    } else {
      tierIndex = 1;
    }
    return SudokuEngine.generatePuzzleByDynamicTier(
      tierIndex,
      totalTiers,
      tierIndex === 0 ? "简单" : tierIndex === 1 ? "适中" : "困难",
      id
    );
  }

  /**
   * 4x4 数独的 12 个基本单元定义（4行、4列、4宫）
   */
  static getUnits(): [number, number][][] {
    const units: [number, number][][] = [];
    for (let r = 0; r < 4; r++) {
      units.push([[r, 0], [r, 1], [r, 2], [r, 3]]);
    }
    for (let c = 0; c < 4; c++) {
      units.push([[0, c], [1, c], [2, c], [3, c]]);
    }
    for (let b = 0; b < 4; b++) {
      const br = Math.floor(b / 2) * 2;
      const bc = (b % 2) * 2;
      units.push([[br, bc], [br, bc + 1], [br + 1, bc], [br + 1, bc + 1]]);
    }
    return units;
  }

  /**
   * 兼容保留：两格假设特征分析
   */
  static analyzeHypothesisFeatures(
    puzzle: Grid,
    solution: Grid
  ): {
    has1HoleUnit: boolean;
    directCount: number;
    deepCount: number;
    rowDirectCount: number;
    rowDeepCount: number;
  } {
    const units = SudokuEngine.getUnits();
    let has1HoleUnit = false;
    let directCount = 0;
    let deepCount = 0;
    let rowDirectCount = 0;
    let rowDeepCount = 0;

    for (let uIdx = 0; uIdx < units.length; uIdx++) {
      const cells = units[uIdx];
      const empty = cells.filter(([r, c]) => puzzle[r][c] === 0);
      if (empty.length === 1) {
        has1HoleUnit = true;
      } else if (empty.length === 2) {
        const [c1, c2] = empty;
        const v1Corr = solution[c1[0]][c1[1]];
        const v2Corr = solution[c2[0]][c2[1]];

        const v1Wrong = v2Corr;
        const v2Wrong = v1Corr;

        const valid1 = SudokuEngine.isValid(puzzle, c1[0], c1[1], v1Wrong);
        const valid2 = SudokuEngine.isValid(puzzle, c2[0], c2[1], v2Wrong);

        const isDirect = !valid1 || !valid2;

        if (isDirect) {
          directCount++;
          if (uIdx < 4) rowDirectCount++;
        } else {
          deepCount++;
          if (uIdx < 4) rowDeepCount++;
        }
      }
    }

    return {
      has1HoleUnit,
      directCount,
      deepCount,
      rowDirectCount,
      rowDeepCount,
    };
  }

  /**
   * 兼容保留：假设专题出题
   */
  static generateHypothesisPuzzle(
    targetType: "direct" | "deep",
    id = 1
  ): SudokuPuzzle {
    const puzzle = SudokuEngine.generatePuzzleByDynamicTier(1, 3, "适中", id);
    puzzle.hypoType = targetType;
    return puzzle;
  }
}
