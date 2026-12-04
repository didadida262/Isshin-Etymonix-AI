import type { RootUnit } from '../types/rootUnit';
import { fetchUnits, type VocabLibrary } from '../lib/contentApi';
import { ieltsChapterTitle } from './ieltsChapters';

const TOTAL_WEIXIAOLV = 30;

/**
 * 单元列表：解锁状态由后端词库决定
 */
export async function getAvailableRootUnits(
  accessToken: string,
  library: VocabLibrary = 'weixiaolv'
): Promise<RootUnit[]> {
  const data = await fetchUnits(accessToken, library);
  if (!data) {
    if (library === 'ielts') return [];
    return Array.from({ length: TOTAL_WEIXIAOLV }, (_, i) => ({
      id: i + 1,
      unitNo: i + 1,
      label: `Unit ${i + 1}`,
      locked: true,
    }));
  }

  return data.items.map((u) => {
    const unitNo =
      typeof u.unit_no === 'number'
        ? u.unit_no
        : library === 'ielts' && u.id > 1000
          ? u.id - 1000
          : u.id;
    // 雅思：文档 Chapter 标题（自然地理…）；忽略接口里的 Unit N
    const label =
      library === 'ielts'
        ? ieltsChapterTitle(unitNo)
        : u.title || `Unit ${unitNo}`;
    return {
      id: u.id,
      unitNo,
      label,
      // 雅思核心词库：全部单元开放
      locked: library === 'ielts' ? false : !u.unlocked,
      wordCount: u.word_count,
    };
  });
}
