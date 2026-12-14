import { error, isUniqueViolation, json, readJson, toIso, type Env } from "../../../../lib/util";

// 打刻忘れの手動追加
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await readJson<{ staffId?: number; clockIn?: string; clockOut?: string | null }>(request);
  const staffId = Number(body?.staffId);
  const clockIn = toIso(body?.clockIn);
  const clockOut = body?.clockOut ? toIso(body.clockOut) : null;
  if (!Number.isInteger(staffId) || !clockIn) return error("スタッフと出勤時刻を入力してください");
  if (body?.clockOut && !clockOut) return error("退勤時刻が不正です");
  if (clockOut && clockOut <= clockIn) return error("退勤時刻は出勤時刻より後にしてください");

  const staff = await env.DB.prepare("SELECT id FROM staff WHERE id = ?").bind(staffId).first();
  if (!staff) return error("スタッフが見つかりません", 404);
  try {
    await env.DB.prepare("INSERT INTO shifts (staff_id, clock_in_at, clock_out_at, edited) VALUES (?, ?, ?, 1)")
      .bind(staffId, clockIn, clockOut)
      .run();
  } catch (e) {
    if (isUniqueViolation(e)) return error("このスタッフにはすでに勤務中（未退勤）の記録があります", 409);
    throw e;
  }
  return json({ ok: true }, 201);
};
