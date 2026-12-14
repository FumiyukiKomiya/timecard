import { error, json, readJson, type Env } from "../../../../lib/util";

export const onRequestPatch: PagesFunction<Env> = async ({ request, env, params }) => {
  const id = Number(params.id);
  const body = await readJson<{ name?: string; active?: boolean; sortOrder?: number }>(request);
  if (!Number.isInteger(id) || !body) return error("リクエストが不正です");

  const sets: string[] = [];
  const binds: unknown[] = [];
  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (!name || name.length > 50) return error("名前を1〜50文字で入力してください");
    sets.push("name = ?");
    binds.push(name);
  }
  if (body.active !== undefined) {
    sets.push("active = ?");
    binds.push(body.active ? 1 : 0);
  }
  if (body.sortOrder !== undefined && Number.isInteger(body.sortOrder)) {
    sets.push("sort_order = ?");
    binds.push(body.sortOrder);
  }
  if (!sets.length) return error("変更内容がありません");

  const res = await env.DB.prepare(`UPDATE staff SET ${sets.join(", ")} WHERE id = ?`)
    .bind(...binds, id)
    .run();
  if (!res.meta.changes) return error("スタッフが見つかりません", 404);
  return json({ ok: true });
};
