import type { Grid, GridSize, SudokuPuzzle } from "../types/sudoku";

/**
 * 宫格规格：四宫格 (4x4，2x2 宫) 与六宫格 (6x6，2 行 x 3 列宫)
 * 所有与盘面大小有关的常量统一收敛在这里，组件与算法只按规格渲染/计算
 */
export interface GridSpec {
  size: GridSize;
  boxRows: number; // 每宫行数
  boxCols: number; // 每宫列数
  name: string; // 完整名称
  shortName: string; // 记录标签等处的短名称
  puzzlesPerRow: number; // A4 试卷每行题数
  rowOptions: readonly number[]; // A4 试卷可选行数
  defaultRows: number;
  defaultTitle: string;
  defaultSubtitle: string;
  // A4 试卷盘面尺寸与字号：行数 -> [盘面边长 px, 字号 px]
  boardMetrics: Readonly<Record<number, readonly [number, number]>>;
}

export const GRID_SPECS: Record<GridSize, GridSpec> = {
  4: {
    size: 4,
    boxRows: 2,
    boxCols: 2,
    name: "四宫格",
    shortName: "四宫",
    puzzlesPerRow: 3,
    rowOptions: [2, 3, 4, 5],
    defaultRows: 2,
    defaultTitle: "四宫格数独 · 启蒙思维训练卷",
    defaultSubtitle: "专项要点：唯余法阶梯训练 · 科学量化工作量",
    boardMetrics: {
      2: [198, 28],
      3: [172, 24],
      4: [140, 20],
      5: [110, 16],
    },
  },
  6: {
    size: 6,
    boxRows: 2,
    boxCols: 3,
    name: "六宫格",
    shortName: "六宫",
    puzzlesPerRow: 2,
    rowOptions: [2, 3],
    defaultRows: 2,
    defaultTitle: "六宫格数独 · 进阶思维训练卷",
    defaultSubtitle: "专项要点：唯余法与摒除法综合训练 · 科学量化工作量",
    boardMetrics: {
      2: [300, 28],
      3: [216, 20],
    },
  },
};

export const GRID_SIZES: readonly GridSize[] = [4, 6];

/** 读取规格；历史数据缺失或异常时按四宫格处理 */
export function getGridSpec(size?: number | null): GridSpec {
  return size === 6 ? GRID_SPECS[6] : GRID_SPECS[4];
}

/** 根据盘面识别规格（历史四宫格记录无需额外字段即可识别） */
export function gridSizeOf(puzzle?: Pick<SudokuPuzzle, "puzzle"> | null): GridSize {
  return puzzle?.puzzle?.length === 6 ? 6 : 4;
}

/** A4 试卷盘面尺寸与字号 */
export function getBoardMetrics(
  size: GridSize,
  rowsPerPage: number
): { boardSize: string; cellFontSize: string } {
  const spec = GRID_SPECS[size];
  const [board, font] =
    spec.boardMetrics[rowsPerPage] ?? spec.boardMetrics[spec.defaultRows];
  return { boardSize: `${board}px`, cellFontSize: `${font}px` };
}

/** 盘面可填数字：[1..size] */
export function digitsOf(size: GridSize): number[] {
  return Array.from({ length: size }, (_, i) => i + 1);
}

/** 格子所在宫号 (0 起，行优先) */
export function getBlockIndex(r: number, c: number, size: GridSize): number {
  const { boxRows, boxCols } = GRID_SPECS[size];
  return Math.floor(r / boxRows) * (size / boxCols) + Math.floor(c / boxCols);
}

/** 指定宫内的全部坐标 */
export function getBlockCells(block: number, size: GridSize): Array<[number, number]> {
  const { boxRows, boxCols } = GRID_SPECS[size];
  const perBand = size / boxCols;
  const br = Math.floor(block / perBand) * boxRows;
  const bc = (block % perBand) * boxCols;
  const cells: Array<[number, number]> = [];
  for (let i = 0; i < boxRows; i++) {
    for (let j = 0; j < boxCols; j++) cells.push([br + i, bc + j]);
  }
  return cells;
}

/** 格子右侧是否为宫分界粗线（不含盘面外框） */
export function isBoxRight(c: number, size: GridSize): boolean {
  return c < size - 1 && (c + 1) % GRID_SPECS[size].boxCols === 0;
}

/** 格子下方是否为宫分界粗线（不含盘面外框） */
export function isBoxBottom(r: number, size: GridSize): boolean {
  return r < size - 1 && (r + 1) % GRID_SPECS[size].boxRows === 0;
}

/** 试卷与复盘盘面 (.sudoku-cell) 的宫分界线与外缘类名 */
export function cellBorderClasses(r: number, c: number, size: GridSize): string[] {
  const list: string[] = [];
  if (isBoxRight(c, size)) list.push("box-right");
  if (isBoxBottom(r, size)) list.push("box-bottom");
  if (c === size - 1) list.push("edge-right");
  if (r === size - 1) list.push("edge-bottom");
  return list;
}

/** 键盘按键 -> 数字（数字键 1..size，或对应字母键 A..），非法按键返回 0 */
export function keyToDigit(key: string, size: GridSize): number {
  if (key.length !== 1) return 0;
  const byNumber = "123456".indexOf(key) + 1;
  const val = byNumber || "ABCDEF".indexOf(key.toUpperCase()) + 1;
  return val <= size ? val : 0;
}

export function emptyGrid(size: GridSize): Grid {
  return Array.from({ length: size }, () => new Array<number>(size).fill(0));
}
