const API_BASE = '/api';

function authHeaders(accessToken: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${accessToken}`,
  };
}

/** IELTS study unit_id = 1000 + unitNo, so it does not collide with 韦小绿 1..30. */
export const IELTS_STUDY_UNIT_BASE = 1000;

/** Card number shown in the UI. IELTS 1011 → 11. */
export function displayStudyUnitNo(unitId: number): number {
  return unitId >= IELTS_STUDY_UNIT_BASE
    ? unitId - IELTS_STUDY_UNIT_BASE
    : unitId;
}

export type StudyRoundMode = 'full' | 'strike' | 'sprint';

export interface StudyRoundDto {
  id: string;
  unit_id: number;
  max_rounds: number;
  mode?: StudyRoundMode | string | null;
  correct_count: number;
  wrong_count: number;
  started_at: string;
  ended_at: string | null;
  answer_count?: number;
}

export interface WrongPoolDto {
  unit_id: number;
  words: string[];
  count: number;
  month_key: string;
}

/** JS getTimezoneOffset 为 UTC-local（分钟），后端要 local-UTC，取负 */
export function clientTzOffsetMinutes(): number {
  return -new Date().getTimezoneOffset();
}

export function studyWordKey(word: string): string {
  return word.trim().toLowerCase();
}

export interface RoundListDto {
  items: StudyRoundDto[];
  total: number;
  limit: number;
  offset: number;
}

export interface AnswerLogDto {
  id: string;
  round_id: string;
  unit_id: number;
  round_no: number;
  word: string;
  definition: string;
  root: string;
  root_meaning: string;
  user_explanation: string;
  verdict: string;
  feedback: string;
  created_at: string;
}

export interface AnswerListDto {
  items: AnswerLogDto[];
  total: number;
}

export async function createStudyRound(
  accessToken: string,
  unitId: number,
  maxRounds = 5,
  opts?: { mode?: 'full' | 'strike'; tzOffsetMinutes?: number }
): Promise<StudyRoundDto | null> {
  try {
    const res = await fetch(`${API_BASE}/rounds`, {
      method: 'POST',
      headers: authHeaders(accessToken),
      body: JSON.stringify({
        unit_id: unitId,
        max_rounds: maxRounds,
        mode: opts?.mode ?? 'full',
        tz_offset_minutes: opts?.tzOffsetMinutes ?? clientTzOffsetMinutes(),
      }),
    });
    if (!res.ok) return null;
    return (await res.json()) as StudyRoundDto;
  } catch {
    return null;
  }
}

export async function fetchWrongPool(
  accessToken: string,
  unitId: number
): Promise<WrongPoolDto | null> {
  const tzOffsetMinutes = clientTzOffsetMinutes();
  try {
    const res = await fetch(
      `${API_BASE}/stats/wrong-pool?unit_id=${unitId}&tz_offset_minutes=${tzOffsetMinutes}`,
      { headers: authHeaders(accessToken) }
    );
    if (!res.ok) return null;
    return (await res.json()) as WrongPoolDto;
  } catch {
    return null;
  }
}

export async function endStudyRound(
  accessToken: string,
  roundId: string,
  correctCount: number,
  wrongCount: number
): Promise<StudyRoundDto | null> {
  try {
    const res = await fetch(`${API_BASE}/rounds/${roundId}`, {
      method: 'PATCH',
      headers: authHeaders(accessToken),
      body: JSON.stringify({
        correct_count: correctCount,
        wrong_count: wrongCount,
      }),
    });
    if (!res.ok) return null;
    return (await res.json()) as StudyRoundDto;
  } catch {
    return null;
  }
}

/** Mid-stop: delete the round and its answers (no partial history). */
export async function abandonStudyRound(
  accessToken: string,
  roundId: string
): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/rounds/${roundId}`, {
      method: 'DELETE',
      headers: authHeaders(accessToken),
    });
    return res.ok || res.status === 204;
  } catch {
    return false;
  }
}

export async function recordAnswer(
  accessToken: string,
  payload: {
    roundId: string;
    unitId: number;
    roundNo: number;
    word: string;
    definition: string;
    root: string;
    rootMeaning: string;
    userExplanation: string;
    verdict: string;
    feedback: string;
  }
): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/answers`, {
      method: 'POST',
      headers: authHeaders(accessToken),
      body: JSON.stringify({
        round_id: payload.roundId,
        unit_id: payload.unitId,
        round_no: payload.roundNo,
        word: payload.word,
        definition: payload.definition,
        root: payload.root,
        root_meaning: payload.rootMeaning,
        user_explanation: payload.userExplanation,
        verdict: payload.verdict,
        feedback: payload.feedback,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchRounds(
  accessToken: string,
  opts?: { limit?: number; offset?: number }
): Promise<RoundListDto | null> {
  const limit = opts?.limit ?? 50;
  const offset = opts?.offset ?? 0;
  try {
    const res = await fetch(
      `${API_BASE}/rounds?limit=${limit}&offset=${offset}`,
      { headers: authHeaders(accessToken) }
    );
    if (!res.ok) return null;
    return (await res.json()) as RoundListDto;
  } catch {
    return null;
  }
}

export async function fetchRoundAnswers(
  accessToken: string,
  roundId: string
): Promise<AnswerListDto | null> {
  try {
    const res = await fetch(`${API_BASE}/rounds/${roundId}/answers`, {
      headers: authHeaders(accessToken),
    });
    if (!res.ok) return null;
    return (await res.json()) as AnswerListDto;
  } catch {
    return null;
  }
}

/**
 * Download wrong answers for a round as Word-openable .doc.
 * Returns null on failure / no wrong words.
 */
export async function downloadWrongWordsDoc(
  accessToken: string,
  roundId: string,
  lang: 'zh' | 'en' = 'zh'
): Promise<{ blob: Blob; filename: string } | null> {
  try {
    const res = await fetch(
      `${API_BASE}/rounds/${roundId}/wrong-words.doc?lang=${lang}`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );
    if (!res.ok) return null;
    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') ?? '';
    const match = /filename="([^"]+)"/.exec(disposition);
    const filename = match?.[1] ?? `etymonix_wrong_${roundId}.doc`;
    return { blob, filename };
  } catch {
    return null;
  }
}

export type UnitCompletionTier = 'none' | 'sprint' | 'full';

/** 旧五词冲刺默认题数；无 mode 时用来识别历史冲刺局 */
export const SPRINT_MAX_ROUNDS = 5;

export function inferStudyRoundMode(round: {
  mode?: string | null;
  max_rounds: number;
}): StudyRoundMode {
  const raw = (round.mode ?? '').trim().toLowerCase();
  if (raw === 'full' || raw === 'strike' || raw === 'sprint') return raw;
  return round.max_rounds <= SPRINT_MAX_ROUNDS ? 'sprint' : 'full';
}

/** 全量容错：题数的 5%，向上取整。124 → 7 */
export function fullWrongTolerance(questionCount: number): number {
  if (questionCount <= 0) return 0;
  return Math.floor((questionCount + 19) / 20);
}

export function isCountedStudyRound(round: {
  mode?: string | null;
  max_rounds: number;
  ended_at?: string | null;
  correct_count?: number;
  wrong_count?: number;
}): boolean {
  if (round.ended_at == null) return false;
  const mode = inferStudyRoundMode(round);
  if (mode === 'sprint') return false;
  if (mode === 'strike') {
    return (round.wrong_count ?? 0) === 0 && (round.correct_count ?? 0) > 0;
  }
  return true;
}

export interface TodayCompletedUnitsDto {
  /** 当月全量通过的单元（兼容旧客户端） */
  unit_ids: number[];
  /** 保留字段；五题小试牛刀不计入，新后端始终为空 */
  sprint_unit_ids?: number[];
  /** 全量训练通过（错题 ≤ 题数 5% 向上取整） */
  full_unit_ids?: number[];
  /** 当月每单元全量通过次数（JSON key 可能是 string） */
  unit_perfect_counts?: Record<string, number> | Record<number, number>;
  local_date: string;
}

/** 读取某单元当月满分次数；旧后端无字段时返回 0 */
export function unitPerfectCount(
  counts: TodayCompletedUnitsDto['unit_perfect_counts'] | Map<number, number> | undefined,
  unitId: number
): number {
  if (!counts) return 0;
  if (counts instanceof Map) {
    return counts.get(unitId) ?? 0;
  }
  const raw = (counts as Record<string | number, number>)[unitId]
    ?? (counts as Record<string, number>)[String(unitId)];
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** 完成 / 全通 旁附带次数（仅 >1 时显示 ×N） */
export function formatCompletedLabel(base: string, count: number): string {
  if (count > 1) return `${base} ×${count}`;
  return base;
}

export function parsePerfectCountMap(
  counts: TodayCompletedUnitsDto['unit_perfect_counts']
): Map<number, number> {
  const map = new Map<number, number>();
  if (!counts) return map;
  for (const [key, value] of Object.entries(counts)) {
    const id = Number(key);
    const n = Number(value);
    if (Number.isFinite(id) && Number.isFinite(n) && n > 0) {
      map.set(id, Math.floor(n));
    }
  }
  return map;
}

export interface MonthClearedUnitDto {
  unit_id: number;
  unit_no: number;
  library: 'ielts' | 'weixiaolv' | string;
  pass_count: number;
}

export interface MonthDayCountDto {
  day: number;
  date: string;
  full_rounds: number;
}

export interface MonthSummaryDto {
  month_key: string;
  current_month_key: string;
  has_activity: boolean;
  cleared_unit_count: number;
  pass_count: number;
  repeat_cleared_unit_count: number;
  practiced_unit_count: number;
  full_rounds: number;
  strike_clears: number;
  total_answers: number;
  correct_answers: number;
  wrong_answers: number;
  accuracy: number;
  practice_days: number;
  cleared_units: MonthClearedUnitDto[];
  daily_full_rounds?: MonthDayCountDto[];
}

export async function fetchMonthSummary(
  accessToken: string,
  monthKey?: string
): Promise<MonthSummaryDto | null> {
  const tzOffsetMinutes = clientTzOffsetMinutes();
  const monthQs = monthKey ? `&month_key=${encodeURIComponent(monthKey)}` : '';
  try {
    const res = await fetch(
      `${API_BASE}/stats/month-summary?tz_offset_minutes=${tzOffsetMinutes}${monthQs}`,
      { headers: authHeaders(accessToken) }
    );
    if (!res.ok) return null;
    return (await res.json()) as MonthSummaryDto;
  } catch {
    return null;
  }
}

export interface MonthHistoryItemDto {
  month_key: string;
  has_activity: boolean;
  cleared_unit_count: number;
  pass_count: number;
  practice_days: number;
  full_rounds: number;
}

export interface MonthHistoryDto {
  current_month_key: string;
  months: MonthHistoryItemDto[];
}

export async function fetchMonthHistory(
  accessToken: string
): Promise<MonthHistoryDto | null> {
  const tzOffsetMinutes = clientTzOffsetMinutes();
  try {
    const res = await fetch(
      `${API_BASE}/stats/months?tz_offset_minutes=${tzOffsetMinutes}`,
      { headers: authHeaders(accessToken) }
    );
    if (!res.ok) return null;
    return (await res.json()) as MonthHistoryDto;
  } catch {
    return null;
  }
}

/** 当月全量通过的 study unit_id 列表（错题 ≤ 题数 5% 向上取整） */
export async function fetchTodayCompletedUnits(
  accessToken: string
): Promise<TodayCompletedUnitsDto | null> {
  const tzOffsetMinutes = clientTzOffsetMinutes();
  try {
    const res = await fetch(
      `${API_BASE}/stats/today-completed-units?tz_offset_minutes=${tzOffsetMinutes}`,
      { headers: authHeaders(accessToken) }
    );
    if (!res.ok) return null;
    return (await res.json()) as TodayCompletedUnitsDto;
  } catch {
    return null;
  }
}

/** 从当月完成接口取出全量通过集合与次数；冲刺记录一律忽略。 */
export function parseFullPassState(dto: TodayCompletedUnitsDto): {
  fullIds: Set<number>;
  counts: Map<number, number>;
} {
  const sprint = dto.sprint_unit_ids ?? [];
  const full = dto.full_unit_ids ?? [];
  const counts = parsePerfectCountMap(dto.unit_perfect_counts);
  let fullIds = new Set(full);
  // 旧后端无拆分字段时，unit_ids 按全量通过处理
  if (full.length === 0 && sprint.length === 0 && dto.unit_ids.length) {
    fullIds = new Set(dto.unit_ids);
  }
  if (counts.size === 0) {
    for (const id of fullIds) counts.set(id, 1);
  }
  return { fullIds, counts };
}

/** 按多个候选 id（内容 id / 单元号 / 雅思 study id）读取当月全量通过次数 */
export function lookupFullPassCount(
  counts: Map<number, number>,
  fullIds: Set<number>,
  ids: Array<number | undefined>
): number {
  let passed = false;
  let count = 0;
  for (const id of ids) {
    if (id == null || !Number.isFinite(id)) continue;
    if (fullIds.has(id)) passed = true;
    count = Math.max(count, counts.get(id) ?? 0);
  }
  if (!passed) return 0;
  return count > 0 ? count : 1;
}

/** 当月全量通过 1 次为绿色，超过 1 次为黄色 */
export function unitCompletionTier(passCount: number): UnitCompletionTier {
  if (passCount > 1) return 'full';
  if (passCount === 1) return 'sprint';
  return 'none';
}
