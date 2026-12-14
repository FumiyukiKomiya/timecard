import { error, isUniqueViolation, json, readJson, toIso, type Env } from "../../../../lib/util";

// 時刻の修正
export const onRequestPatch: PagesFunction<Env> = async ({ request, env, params }) => {
  const id = Number(params.id);
  const body = await readJson<{ clockIn?: string; clockOut?: string | null }>(request);
  const clockIn = toIso(body?.clockIn);
  const clockOut = body?.clockOut ? toIso(body.clockOut) : null;
  if (!Number.isInteger(id) || !clockIn) return error("出勤時刻を入力してください");
  if (body?.clockOut && !clockOut) return error("退勤時刻が不正です");
  if (clockOut && clockOut <= clockIn) return error("退勤時刻は出勤時刻より後にしてください");

  try {
    const res = await env.DB.prepare("UPDATE shifts SET clock_in_at = ?, clock_out_at = ?, edited = 1 WHERE id = ?")
      .bind(clockIn, clockOut, id)
      .run();
    if (!res.meta.changes) return error("記録が見つかりません", 404);
  } catch (e) {
    if (isUniqueViolation(e)) return error("このスタッフにはすでに勤務中（未退勤）の記録があります", 409);
    throw e;
  }
  return json({ ok: true });
};

export const onRequestDelete: PagesFunction<Env> = async ({ env, params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) return error("リクエストが不正です");
  const res = await env.DB.prepare("DELETE FROM shifts WHERE id = ?").bind(id).run();
  if (!res.meta.changes) return error("記録が見つかりません", 404);
  return json({ ok: true });
};
