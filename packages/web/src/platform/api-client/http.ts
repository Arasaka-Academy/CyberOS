/**
 * [INPUT]: 同源请求地址与 Fetch 参数。
 * [OUTPUT]: JSON 请求、在途读取复用、指定字段读取、空响应与保留状态码和错误码的异常。
 * [POS]: Web API 公共传输层。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
export function jsonRequest(method: string, input: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input)
  };
}

async function ensureOk(response: Response): Promise<void> {
  if (response.ok) {
    return;
  }

  let message = response.statusText;
  let code: string | undefined;
  try {
    const body = (await response.json()) as { error?: string; code?: string };
    message = body.error ?? message;
    code = body.code;
  } catch {
    // Keep status text.
  }

  const error = Object.assign(new Error(message), {
    statusCode: response.status,
    ...(code ? { code } : {})
  });
  throw error;
}

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  await ensureOk(response);
  return (await response.json()) as T;
}

export async function fetchField<Key extends string, Value>(
  url: string,
  field: Key,
  init?: RequestInit
): Promise<Value> {
  const body = await fetchJson<Record<Key, Value>>(url, init);
  return body[field];
}

export async function fetchEmpty(url: string, init?: RequestInit): Promise<void> {
  const response = await fetch(url, init);
  await ensureOk(response);
}

/** Share only pending reads of the same URL and revision, even when an older request settles late. */
export function sharedRead<T>(load: (url: string) => Promise<T>) {
  const pending = new Map<string, { revision: number; request: Promise<T> }>();
  return (url: string, revision: number): Promise<T> => {
    const current = pending.get(url);
    if (current?.revision === revision) return current.request;
    const request = load(url).finally(() => {
      if (pending.get(url)?.request === request) pending.delete(url);
    });
    pending.set(url, { revision, request });
    return request;
  };
}
