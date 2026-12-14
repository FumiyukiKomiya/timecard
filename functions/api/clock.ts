import { error, isUniqueViolation, json, readJson, type Env } from "../../lib/util";

interface ClockBody {
  staffId?: number;
  action?: "in" | "out";
  location?: { lat?: number; lng?: number; accuracy?: number } | null;
}

function num(v: unknown, min: number, max: number): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await readJson<ClockBody>(request);
  if (!body) return error("リクエストが不正です");
  const staffId = Number(body.staffId);
  if (!Number.isInteger(staffId)) return error("スタッフを選択してください");
  if (body.action !== "in" && body.action !== "out") return error("操作が不正です");

  const staff = await env.DB.prepare("SELECT id, name FROM staff WHERE id = ? AND active = 1")
    .bind(staffId)
    .first<{ id: number; name: string }>();
  if (!staff) return error("スタッフが見つかりません", 404);

  let lat = num(body.location?.lat, -90, 90);
  let lng = num(body.location?.lng, -180, 180);
  if (lat === null || lng === null) lat = lng = null;
  const accuracy = lat === null ? null : num(body.location?.accuracy, 0, 1e7);

  // 時刻はサーバー側で決める（端末の時計は信用しない）
  const now = new Date().toISOString();

  if (body.action === "in") {
    try {
      await env.DB.prepare(
        `INSERT INTO shifts (staff_id, clock_in_at, clock_in_lat, clock_in_lng, clock_in_accuracy)
         VALUES (?, ?, ?, ?, ?)`,
      )
        .bind(staffId, now, lat, lng, accuracy)
        .run();
    } catch (e) {
      if (isUniqueViolation(e)) return error(`${staff.name}さんはすでに出勤中です`, 409);
      throw e;
    }
  } else {
    const res = await env.DB.prepare(
      `UPDATE shifts
          SET clock_out_at = ?, clock_out_lat = ?, clock_out_lng = ?, clock_out_accuracy = ?
        WHERE staff_id = ? AND clock_out_at IS NULL`,
    )
      .bind(now, lat, lng, accuracy, staffId)
      .run();
    if (!res.meta.changes) return error(`${staff.name}さんの出勤記録がありません`, 409);
  }

  return json({ ok: true, action: body.action, at: now, name: staff.name, hasLocation: lat !== null });
};
