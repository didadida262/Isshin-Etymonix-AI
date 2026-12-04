/** 雅思核心词库单元名（与 docs/resources/汇总.docx 中 Chapter N-标题 一致） */
export const IELTS_CHAPTERS: ReadonlyArray<{ unitNo: number; title: string }> = [
  { unitNo: 1, title: '自然地理' },
  { unitNo: 2, title: '植物研究' },
  { unitNo: 3, title: '动物保护' },
  { unitNo: 4, title: '太空探索' },
  { unitNo: 5, title: '学校教育' },
  { unitNo: 6, title: '科技发明' },
  { unitNo: 7, title: '文化历史' },
  { unitNo: 8, title: '语言演化' },
  { unitNo: 9, title: '娱乐运动' },
  { unitNo: 10, title: '物品材料' },
  { unitNo: 11, title: '时尚潮流' },
  { unitNo: 12, title: '饮食健康' },
  { unitNo: 13, title: '建筑场所' },
  { unitNo: 14, title: '交通旅行' },
  { unitNo: 15, title: '国家政府' },
  { unitNo: 16, title: '社会经济' },
  { unitNo: 17, title: '法律法规' },
  { unitNo: 18, title: '沙场争锋' },
  { unitNo: 19, title: '社会角色' },
  { unitNo: 20, title: '行为动作' },
  { unitNo: 21, title: '身心健康' },
  { unitNo: 22, title: '时间日期' },
];

export function ieltsChapterTitle(unitNo: number): string {
  return IELTS_CHAPTERS.find((c) => c.unitNo === unitNo)?.title ?? `Unit ${unitNo}`;
}
