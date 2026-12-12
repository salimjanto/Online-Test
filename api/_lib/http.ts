import type { VercelRequest, VercelResponse } from "@vercel/node";

export function method(req: VercelRequest, res: VercelResponse, allowed: string[]) {
  if (!allowed.includes(req.method || "")) {
    res.setHeader("Allow", allowed.join(", "));
    res.status(405).json({ error: "Method not allowed" });
    return false;
  }
  return true;
}
export function jsonError(res: VercelResponse, status: number, message: string) {
  return res.status(status).json({ error: message });
}
export function cookieMap(req: VercelRequest): Record<string, string> {
  const raw = req.headers.cookie || "";
  return Object.fromEntries(raw.split(";").map(v => v.trim()).filter(Boolean).map(v => {
    const i = v.indexOf("=");
    return [decodeURIComponent(v.slice(0, i)), decodeURIComponent(v.slice(i + 1))];
  }));
}
function appendCookie(res: VercelResponse, cookie: string) {
  const current = res.getHeader("Set-Cookie");
  const previous = Array.isArray(current) ? current.map(String) : current ? [String(current)] : [];
  res.setHeader("Set-Cookie", [...previous, cookie]);
}
export function setCookie(res: VercelResponse, name: string, value: string, maxAge: number, sameSite: "Lax" | "Strict" = "Lax") {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  appendCookie(res, `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=${sameSite}; Max-Age=${maxAge}${secure}`);
}
export function clearCookie(res: VercelResponse, name: string) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  appendCookie(res, `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
}
export function bodyObject(req: VercelRequest): Record<string, unknown> {
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  return req.body && typeof req.body === "object" ? req.body as Record<string, unknown> : {};
}
