const API_BASE = '/api';

function authHeaders(accessToken: string): HeadersInit {
  return {
    Authorization: `Bearer ${accessToken}`,
  };
}

export interface UnitSummaryDto {
  id: number;
  title: string;
  unlocked: boolean;
  root_count: number;
  word_count: number;
}

export interface UnitListDto {
  items: UnitSummaryDto[];
  total_slots: number;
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
  title: string;
  roots: ContentRootDto[];
}

export async function fetchUnits(
  accessToken: string
): Promise<UnitListDto | null> {
  try {
    const res = await fetch(`${API_BASE}/units`, {
      headers: authHeaders(accessToken),
    });
    if (!res.ok) return null;
    return (await res.json()) as UnitListDto;
  } catch {
    return null;
  }
}

export async function fetchUnitDetail(
  accessToken: string,
  unitId: number
): Promise<UnitDetailDto | null> {
  try {
    const res = await fetch(`${API_BASE}/units/${unitId}`, {
      headers: authHeaders(accessToken),
    });
    if (!res.ok) return null;
    return (await res.json()) as UnitDetailDto;
  } catch {
    return null;
  }
}
