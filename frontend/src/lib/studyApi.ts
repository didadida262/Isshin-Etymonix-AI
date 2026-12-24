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

export interface StudyRoundDto {
  id: string;
  unit_id: number;
  max_rounds: number;
  correct_count: number;
  wrong_count: number;
  started_at: string;
  ended_at: string | null;
  answer_count?: number;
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
  maxRounds = 5
): Promise<StudyRoundDto | null> {
  try {
    const res = await fetch(`${API_BASE}/rounds`, {
      method: 'POST',
      headers: authHeaders(accessToken),
      body: JSON.stringify({ unit_id: unitId, max_rounds: maxRounds }),
    });
    if (!res.ok) return null;
    return (await res.json()) as StudyRoundDto;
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

/** 全量容错：题数的 5%，向上取整。124 → 7 */
export function fullWrongTolerance(questionCount: number): number {
  if (questionCount <= 0) return 0;
  return Math.floor((questionCount + 19) / 20);
}

export interface TodayCompletedUnitsDto {
  /** 冲刺+全量并集（兼容旧逻辑） */
  unit_ids: number[];
  /** 五词冲刺满分 */
  sprint_unit_ids?: number[];
  /** 全量训练通过（错题 ≤ 题数 5% 向上取整，展示优先） */
  full_unit_ids?: number[];
  /** 当月每单元通过次数（冲刺+全量合计；JSON key 可能是 string） */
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

/** DONE / 全通 旁附带次数（仅 >1 时显示 ×N） */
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

/** 当月已通过的 study unit_id 列表（冲刺满分 / 全量错题 ≤ 题数 5% 向上取整） */
export async function fetchTodayCompletedUnits(
  accessToken: string
): Promise<TodayCompletedUnitsDto | null> {
  // JS getTimezoneOffset 为 UTC-local（分钟），后端要 local-UTC，取负
  const tzOffsetMinutes = -new Date().getTimezoneOffset();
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

/** 全量通过优先于冲刺满分 */
export function unitCompletionTier(
  unitId: number,
  sprintIds: Set<number>,
  fullIds: Set<number>
): UnitCompletionTier {
  if (fullIds.has(unitId)) return 'full';
  if (sprintIds.has(unitId)) return 'sprint';
  return 'none';
}
