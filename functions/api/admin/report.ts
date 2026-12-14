import { error, json, monthRangeUtc, type Env } from "../../../lib/util";

interface ShiftRow {
  id: number;
  staffId: number;
  clockInAt: string;
  clockOutAt: string | null;
  clockInLat: number | null;
  clockInLng: number | null;
  clockInAccuracy: number | null;
  clockOutLat: number | null;
  clockOutLng: number | null;
  clockOutAccuracy: number | null;
  edited: number;
}

// 月次集計：?month=YYYY-MM（日本時間）。出勤時刻がその月に入る勤務を集計
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const month = new URL(request.url).searchParams.get("month") ?? "";
  const range = monthRangeUtc(month);
  if (!range) return error("month は YYYY-MM 形式で指定してください");

  const [staffRes, shiftRes] = await env.DB.batch([
    env.DB.prepare(
      `SELECT id, name, active FROM staff
        WHERE active = 1
           OR id IN (SELECT staff_id FROM shifts WHERE clock_in_at >= ?1 AND clock_in_at < ?2)
        ORDER BY active DESC, sort_order, id`,
    ).bind(range.start, range.end),
    env.DB.prepare(
      `SELECT id, staff_id AS staffId, clock_in_at AS clockInAt, clock_out_at AS clockOutAt,
              clock_in_lat AS clockInLat, clock_in_lng AS clockInLng, clock_in_accuracy AS clockInAccuracy,
              clock_out_lat AS clockOutLat, clock_out_lng AS clockOutLng, clock_out_accuracy AS clockOutAccuracy,
              edited
         FROM shifts
        WHERE clock_in_at >= ?1 AND clock_in_at < ?2
        ORDER BY clock_in_at`,
    ).bind(range.start, range.end),
  ]);

  const shifts = shiftRes.results as unknown as ShiftRow[];
  const jstDate = (iso: string) => new Date(Date.parse(iso) + 9 * 3600_000).toISOString().slice(0, 10);

  const staff = (staffRes.results as { id: number; name: string; active: number }[]).map((s) => {
    const mine = shifts
      .filter((sh) => sh.staffId === s.id)
      .map((sh) => ({
        ...sh,
        minutes: sh.clockOutAt ? Math.round((Date.parse(sh.clockOutAt) - Date.parse(sh.clockInAt)) / 60000) : null,
      }));
    return {
      id: s.id,
      name: s.name,
      active: !!s.active,
      days: new Set(mine.map((sh) => jstDate(sh.clockInAt))).size,
      totalMinutes: mine.reduce((sum, sh) => sum + (sh.minutes ?? 0), 0),
      openCount: mine.filter((sh) => !sh.clockOutAt).length,
      shifts: mine,
    };
  });

  return json({ month, staff });
};
