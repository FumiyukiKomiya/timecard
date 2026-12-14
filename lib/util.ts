export interface Env {
  DB: D1Database;
  ADMIN_PASSWORD: string;
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export function error(message: string, status = 400): Response {
  return json({ error: message }, status);
}

export async function readJson<T = Record<string, unknown>>(request: Request): Promise<T | null> {
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) return null;
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

/** "YYYY-MM"（日本時間の月）→ UTC の [開始, 終了) ISO 文字列 */
export function monthRangeUtc(month: string): { start: string; end: string } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  if (mo < 1 || mo > 12) return null;
  const JST = 9 * 60 * 60 * 1000;
  const start = new Date(Date.UTC(y, mo - 1, 1) - JST);
  const end = new Date(Date.UTC(y, mo, 1) - JST);
  return { start: start.toISOString(), end: end.toISOString() };
}

/** 入力を UTC ISO 文字列に正規化。不正なら null */
export function toIso(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  const t = Date.parse(value);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

export function isUniqueViolation(e: unknown): boolean {
  return String((e as Error)?.message ?? e).includes("UNIQUE");
}
