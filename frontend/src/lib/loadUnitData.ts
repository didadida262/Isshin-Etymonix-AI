/**
 * 单元词库：从后端 API 加载
 */

import { ieltsUnitTitle } from '../data/ieltsUnitTitles';
import { fetchUnitDetail, fetchUnits, type VocabLibrary } from './contentApi';

export interface WordItem {
  word: string;
  definition: string;
  root?: string;
}

export interface RootGroup {
  root: string;
  meaning: string;
  words: WordItem[];
}

export interface UnitPayload {
  title: string;
  roots: RootGroup[];
}

export async function getAvailableUnitIds(
  accessToken: string,
  library: VocabLibrary = 'weixiaolv'
): Promise<number[]> {
  const data = await fetchUnits(accessToken, library);
  if (!data) return [];
  return data.items.filter((u) => u.unlocked).map((u) => u.unit_no);
}

export async function loadUnitData(
  unitNo: number,
  accessToken: string,
  library: VocabLibrary = 'weixiaolv',
  lang: 'zh' | 'en' = 'zh'
): Promise<UnitPayload> {
  const fallbackTitle = lang === 'zh' ? `单元 ${unitNo}` : `Unit ${unitNo}`;
  const detail = await fetchUnitDetail(accessToken, unitNo, library);
  if (!detail) {
    return { title: fallbackTitle, roots: [] };
  }

  const rawTitle = detail.title?.trim() || fallbackTitle;
  const title =
    library === 'ielts' ? ieltsUnitTitle(unitNo, rawTitle, lang) : rawTitle;

  if (detail.has_roots === false && detail.words?.length) {
    return {
      title,
      roots: [
        {
          root: '',
          meaning: '',
          words: detail.words.map((w) => ({
            word: w.word,
            definition: w.definition || '',
          })),
        },
      ],
    };
  }

  return {
    title,
    roots: detail.roots.map((item) => ({
      root: item.root,
      meaning: item.meaning,
      words: item.words.map((w) => ({
        word: w.word,
        definition: w.definition,
        root: item.root,
      })),
    })),
  };
}

export function groupWordsByRoot(words: WordItem[]): RootGroup[] {
  const rootMap = new Map<string, { meaning: string; words: WordItem[] }>();

  for (const item of words) {
    const rootMatch = item.root?.match(/^([^：:]+)[：:](.*)$/);
    const root = rootMatch ? rootMatch[1].trim() : (item.root?.trim() || '');
    const meaning = rootMatch ? rootMatch[2].trim() : '';

    const existing = rootMap.get(root);
    if (existing) {
      existing.words.push(item);
    } else {
      rootMap.set(root, {
        meaning,
        words: [item],
      });
    }
  }

  return Array.from(rootMap.entries()).map(([root, { meaning, words }]) => ({
    root,
    meaning,
    words,
  }));
}
