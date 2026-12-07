import type { LlmSettings } from '../context/LlmSettingsContext';

const API_BASE = '/api';
const CHAT_TIMEOUT_MS = 95_000;

function buildHeaders(accessToken: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${accessToken}`,
  };
}

function formatApiDetail(detail: unknown): string {
  if (detail == null || detail === '') return '';
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          const row = item as { msg?: string; loc?: unknown[]; type?: string };
          const where = Array.isArray(row.loc)
            ? row.loc.filter((x) => x !== 'body').join('.')
            : '';
          const msg = row.msg || JSON.stringify(item);
          return where ? `${where}: ${msg}` : msg;
        }
        return String(item);
      })
      .filter(Boolean)
      .join('；');
  }
  if (typeof detail === 'object') {
    try {
      return JSON.stringify(detail);
    } catch {
      return 'Request failed';
    }
  }
  return String(detail);
}

async function parseErrorResponse(res: Response): Promise<string> {
  const raw = await res.text().catch(() => '');
  try {
    const json = JSON.parse(raw) as { detail?: unknown; message?: unknown };
    const formatted =
      formatApiDetail(json.detail) || formatApiDetail(json.message);
    if (formatted) return formatted;
  } catch {
    /* use raw text */
  }
  return raw || `Request failed (${res.status})`;
}

export interface ChatMessagePayload {
  role: 'user' | 'assistant';
  content: string;
}

export interface JudgePayload {
  word: string;
  definition: string;
  root: string;
  rootMeaning: string;
  userExplanation: string;
  mode?: 'roots' | 'words';
}

export interface JudgeResult {
  verdict: '正确' | '错误';
  feedback: string;
}

function parseSsePayload(line: string): {
  content?: string;
  error?: unknown;
  verdict?: string;
  feedback?: string;
} | null {
  if (!line.startsWith('data: ')) return null;
  const payload = line.slice(6).trim();
  if (payload === '[DONE]') return null;
  try {
    return JSON.parse(payload) as { content?: string; error?: string };
  } catch {
    return null;
  }
}

/** 对话：走本站 Agent（/api），由后端按用户配置的 BaseUrl 调用 LLM */
export async function sendChatStream(
  message: string,
  history: ChatMessagePayload[],
  settings: LlmSettings,
  accessToken: string,
  onDelta: (delta: string) => void,
  options?: { signal?: AbortSignal; onConnected?: () => void }
): Promise<void> {
  const abortSignal = options?.signal ?? AbortSignal.timeout(CHAT_TIMEOUT_MS);

  const res = await fetch(`${API_BASE}/chat/stream`, {
    method: 'POST',
    headers: buildHeaders(accessToken),
    body: JSON.stringify({
      message,
      history,
      base_url: settings.baseUrl,
      api_key: settings.apiKey,
      model: settings.model,
    }),
    signal: abortSignal,
  });

  options?.onConnected?.();

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  if (!res.body) {
    throw new Error('服务器未返回流式数据');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let lineBuffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    lineBuffer += decoder.decode(value, { stream: true });
    const lines = lineBuffer.split('\n');
    lineBuffer = lines.pop() ?? '';

    for (const line of lines) {
      const parsed = parseSsePayload(line);
      if (!parsed) continue;
      if (parsed.error) {
        throw new Error(formatApiDetail(parsed.error) || '请求失败');
      }
      if (parsed.content) onDelta(parsed.content);
    }
  }
}

/** 阅卷：SSE 流式，走本站 Agent（/api） */
export async function sendJudgeStream(
  payload: JudgePayload,
  settings: LlmSettings,
  accessToken: string,
  onDelta: (delta: string) => void,
  options?: { signal?: AbortSignal }
): Promise<JudgeResult> {
  const abortSignal = options?.signal ?? AbortSignal.timeout(CHAT_TIMEOUT_MS);

  const mode = payload.mode ?? (payload.root ? 'roots' : 'words');
  // 单词模式可能无释义/词根；补占位避免旧后端 min_length 校验 422
  const definition =
    (payload.definition || '').trim() ||
    (mode === 'words' ? '（无标准释义，请依据该词常见含义评判）' : '—');
  const root = (payload.root || '').trim() || (mode === 'words' ? '—' : '—');
  const rootMeaning =
    (payload.rootMeaning || '').trim() || (mode === 'words' ? '单词释义' : '—');

  const res = await fetch(`${API_BASE}/judge/stream`, {
    method: 'POST',
    headers: buildHeaders(accessToken),
    body: JSON.stringify({
      word: payload.word,
      definition,
      root,
      root_meaning: rootMeaning,
      user_explanation: payload.userExplanation,
      mode,
      base_url: settings.baseUrl,
      api_key: settings.apiKey,
      model: settings.model,
    }),
    signal: abortSignal,
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  if (!res.body) {
    throw new Error('服务器未返回流式数据');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let lineBuffer = '';
  let result: JudgeResult | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    lineBuffer += decoder.decode(value, { stream: true });
    const lines = lineBuffer.split('\n');
    lineBuffer = lines.pop() ?? '';

    for (const line of lines) {
      const parsed = parseSsePayload(line);
      if (!parsed) continue;
      if (parsed.error) throw new Error(formatApiDetail(parsed.error) || '阅卷失败');
      if (parsed.verdict) {
        const verdict = parsed.verdict.includes('正确') ? '正确' : '错误';
        result = { verdict, feedback: parsed.feedback ?? '' };
      }
      if (parsed.content) onDelta(parsed.content);
    }
  }

  if (!result) {
    throw new Error('阅卷未返回裁决结果');
  }
  return result;
}

/** 阅卷：走本站 Agent（/api） */
export async function sendJudge(
  payload: JudgePayload,
  settings: LlmSettings,
  accessToken: string
): Promise<JudgeResult> {
  const mode = payload.mode ?? (payload.root ? 'roots' : 'words');
  const definition =
    (payload.definition || '').trim() ||
    (mode === 'words' ? '（无标准释义，请依据该词常见含义评判）' : '—');
  const root = (payload.root || '').trim() || '—';
  const rootMeaning =
    (payload.rootMeaning || '').trim() || (mode === 'words' ? '单词释义' : '—');

  const res = await fetch(`${API_BASE}/judge`, {
    method: 'POST',
    headers: buildHeaders(accessToken),
    body: JSON.stringify({
      word: payload.word,
      definition,
      root,
      root_meaning: rootMeaning,
      user_explanation: payload.userExplanation,
      mode,
      base_url: settings.baseUrl,
      api_key: settings.apiKey,
      model: settings.model,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  const data = (await res.json()) as { verdict: string; feedback: string };
  const verdict = data.verdict?.includes('正确') ? '正确' : '错误';
  return { verdict, feedback: data.feedback ?? '' };
}

/** 测试连通性：短 prompt，响应更快 */
export async function testLlmConnection(
  settings: Pick<LlmSettings, 'baseUrl' | 'apiKey' | 'model'>,
  accessToken: string
): Promise<string> {
  const res = await fetch(`${API_BASE}/test`, {
    method: 'POST',
    headers: buildHeaders(accessToken),
    body: JSON.stringify({
      base_url: settings.baseUrl,
      api_key: settings.apiKey,
      model: settings.model,
    }),
    signal: AbortSignal.timeout(CHAT_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  const data = (await res.json()) as { reply: string };
  return data.reply ?? '';
}

export async function sendChat(
  message: string,
  history: ChatMessagePayload[],
  settings: LlmSettings,
  accessToken: string
): Promise<string> {
  const res = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: buildHeaders(accessToken),
    body: JSON.stringify({
      message,
      history,
      base_url: settings.baseUrl,
      api_key: settings.apiKey,
      model: settings.model,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  const data = (await res.json()) as { reply: string };
  return data.reply ?? '';
}
