const API_BASE = '/api';

function authHeaders(accessToken: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${accessToken}`,
  };
}

export interface StudySessionDto {
  id: string;
  unit_id: number;
  max_rounds: number;
  correct_count: number;
  wrong_count: number;
  started_at: string;
  ended_at: string | null;
}

export async function createStudySession(
  accessToken: string,
  unitId: number,
  maxRounds = 5
): Promise<StudySessionDto | null> {
  try {
    const res = await fetch(`${API_BASE}/sessions`, {
      method: 'POST',
      headers: authHeaders(accessToken),
      body: JSON.stringify({ unit_id: unitId, max_rounds: maxRounds }),
    });
    if (!res.ok) return null;
    return (await res.json()) as StudySessionDto;
  } catch {
    return null;
  }
}

export async function endStudySession(
  accessToken: string,
  sessionId: string,
  correctCount: number,
  wrongCount: number
): Promise<StudySessionDto | null> {
  try {
    const res = await fetch(`${API_BASE}/sessions/${sessionId}`, {
      method: 'PATCH',
      headers: authHeaders(accessToken),
      body: JSON.stringify({
        correct_count: correctCount,
        wrong_count: wrongCount,
      }),
    });
    if (!res.ok) return null;
    return (await res.json()) as StudySessionDto;
  } catch {
    return null;
  }
}

export async function recordAnswer(
  accessToken: string,
  payload: {
    sessionId: string;
    unitId: number;
    roundNo: number;
    word: string;
    root: string;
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
        session_id: payload.sessionId,
        unit_id: payload.unitId,
        round_no: payload.roundNo,
        word: payload.word,
        root: payload.root,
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
