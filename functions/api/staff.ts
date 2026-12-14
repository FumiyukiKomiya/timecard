import { json, type Env } from "../../lib/util";

// 打刻画面用：有効なスタッフと勤務中かどうか
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const { results } = await env.DB.prepare(
    `SELECT s.id, s.name, sh.clock_in_at AS workingSince
       FROM staff s
       LEFT JOIN shifts sh ON sh.staff_id = s.id AND sh.clock_out_at IS NULL
      WHERE s.active = 1
      ORDER BY s.sort_order, s.id`,
  ).all();
  return json({ staff: results });
};
