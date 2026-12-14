import { error, json, readJson, type Env } from "../../../../lib/util";

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const { results } = await env.DB.prepare(
    "SELECT id, name, active, sort_order AS sortOrder FROM staff ORDER BY active DESC, sort_order, id",
  ).all();
  return json({ staff: results });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await readJson<{ name?: string }>(request);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 50) return error("名前を1〜50文字で入力してください");
  const max = await env.DB.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM staff").first<{ m: number }>();
  const row = await env.DB.prepare("INSERT INTO staff (name, sort_order) VALUES (?, ?) RETURNING id")
    .bind(name, (max?.m ?? 0) + 1)
    .first<{ id: number }>();
  return json({ ok: true, id: row?.id }, 201);
};
