import type { SudokuPuzzle } from "./sudoku";
import type { UserAnswers, AnswerStep, ExamDetailData } from "./exam";

export interface ExamRecordEntity {
  id: string;
  client_uuid?: string;
  clientUuid?: string;
  student_name?: string;
  studentName?: string;
  student_class?: string;
  studentClass?: string;
  score: number;
  time_spent?: number;
  timeSpent?: number;
  total_puzzles?: number;
  totalPuzzles?: number;
  correct_puzzles?: number;
  correctPuzzles?: number;
  total_holes?: number;
  totalHoles?: number;
  correct_holes?: number;
  correctHoles?: number;
  difficulty: string;
  symbol_type?: string;
  symbolType?: string;
  pages_count?: number;
  pagesCount?: number;
  rows_per_page?: number;
  rowsPerPage?: number;
  grid_size?: number; // 列表接口根据题目快照推算，缺失时按四宫格处理
  detail_json?: string;
  detailJson?: string | ExamDetailData;
  created_at?: string;
  createdAt?: string;
}

/**
 * 解析后的完整考试记录详情
 */
export interface ExamRecordDetail extends ExamRecordEntity {
  puzzles: SudokuPuzzle[];
  userAnswers: UserAnswers;
  steps: AnswerStep[];
}

export interface ExamStats {
  totalRecords: number;
  maxScore: number;
  avgScore: number;
  totalTimeSpent: number;
}
