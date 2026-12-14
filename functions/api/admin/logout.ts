import { clearCookie } from "../../../lib/auth";
import { json, type Env } from "../../../lib/util";

export const onRequestPost: PagesFunction<Env> = async ({ request }) => {
  const res = json({ ok: true });
  res.headers.append("set-cookie", clearCookie(request));
  return res;
};
