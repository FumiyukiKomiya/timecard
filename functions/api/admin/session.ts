import { json, type Env } from "../../../lib/util";

// ミドルウェアを通過できればログイン済み
export const onRequestGet: PagesFunction<Env> = async () => json({ ok: true });
