import { ref, computed } from "vue";
import type { SudokuPuzzle } from "../types/sudoku";
import type { PaperConfig } from "../types/config";
import { SudokuEngine } from "../core/engine";
import { getBoardMetrics, getGridSpec, gridSizeOf } from "../core/grid";
import { resolveTierForPuzzle } from "../core/difficulty";
import { SYMBOL_SETS } from "../core/symbols";

export function useSudoku(config: PaperConfig) {
  // 试卷数据：按页面切片 [pageIndex][itemIndex]
  const puzzlesData = ref<SudokuPuzzle[][]>([]);

  // 扁平化所有题目
  const flatPuzzles = computed<SudokuPuzzle[]>(() =>
    puzzlesData.value.flat()
  );

  // 每页尺寸与字号自适应
  const boardMetrics = computed(() =>
    getBoardMetrics(config.gridSize, config.rowsPerPage)
  );
  const boardSize = computed(() => boardMetrics.value.boardSize);
  const cellFontSize = computed(() => boardMetrics.value.cellFontSize);

  // 当前符号映射字典
  const currentSymbolMap = computed(() => {
    return SYMBOL_SETS[config.symbolType] || SYMBOL_SETS.numbers;
  });

  // 全卷总空位数
  const totalHoles = computed(() => {
    let count = 0;
    for (const p of flatPuzzles.value) {
      for (const row of p.puzzle) {
        for (const val of row) {
          if (val === 0) count++;
        }
      }
    }
    return count;
  });

  // 生成全套试题
  function generateAll(): SudokuPuzzle[][] {
    const pages: SudokuPuzzle[][] = [];
    const itemsPerPage =
      config.rowsPerPage * getGridSpec(config.gridSize).puzzlesPerRow;
    let currentId = 1;
    const usedIndices = new Set<number>();

    for (let p = 0; p < config.pagesCount; p++) {
      const pageList: SudokuPuzzle[] = [];
      for (let i = 0; i < itemsPerPage; i++) {
        const { tierIndex, totalTiers, tierName } = resolveTierForPuzzle(
          config,
          i,
          itemsPerPage
        );
        const puzzleObj = SudokuEngine.generatePuzzleByDynamicTier(
          tierIndex,
          totalTiers,
          tierName,
          currentId++,
          usedIndices,
          config.gridSize
        );
        pageList.push(puzzleObj);
      }
      pages.push(pageList);
    }

    puzzlesData.value = pages;
    return pages;
  }

  // 从历史记录恢复试卷题目
  function loadHistoricalPuzzles(
    puzzles: SudokuPuzzle[],
    overrideRowsPerPage?: number
  ) {
    if (!puzzles || puzzles.length === 0) return;
    const rpp = overrideRowsPerPage || config.rowsPerPage || 2;
    const itemsPerPage = rpp * getGridSpec(gridSizeOf(puzzles[0])).puzzlesPerRow;
    const pages: SudokuPuzzle[][] = [];

    for (let i = 0; i < puzzles.length; i += itemsPerPage) {
      pages.push(puzzles.slice(i, i + itemsPerPage));
    }

    puzzlesData.value = pages;
    return pages;
  }

  return {
    puzzlesData,
    flatPuzzles,
    boardSize,
    cellFontSize,
    currentSymbolMap,
    totalHoles,
    generateAll,
    loadHistoricalPuzzles,
  };
}
