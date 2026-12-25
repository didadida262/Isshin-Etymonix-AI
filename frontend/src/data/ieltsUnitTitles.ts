/** 雅思单元英文名（按 unitNo；中文名仍以词库标题为准） */
const IELTS_UNIT_TITLES_EN: Readonly<Record<number, string>> = {
  1: 'Geology & Climate',
  2: 'Land & Water',
  3: 'Plants',
  4: 'Wildlife',
  5: 'Space',
  6: 'Education',
  7: 'Math & Science',
  8: 'Essays & Grades',
  9: 'Inventions',
  10: 'Culture & History',
  11: 'Language',
  12: 'Leisure & Sports',
  13: 'Materials',
  14: 'Fashion',
  15: 'Food & Health',
  16: 'Buildings',
  17: 'Travel',
  18: 'Government',
  19: 'Economy',
  20: 'Law',
  21: 'Warfare',
  22: 'Battle Outcomes',
  23: 'Social Roles',
  24: 'Speech & Conduct',
  25: 'Coping & Action',
  26: 'Body Functions',
  27: 'Personality',
  28: 'Medical Care',
  29: 'Time & Dates',
};

export function ieltsUnitTitle(
  unitNo: number,
  zhTitle: string,
  lang: 'zh' | 'en'
): string {
  if (lang === 'zh') return zhTitle;
  return IELTS_UNIT_TITLES_EN[unitNo] ?? zhTitle;
}
