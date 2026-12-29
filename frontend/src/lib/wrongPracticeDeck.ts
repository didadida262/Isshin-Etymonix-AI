import type { AnswerLogDto } from './studyApi';
import type { RootGroup, WordItem } from './loadUnitData';

function wordKey(word: string): string {
  return word.trim().toLowerCase();
}

export function isWrongVerdict(verdict: string): boolean {
  return !(verdict || '').includes('正确');
}

/** Wrong answers in original round order. */
export function wrongAnswersInOrder(answers: AnswerLogDto[]): AnswerLogDto[] {
  return answers
    .filter((item) => isWrongVerdict(item.verdict))
    .slice()
    .sort((a, b) => a.round_no - b.round_no);
}

/**
 * Build a card deck of this round's wrong words, preserving answer order.
 * Consecutive words that share a root stay in one group so the wall still
 * flattens back to the same sequence.
 */
export function buildWrongPracticeDeck(
  unitRoots: RootGroup[],
  answers: AnswerLogDto[]
): RootGroup[] {
  const lookup = new Map<
    string,
    { root: string; meaning: string; word: WordItem }
  >();
  for (const group of unitRoots) {
    for (const word of group.words) {
      lookup.set(wordKey(word.word), {
        root: group.root,
        meaning: group.meaning,
        word,
      });
    }
  }

  const groups: RootGroup[] = [];
  for (const answer of wrongAnswersInOrder(answers)) {
    const found = lookup.get(wordKey(answer.word));
    const root = found?.root || answer.root || '';
    const meaning = found?.meaning || answer.root_meaning || '';
    const word: WordItem = {
      word: found?.word.word || answer.word,
      definition: found?.word.definition || answer.definition || '',
      root,
    };
    const last = groups[groups.length - 1];
    if (last && last.root === root) {
      last.words.push(word);
    } else {
      groups.push({ root, meaning, words: [word] });
    }
  }
  return groups;
}

export function wrongPracticeHash(opts: {
  unitNo: number;
  library: 'weixiaolv' | 'ielts';
  roundId: string;
}): string {
  const libQs = opts.library === 'ielts' ? '&lib=ielts' : '';
  return `bombard?unit=${opts.unitNo}${libQs}&wrong=${encodeURIComponent(opts.roundId)}`;
}
