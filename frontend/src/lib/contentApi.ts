const API_BASE = '/api';

export type VocabLibrary = 'weixiaolv' | 'ielts';

function authHeaders(accessToken: string): HeadersInit {
  return {
    Authorization: `Bearer ${accessToken}`,
  };
}

export interface UnitSummaryDto {
  id: number;
  unit_no: number;
  title: string;
  library: string;
  unlocked: boolean;
  root_count: number;
  word_count: number;
}

export interface UnitListDto {
  items: UnitSummaryDto[];
  total_slots: number;
  library: string;
}

export interface ContentWordDto {
  word: string;
  definition: string;
}

export interface ContentRootDto {
  root: string;
  meaning: string;
  note: string;
  words: ContentWordDto[];
}

export interface UnitDetailDto {
  id: number;
  unit_no: number;
  title: string;
  library: string;
  has_roots: boolean;
  roots: ContentRootDto[];
  words: ContentWordDto[];
}

export async function fetchUnits(
  accessToken: string,
  library: VocabLibrary = 'weixiaolv'
): Promise<UnitListDto | null> {
  try {
    const res = await fetch(
      `${API_BASE}/units?library=${encodeURIComponent(library)}`,
      {
        headers: authHeaders(accessToken),
      }
    );
    if (!res.ok) return null;
    return (await res.json()) as UnitListDto;
  } catch {
    return null;
  }
}

export async function fetchUnitDetail(
  accessToken: string,
  unitNo: number,
  library: VocabLibrary = 'weixiaolv'
): Promise<UnitDetailDto | null> {
  try {
    const res = await fetch(
      `${API_BASE}/units/${unitNo}?library=${encodeURIComponent(library)}`,
      {
        headers: authHeaders(accessToken),
      }
    );
    if (!res.ok) return null;
    return (await res.json()) as UnitDetailDto;
  } catch {
    return null;
  }
}
