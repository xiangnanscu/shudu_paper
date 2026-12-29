import type { SymbolType } from "../types/sudoku";

/**
 * 符号映射字典（四宫格使用前 4 个，六宫格使用全部 6 个）
 */
export const SYMBOL_SETS: Record<SymbolType, Record<number, string>> = {
  numbers: { 1: "1", 2: "2", 3: "3", 4: "4", 5: "5", 6: "6" },
  letters: { 1: "A", 2: "B", 3: "C", 4: "D", 5: "E", 6: "F" },
  shapes: { 1: "●", 2: "▲", 3: "■", 4: "★", 5: "◆", 6: "✚" },
  fruits: { 1: "🍎", 2: "🍌", 3: "🍇", 4: "🍓", 5: "🍉", 6: "🍍" },
  animals: { 1: "🐱", 2: "🐶", 3: "🐰", 4: "🐼", 5: "🐸", 6: "🐯" },
};
