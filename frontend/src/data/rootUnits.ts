import type { RootUnit } from '../types/rootUnit';
import { fetchUnits, type VocabLibrary } from '../lib/contentApi';
import { ieltsUnitTitle } from './ieltsUnitTitles';

const TOTAL_WEIXIAOLV = 30;

/**
 * 单元列表：标题 / 解锁 / 词数均来自后端
 */
function fallbackUnitLabel(unitNo: number, lang: 'zh' | 'en'): string {
  return lang === 'zh' ? `单元 ${unitNo}` : `Unit ${unitNo}`;
}

export async function getAvailableRootUnits(
  accessToken: string,
  library: VocabLibrary = 'weixiaolv',
  lang: 'zh' | 'en' = 'zh'
): Promise<RootUnit[]> {
  const data = await fetchUnits(accessToken, library);
  if (!data) {
    if (library === 'ielts') return [];
    return Array.from({ length: TOTAL_WEIXIAOLV }, (_, i) => ({
      id: i + 1,
      unitNo: i + 1,
      label: fallbackUnitLabel(i + 1, lang),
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
    const rawTitle = u.title?.trim() || fallbackUnitLabel(unitNo, lang);
    return {
      id: u.id,
      unitNo,
      label:
        library === 'ielts'
          ? ieltsUnitTitle(unitNo, rawTitle, lang)
          : rawTitle,
      // 雅思核心词库：全部单元开放
      locked: library === 'ielts' ? false : !u.unlocked,
      wordCount: u.word_count,
    };
  });
}
