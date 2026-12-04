import type { ContentWordDto } from '../lib/contentApi';
import { ieltsChapterTitle } from './ieltsChapters';

type IeltsUnitJson = {
  unitNo: number;
  title: string;
  words: ContentWordDto[];
};

const loaders: Record<number, () => Promise<{ default: IeltsUnitJson }>> = {
  1: () => import('./ielts/unit1.json'),
  2: () => import('./ielts/unit2.json'),
  3: () => import('./ielts/unit3.json'),
  4: () => import('./ielts/unit4.json'),
  5: () => import('./ielts/unit5.json'),
  6: () => import('./ielts/unit6.json'),
  7: () => import('./ielts/unit7.json'),
  8: () => import('./ielts/unit8.json'),
  9: () => import('./ielts/unit9.json'),
  10: () => import('./ielts/unit10.json'),
  11: () => import('./ielts/unit11.json'),
  12: () => import('./ielts/unit12.json'),
  13: () => import('./ielts/unit13.json'),
  14: () => import('./ielts/unit14.json'),
  15: () => import('./ielts/unit15.json'),
  16: () => import('./ielts/unit16.json'),
  17: () => import('./ielts/unit17.json'),
  18: () => import('./ielts/unit18.json'),
  19: () => import('./ielts/unit19.json'),
  20: () => import('./ielts/unit20.json'),
  21: () => import('./ielts/unit21.json'),
  22: () => import('./ielts/unit22.json'),
};

/** 从汇总.docx 生成的本地词表加载（不依赖词根库 API） */
export async function loadIeltsUnitWords(
  unitNo: number
): Promise<{ title: string; words: ContentWordDto[] }> {
  const loader = loaders[unitNo];
  if (!loader) {
    return { title: ieltsChapterTitle(unitNo), words: [] };
  }
  const mod = await loader();
  const data = mod.default;
  return {
    title: data.title || ieltsChapterTitle(unitNo),
    words: Array.isArray(data.words) ? data.words : [],
  };
}
