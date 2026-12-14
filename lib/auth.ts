import type { Env } from "./util";

const COOKIE = "tc_admin";
const SESSION_SECONDS = 12 * 60 * 60;
const enc = new TextEncoder();

async function hmac(secret: string, data: string): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return crypto.subtle.sign("HMAC", key, enc.encode(data));
}

function hex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function equal(a: ArrayBuffer, b: ArrayBuffer): boolean {
  return a.byteLength === b.byteLength && crypto.subtle.timingSafeEqual(a, b);
}

export async function checkPassword(env: Env, input: string): Promise<boolean> {
  const secret = env.ADMIN_PASSWORD;
  return equal(await hmac(secret, "pw:" + input), await hmac(secret, "pw:" + secret));
}

export async function sessionCookie(env: Env, request: Request): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const sig = hex(await hmac(env.ADMIN_PASSWORD, "session:" + exp));
  return cookie(`${exp}.${sig}`, SESSION_SECONDS, request);
}

export function clearCookie(request: Request): string {
  return cookie("", 0, request);
}

function cookie(value: string, maxAge: number, request: Request): string {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

export async function verifySession(env: Env, request: Request): Promise<boolean> {
  const raw = request.headers.get("cookie") ?? "";
  const token = raw
    .split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith(COOKIE + "="))
    ?.slice(COOKIE.length + 1);
  if (!token) return false;
  const [expStr, sig] = token.split(".");
  const exp = Number(expStr);
  if (!exp || !sig || exp < Date.now() / 1000) return false;
  const expected = hex(await hmac(env.ADMIN_PASSWORD, "session:" + exp));
  return equal(enc.encode(expected).buffer as ArrayBuffer, enc.encode(sig).buffer as ArrayBuffer);
}
