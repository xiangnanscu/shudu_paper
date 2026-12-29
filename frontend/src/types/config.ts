import type { DifficultyMode, GridSize, SymbolType, TierDivision } from "./sudoku";

export interface PaperConfig {
  gridSize: GridSize; // 宫格规格：4 四宫格，6 六宫格
  pagesCount: number; // 1, 2, 3, 5, 10
  rowsPerPage: number; // 四宫格 2, 3, 4, 5；六宫格 2, 3
  tierDivision?: TierDivision; // 难度分档制：默认 6 档，支持调整为 3 档、5 档
  difficulty: DifficultyMode;
  symbolType: SymbolType;
  paperTitle: string;
  paperSubtitle: string;
  studentName: string;
  studentClass: string;
  showName: boolean;
  showClass: boolean;
  showDate: boolean;
  showTime: boolean;
  showScore: boolean;
  appendAnswerPage: boolean;
  showAnswers: boolean;
}
