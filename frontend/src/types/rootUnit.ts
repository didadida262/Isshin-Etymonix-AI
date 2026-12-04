/** 词库单元卡片 */
export type RootUnit = {
  id: number;
  unitNo: number;
  label: string;
  subtitle?: string;
  locked: boolean;
  wordCount?: number;
};
