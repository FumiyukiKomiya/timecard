import { checkPassword, sessionCookie } from "../../../lib/auth";
import { error, json, readJson, type Env } from "../../../lib/util";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await readJson<{ password?: string }>(request);
  if (!body || typeof body.password !== "string" || !(await checkPassword(env, body.password))) {
    await new Promise((r) => setTimeout(r, 800)); // 総当たり対策の簡易ウェイト
    return error("パスワードが違います", 401);
  }
  const res = json({ ok: true });
  res.headers.append("set-cookie", await sessionCookie(env, request));
  return res;
};
