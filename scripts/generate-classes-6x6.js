'use strict';
/**
 * 预构建六宫格（6×6，2 行 × 3 列宫）CSV 题库脚本
 * 运行方式: node scripts/generate-classes-6x6.js
 *
 * 六宫格题目空间过大，无法像四宫格那样穷举等价类，因此采用抽样：
 *   1. 随机终盘，随机挖空到目标线索数，过程中始终保证唯一解；
 *   2. 用与四宫格相同的分轮工作量模型打分，但采用 full 口径（唯余 + 摒除），
 *      仅靠这两种技巧推不完的题直接丢弃，保证孩子不需要猜；
 *   3. 把工作量区间等分为若干段，每段取相同数量的题，使各难度档的递进均匀；
 *   4. 按工作量升序写出。
 * 随机种子固定，重复运行结果一致。
 */
const fs = require('fs');
const path = require('path');

const N = 6;
const BOX_ROWS = 2;
const BOX_COLS = 3;
const CELLS = N * N;
const ALL = (1 << N) - 1;

const BINS = 60;
const PER_BIN = 50;
const MIN_CLUES = 8;
const MAX_CLUES = 26; // 最简单的题约 10 个空格
const SAMPLES = 90000;

// ---------------------------------------------------------------- 随机数 (mulberry32)
let seed = 20260606;
function rng() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const range = (n) => Array.from({ length: n }, (_, i) => i);

// ---------------------------------------------------------------- 几何
const UNITS = [
  ...range(N).map((r) => range(N).map((c) => r * N + c)),
  ...range(N).map((c) => range(N).map((r) => r * N + c)),
  ...range(N).map((b) => {
    const perBand = N / BOX_COLS;
    const br = Math.floor(b / perBand) * BOX_ROWS;
    const bc = (b % perBand) * BOX_COLS;
    return range(N).map((i) => (br + Math.floor(i / BOX_COLS)) * N + bc + (i % BOX_COLS));
  }),
];

const PEERS = range(CELLS).map((i) => [
  ...new Set(UNITS.filter((u) => u.includes(i)).flat().filter((j) => j !== i)),
]);

function popcount(x) {
  let n = 0;
  for (; x; x &= x - 1) n++;
  return n;
}

// ---------------------------------------------------------------- 求解与工作量
/** 回溯求解，最多数到 limit 个解；候选数按随机顺序尝试，因此也用于生成随机终盘 */
function solve(puzzle, limit) {
  const g = puzzle.slice();
  let count = 0;
  let first = null;
  const rec = () => {
    if (count >= limit) return;
    let best = -1;
    let bestMask = 0;
    let bestN = N + 1;
    for (let i = 0; i < CELLS; i++) {
      if (g[i]) continue;
      let seen = 0;
      for (const j of PEERS[i]) if (g[j]) seen |= 1 << (g[j] - 1);
      const free = ALL & ~seen;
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
      if (!first) first = g.slice();
      return;
    }
    for (const d of shuffle(range(N))) {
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

/** 唯余 + 摒除模型的工作量（公式见 sudoku4x4-engine.js 文件头）；推不完时返回 null */
function fullWorkload(puzzle) {
  const cand = new Array(CELLS).fill(ALL);
  const placed = new Array(CELLS).fill(false);
  const place = (i, d) => {
    const bit = 1 << (d - 1);
    cand[i] = bit;
    placed[i] = true;
    for (const j of PEERS[i]) cand[j] &= ~bit;
  };
  puzzle.forEach((d, i) => d && place(i, d));

  let remaining = placed.filter((x) => !x).length;
  let cost = 0;
  while (remaining > 0) {
    const moves = new Map();
    for (let i = 0; i < CELLS; i++) {
      if (!placed[i] && popcount(cand[i]) === 1) moves.set(i, Math.log2(cand[i]) + 1);
    }
    for (const u of UNITS) {
      for (let d = 0; d < N; d++) {
        const spots = u.filter((i) => (cand[i] >> d) & 1);
        if (spots.length === 1 && !placed[spots[0]] && !moves.has(spots[0])) {
          moves.set(spots[0], d + 1);
        }
      }
    }
    const n = moves.size;
    if (n === 0) return null;
    cost += n * (1 + Math.log(remaining / n));
    for (const [i, d] of moves) place(i, d);
    remaining -= n;
  }
  return Math.round(cost * 1e4) / 1e4;
}

// ---------------------------------------------------------------- 抽样
console.log('Sampling 6x6 puzzles...');
const t0 = Date.now();
const pool = new Map();
for (let k = 0; k < SAMPLES; k++) {
  const solution = solve(new Array(CELLS).fill(0), 1).first;
  const target = MIN_CLUES + Math.floor(rng() * (MAX_CLUES - MIN_CLUES + 1));
  const puzzle = solution.slice();
  let clues = CELLS;
  for (const i of shuffle(range(CELLS))) {
    if (clues <= target) break;
    const v = puzzle[i];
    puzzle[i] = 0;
    if (solve(puzzle, 2).count === 1) clues--;
    else puzzle[i] = v;
  }
  const workload = fullWorkload(puzzle);
  if (workload === null) continue;
  pool.set(puzzle.join(''), { puzzle: puzzle.join(''), solution: solution.join(''), workload });
}
const byWorkload = (a, b) => a.workload - b.workload || (a.puzzle < b.puzzle ? -1 : 1);
const sorted = [...pool.values()].sort(byWorkload);
console.log(`Kept ${sorted.length}/${SAMPLES} solvable samples in ${Date.now() - t0} ms`);

// 工作量最高的尾部题目稀少，截到第 99.8 百分位再等分，保证每段都能取满
const lo = sorted[0].workload;
const hi = sorted[Math.floor(sorted.length * 0.998)].workload;
const bins = range(BINS).map(() => []);
for (const item of sorted) {
  if (item.workload > hi) break;
  bins[Math.min(BINS - 1, Math.floor(((item.workload - lo) / (hi - lo)) * BINS))].push(item);
}
const short = bins.findIndex((b) => b.length < PER_BIN);
if (short >= 0) throw new Error(`bin ${short} has only ${bins[short].length} puzzles, raise SAMPLES`);
const picked = bins.flatMap((b) => shuffle(b).slice(0, PER_BIN)).sort(byWorkload);

for (let t = 0; t < 6; t++) {
  const part = picked.slice((t * picked.length) / 6, ((t + 1) * picked.length) / 6);
  const blanks = part.map((p) => p.puzzle.split('0').length - 1).sort((a, b) => a - b);
  console.log(
    `  tier ${t + 1}/6: workload ${part[0].workload} ~ ${part[part.length - 1].workload}, ` +
      `blanks ${blanks[0]} ~ ${blanks[blanks.length - 1]} (median ${blanks[blanks.length >> 1]})`
  );
}

const outPath = path.resolve(__dirname, '../frontend/src/core/sudoku-classes-6x6.csv');
const rows = ['puzzle,solution,workload', ...picked.map((p) => `${p.puzzle},${p.solution},${p.workload}`)];
fs.writeFileSync(outPath, rows.join('\n') + '\n', 'utf8');
console.log(`Successfully wrote ${outPath} (${(fs.statSync(outPath).size / 1024).toFixed(1)} KB, ${picked.length} rows)`);
