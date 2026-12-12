import { SignJWT, jwtVerify } from "jose";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { cookieMap, jsonError } from "./http";

const cookieName = "otp_session";
function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters.");
  return new TextEncoder().encode(value);
}
export type SessionUser = { id: string; email: string; name: string; schoolId: string; role: string };
export async function createSession(user: SessionUser) {
  return new SignJWT({ email: user.email, name: user.name, schoolId: user.schoolId, role: user.role })
    .setProtectedHeader({ alg: "HS256" }).setSubject(user.id).setIssuedAt().setExpirationTime("7d").sign(secret());
}
export async function readSession(req: VercelRequest): Promise<SessionUser | null> {
  const token = cookieMap(req)[cookieName];
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub || !payload.email || !payload.schoolId || !payload.role) return null;
    return { id: payload.sub, email: String(payload.email), name: String(payload.name || ""), schoolId: String(payload.schoolId), role: String(payload.role) };
  } catch { return null; }
}
export async function requireUser(req: VercelRequest, res: VercelResponse) {
  try {
    const user = await readSession(req);
    if (!user) { jsonError(res, 401, "Silakan login kembali."); return null; }
    return user;
  } catch { jsonError(res, 500, "Konfigurasi sesi server belum lengkap."); return null; }
}
export { cookieName };
