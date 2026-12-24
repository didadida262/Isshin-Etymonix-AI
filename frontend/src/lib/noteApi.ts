const API_BASE = '/api';

function authHeaders(accessToken: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${accessToken}`,
  };
}

export interface WordNoteDto {
  word: string;
  explanation: string;
  updated_at: string;
}

export interface WordNoteListDto {
  items: WordNoteDto[];
  total: number;
}

export function wordNoteKey(word: string): string {
  return word.trim().replace(/\s+/g, ' ').toLowerCase();
}

export async function fetchWordNotes(
  accessToken: string
): Promise<WordNoteListDto | null> {
  try {
    const res = await fetch(`${API_BASE}/word-notes`, {
      headers: authHeaders(accessToken),
    });
    if (!res.ok) return null;
    return (await res.json()) as WordNoteListDto;
  } catch {
    return null;
  }
}

/** Personal note only — never sent to judge / answers. Empty explanation clears. */
export async function saveWordNote(
  accessToken: string,
  word: string,
  explanation: string
): Promise<WordNoteDto | null> {
  try {
    const res = await fetch(`${API_BASE}/word-notes`, {
      method: 'PUT',
      headers: authHeaders(accessToken),
      body: JSON.stringify({ word, explanation }),
    });
    if (!res.ok) return null;
    return (await res.json()) as WordNoteDto;
  } catch {
    return null;
  }
}
