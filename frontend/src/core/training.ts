import type { Grid, GridSize, SymbolType } from "../types/sudoku";
import type {
  TrainingQuestion,
  TrainingTechnique,
  TrainingMode,
  TrainingHintStep,
  LaserBeam,
} from "../types/training";
import { SYMBOL_SETS } from "./symbols";
import { randomSolution } from "./engine";
import { GRID_SPECS, digitsOf, emptyGrid, getBlockCells, getBlockIndex } from "./grid";

/** 各规格下宫的方位名称 */
const BLOCK_NAMES: Record<GridSize, string[]> = {
  4: ["左上角", "右上角", "左下角", "右下角"],
  6: ["左上角", "右上角", "左侧中间", "右侧中间", "左下角", "右下角"],
};

/** 宫的形状名称，如 2x2、2x3 */
export function getBoxShapeName(size: GridSize): string {
  const { boxRows, boxCols } = GRID_SPECS[size];
  return `${boxRows}x${boxCols}`;
}

/**
 * 格式化符号名称（数字、水果、动物等）
 */
export function getSymbolName(val: number, symbolType: SymbolType): string {
  const symbol = SYMBOL_SETS[symbolType]?.[val] || String(val);
  switch (symbolType) {
    case "fruits": {
      const names = ["苹果", "香蕉", "葡萄", "草莓", "西瓜", "菠萝"];
      return `${symbol} ${names[val - 1] || ""}`;
    }
    case "animals": {
      const names = ["小猫", "小狗", "小兔", "熊猫", "青蛙", "老虎"];
      return `${symbol} ${names[val - 1] || ""}`;
    }
    case "shapes": {
      const names = ["圆圈", "三角", "方块", "五角星", "菱形", "十字"];
      return `${symbol} ${names[val - 1] || ""}`;
    }
    case "letters":
      return `字母 ${symbol}`;
    default:
      return `数字 ${symbol}`;
  }
}

/**
 * 生成【唯余法 (Naked Single)】专项训练题
 *
 * 特征：目标格所在十字行、列或所在宫，已经聚集了其余全部不同的数（四宫格 3 个，六宫格 5 个），使得该格仅剩唯一候选数！
 */
export function generateNakedSingleQuestion(
  symbolType: SymbolType = "numbers",
  size: GridSize = 4,
  rng = Math.random
): TrainingQuestion {
  const solution = randomSolution(size, rng);
  const targetR = Math.floor(rng() * size);
  const targetC = Math.floor(rng() * size);
  const targetValue = solution[targetR][targetC];
  const blockIdx = getBlockIndex(targetR, targetC, size);
  const targetBlockCells = getBlockCells(blockIdx, size);

  // 初始化全空盘面
  const puzzle: Grid = emptyGrid(size);

  // 必须看到的其他数字（四宫格 3 个，六宫格 5 个）
  const otherDigits = digitsOf(size).filter((d) => d !== targetValue);

  // 唯余形态：50% 直观同区域集中 (如整行、整列或整宫只缺一格)，50% 十字交叉启发式 (行、列、宫各提供部分)
  const isStraightLine = rng() < 0.5;

  if (isStraightLine) {
    // 随机选择同区域：行、列或宫
    const typeChoice = Math.floor(rng() * 3);
    if (typeChoice === 0) {
      // 整行唯余：填满本行其他格
      for (let c = 0; c < size; c++) {
        if (c !== targetC) puzzle[targetR][c] = solution[targetR][c];
      }
    } else if (typeChoice === 1) {
      // 整列唯余：填满本列其他格
      for (let r = 0; r < size; r++) {
        if (r !== targetR) puzzle[r][targetC] = solution[r][targetC];
      }
    } else {
      // 整宫唯余：填满本宫其他格
      for (const [r, c] of targetBlockCells) {
        if (r !== targetR || c !== targetC) {
          puzzle[r][c] = solution[r][c];
        }
      }
    }
  } else {
    // 十字交叉唯余：行、列、宫各自贡献已知数，汇聚排除
    // 目标：确保 peer 内出现 otherDigits 的每一个数字
    const neededDigits = new Set(otherDigits);

    // 收集所有同行、同列、同宫的候选格子
    const peerCells: Array<{ r: number; c: number; val: number }> = [];
    for (let c = 0; c < size; c++) {
      if (c !== targetC) peerCells.push({ r: targetR, c, val: solution[targetR][c] });
    }
    for (let r = 0; r < size; r++) {
      if (r !== targetR) peerCells.push({ r, c: targetC, val: solution[r][targetC] });
    }
    for (const [r, c] of targetBlockCells) {
      if (r !== targetR && c !== targetC) {
        peerCells.push({ r, c, val: solution[r][c] });
      }
    }

    // 打乱顺序，按需点亮已知数
    peerCells.sort(() => rng() - 0.5);
    for (const cell of peerCells) {
      if (neededDigits.has(cell.val)) {
        puzzle[cell.r][cell.c] = cell.val;
        neededDigits.delete(cell.val);
      }
    }
    // 如果碰巧还没集齐，强行补齐
    if (neededDigits.size > 0) {
      for (const d of neededDigits) {
        const found = peerCells.find((c) => c.val === d);
        if (found) puzzle[found.r][found.c] = found.val;
      }
    }
  }

  // 偶尔在盘面其他无关区域添加 1-2 个散落已知数，增强真实感
  if (rng() > 0.4) {
    const emptyUnrelated: Array<[number, number]> = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (
          puzzle[r][c] === 0 &&
          (r !== targetR || c !== targetC) &&
          r !== targetR &&
          c !== targetC &&
          getBlockIndex(r, c, size) !== blockIdx
        ) {
          emptyUnrelated.push([r, c]);
        }
      }
    }
    if (emptyUnrelated.length > 0) {
      const [er, ec] = emptyUnrelated[Math.floor(rng() * emptyUnrelated.length)];
      puzzle[er][ec] = solution[er][ec];
    }
  }

  // 提取 peer 已有数字
  const rowNumbers: number[] = [];
  for (let c = 0; c < size; c++) {
    if (puzzle[targetR][c] > 0) rowNumbers.push(puzzle[targetR][c]);
  }
  const colNumbers: number[] = [];
  for (let r = 0; r < size; r++) {
    if (puzzle[r][targetC] > 0) colNumbers.push(puzzle[r][targetC]);
  }
  const blockNumbers: number[] = [];
  for (const [r, c] of targetBlockCells) {
    if (puzzle[r][c] > 0) blockNumbers.push(puzzle[r][c]);
  }
  const seenSet = new Set<number>([...rowNumbers, ...colNumbers, ...blockNumbers]);
  const seenNumbers = Array.from(seenSet).sort((a, b) => a - b);

  // 动态生成生动形象的 3 级引导
  const targetSymbol = getSymbolName(targetValue, symbolType);
  const seenSymbols = seenNumbers.map((v) => getSymbolName(v, symbolType)).join("、");

  const hints: TrainingHintStep[] = [
    {
      level: 1,
      title: "观察目标格子",
      description: `看高亮闪烁的这个小格子（第 ${targetR + 1} 行第 ${targetC + 1} 列），仔细看看它的行、列和同一个 ${getBoxShapeName(size)} 宫格里，已经住下了哪些伙伴？`,
    },
    {
      level: 2,
      title: "开启十字雷达",
      description: `十字雷达扫描中！它的同行、同列和同宫已经出现了：【${seenSymbols}】。${size} 样伙伴里已经来了 ${size - 1} 样！`,
    },
    {
      level: 3,
      title: "唯余锁定唯一解",
      description: `太棒了！因为${GRID_SPECS[size].name}每行、每列、每个宫都必须有 1~${size}，既然其他 ${size - 1} 个都齐了，那这个格子只剩下唯一的可能——必须填【${targetSymbol}】！`,
    },
  ];

  return {
    id: `naked_${Date.now()}_${Math.floor(rng() * 1000)}`,
    technique: "naked_single",
    puzzle,
    solution,
    targetCell: { r: targetR, c: targetC },
    targetValue,
    nakedDetails: {
      rowNumbers,
      colNumbers,
      blockNumbers,
      seenNumbers,
      missingNumber: targetValue,
    },
    hints,
  };
}

/**
 * 生成【摒除法 (Hidden Single / 排除法)】专项训练题
 *
 * 特征：聚焦某一个区域（最形象的是宫），目标是为某个数字 targetDigit 找家。
 * 该宫内的其他空格被外部同行/同列已有的该数字发射“激光”封锁，只剩一个唯一安全格子！
 */
export function generateHiddenSingleQuestion(
  symbolType: SymbolType = "numbers",
  size: GridSize = 4,
  rng = Math.random
): TrainingQuestion {
  const solution = randomSolution(size, rng);

  // 随机挑选一个宫作为目标城堡
  const targetBlockIdx = Math.floor(rng() * size);
  const blockCoords = getBlockCells(targetBlockIdx, size);

  // 随机选定目标数字 targetDigit (1..size)
  const targetDigit = Math.floor(rng() * size) + 1;

  // 在目标宫中定位 targetDigit 所在的格子，它就是唯一的正解目标格
  let targetCell = { r: 0, c: 0 };
  for (const [r, c] of blockCoords) {
    if (solution[r][c] === targetDigit) {
      targetCell = { r, c };
      break;
    }
  }

  // 目标宫内的其他格子
  const otherBlockCells = blockCoords.filter(
    ([r, c]) => !(r === targetCell.r && c === targetCell.c)
  );

  // 初始化盘面
  const puzzle: Grid = emptyGrid(size);

  // 构建激光束与封锁空格
  const laserBeams: LaserBeam[] = [];
  const blockedCellsInUnit: Array<{ r: number; c: number }> = [];

  // 目标宫内随机放几个已知数（非 targetDigit），其余空格由外部激光封锁
  // 四宫格放 0~1 个；六宫格放 1~3 个，保证总有空格需要激光来排除
  const clueCount =
    size === 4 ? (rng() > 0.3 ? 1 : 0) : 1 + Math.floor(rng() * 3);
  const shuffledOthers = [...otherBlockCells].sort(() => rng() - 0.5);
  for (const [r, c] of shuffledOthers.slice(0, clueCount)) {
    puzzle[r][c] = solution[r][c];
  }
  const needLaserCells = otherBlockCells.filter(([r, c]) => puzzle[r][c] === 0);

  // 同一个外部数字可能封锁宫内多个空格，合并为一束激光
  const addLaser = (
    sourceR: number,
    sourceC: number,
    direction: "row" | "col",
    cell: { r: number; c: number }
  ) => {
    puzzle[sourceR][sourceC] = targetDigit;
    const existing = laserBeams.find(
      (l) => l.sourceR === sourceR && l.sourceC === sourceC && l.direction === direction
    );
    if (existing) {
      existing.blockedCells.push(cell);
      return;
    }
    laserBeams.push({
      sourceR,
      sourceC,
      val: targetDigit,
      direction,
      lineIndex: direction === "row" ? sourceR : sourceC,
      blockedCells: [cell],
    });
  };

  for (const [r, c] of needLaserCells) {
    blockedCellsInUnit.push({ r, c });

    // 寻找外部的 targetDigit 来发射激光：优先同行；目标格所在行没有外部 targetDigit，改用同列
    const laserCol = solution[r].indexOf(targetDigit);
    if (getBlockIndex(r, laserCol, size) !== targetBlockIdx) {
      addLaser(r, laserCol, "row", { r, c });
    } else {
      const laserRow = solution.findIndex((row) => row[c] === targetDigit);
      addLaser(laserRow, c, "col", { r, c });
    }
  }

  // 偶尔在无关角落放 1 个已知数，让盘面看起来自然丰富
  if (rng() > 0.5) {
    const unrelatedCells: Array<[number, number]> = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (
          puzzle[r][c] === 0 &&
          getBlockIndex(r, c, size) !== targetBlockIdx &&
          !(r === targetCell.r || c === targetCell.c)
        ) {
          unrelatedCells.push([r, c]);
        }
      }
    }
    if (unrelatedCells.length > 0) {
      const [ur, uc] = unrelatedCells[Math.floor(rng() * unrelatedCells.length)];
      puzzle[ur][uc] = solution[ur][uc];
    }
  }

  // 目标区域原本所有的空格
  const emptyCellsInUnit: Array<{ r: number; c: number }> = [
    { r: targetCell.r, c: targetCell.c },
    ...blockedCellsInUnit,
  ];

  // 动态生成生动形象的 3 级引导
  const targetSymbol = getSymbolName(targetDigit, symbolType);
  const blockName = BLOCK_NAMES[size][targetBlockIdx];

  const hints: TrainingHintStep[] = [
    {
      level: 1,
      title: "寻找目标与小城堡",
      description: `请注意看【${blockName}】的 ${getBoxShapeName(size)} 小城堡！这个小城堡里还缺【${targetSymbol}】。它应该住进哪个房间呢？`,
    },
    {
      level: 2,
      title: "发射摒除探照光！",
      description: `发射探照激光！看外部其他格子已经有的【${targetSymbol}】，沿着行或列发射出红色的警戒线，穿过了城堡里的其他空格！那些空格都被封锁了，绝对不能再填【${targetSymbol}】！`,
    },
    {
      level: 3,
      title: "锁定唯一的安全房间",
      description: `奇迹发生啦！小城堡里其他空格全被激光扫到封锁了，唯独只有（第 ${targetCell.r + 1} 行第 ${targetCell.c + 1} 列）这个安全房间没有被扫到！所以【${targetSymbol}】必须填在这里！`,
    },
  ];

  return {
    id: `hidden_${Date.now()}_${Math.floor(rng() * 1000)}`,
    technique: "hidden_single",
    puzzle,
    solution,
    targetCell,
    targetValue: targetDigit,
    hiddenDetails: {
      unitType: "block",
      unitIndex: targetBlockIdx,
      targetDigit,
      laserBeams,
      emptyCellsInUnit,
      blockedCellsInUnit,
    },
    hints,
  };
}

/**
 * 根据所选模式生成一道训练题
 */
export function generateTrainingQuestion(
  mode: TrainingMode,
  symbolType: SymbolType = "numbers",
  size: GridSize = 4,
  rng = Math.random
): TrainingQuestion {
  if (mode === "naked") {
    return generateNakedSingleQuestion(symbolType, size, rng);
  } else if (mode === "hidden") {
    return generateHiddenSingleQuestion(symbolType, size, rng);
  } else {
    // 综合随机实战 50% 唯余, 50% 摒除
    return rng() < 0.5
      ? generateNakedSingleQuestion(symbolType, size, rng)
      : generateHiddenSingleQuestion(symbolType, size, rng);
  }
}
