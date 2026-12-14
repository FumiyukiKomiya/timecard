import { verifySession } from "../../../lib/auth";
import { error, type Env } from "../../../lib/util";

export const onRequest: PagesFunction<Env> = async ({ request, env, next }) => {
  if (!env.ADMIN_PASSWORD) return error("管理者パスワード（ADMIN_PASSWORD）が設定されていません", 500);
  const path = new URL(request.url).pathname;
  if (path === "/api/admin/login" || path === "/api/admin/logout") return next();
  if (!(await verifySession(env, request))) return error("ログインしてください", 401);
  return next();
};
