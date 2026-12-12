import type { VercelRequest, VercelResponse } from "@vercel/node";
import { OAuth2Client } from "google-auth-library";
import { jwtVerify } from "jose";
import { pool } from "../_lib/db";
import { cookieMap, clearCookie, setCookie } from "../_lib/http";
import { createSession } from "../_lib/auth";

function key() {
  const value=process.env.SESSION_SECRET;
  if(!value || value.length<32) throw new Error("SESSION_SECRET must contain at least 32 characters.");
  return new TextEncoder().encode(value);
}
export default async function handler(req:VercelRequest,res:VercelResponse) {
  if(req.method!=="GET") return res.status(405).end();
  const {code,state,error}=req.query;
  const cookies=cookieMap(req);
  try {
    if(error) throw new Error("Google login dibatalkan.");
    const stored=cookies.otp_oauth_state;
    if(!stored || typeof state!=="string" || typeof code!=="string") throw new Error("OAuth state atau authorization code tidak ditemukan.");
    const verified=await jwtVerify(stored,key());
    if(verified.payload.state!==state) throw new Error("OAuth state tidak cocok.");
    const clientId=process.env.GOOGLE_CLIENT_ID, clientSecret=process.env.GOOGLE_CLIENT_SECRET, redirect=process.env.GOOGLE_REDIRECT_URI;
    if(!clientId||!clientSecret||!redirect) throw new Error("Konfigurasi Google OAuth belum lengkap.");
    const client=new OAuth2Client(clientId,clientSecret,redirect);
    const {tokens}=await client.getToken(code);
    if(!tokens.id_token) throw new Error("Google tidak mengembalikan ID token.");
    const ticket=await client.verifyIdToken({idToken:tokens.id_token,audience:clientId});
    const profile=ticket.getPayload();
    if(!profile?.sub || !profile.email || !profile.email_verified) throw new Error("Akun Google belum terverifikasi.");
    const allowed=(process.env.ALLOWED_ADMIN_EMAILS||"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);
    if(!allowed.length) throw new Error("ALLOWED_ADMIN_EMAILS belum diatur. Tambahkan email administrator terlebih dahulu.");
    if(!allowed.includes(profile.email.toLowerCase())) throw new Error("Email ini belum diizinkan menjadi administrator.");
    const clientDb=await pool.connect();
    try {
      await clientDb.query("BEGIN");
      let school=await clientDb.query("SELECT id FROM schools ORDER BY created_at ASC LIMIT 1");
      let schoolId:string;
      if(!school.rowCount) {
        const created=await clientDb.query("INSERT INTO schools(name,app_name) VALUES($1,$2) RETURNING id",[process.env.DEFAULT_SCHOOL_NAME||"Sekolah Anda",process.env.DEFAULT_APP_NAME||"Online Test Pro"]);
        schoolId=created.rows[0].id;
      } else schoolId=school.rows[0].id;
      const userResult=await clientDb.query(
        `INSERT INTO users(school_id,google_sub,email,display_name,role)
         VALUES($1,$2,$3,$4,$5)
         ON CONFLICT(google_sub) DO UPDATE SET email=EXCLUDED.email,display_name=EXCLUDED.display_name
         RETURNING id,email,display_name,role,school_id`,
        [schoolId,profile.sub,profile.email,profile.name||profile.email,"owner"]
      );
      await clientDb.query("COMMIT");
      const u=userResult.rows[0];
      const token=await createSession({id:u.id,email:u.email,name:u.display_name,role:u.role,schoolId:u.school_id});
      setCookie(res,"otp_session",token,7*24*60*60);
    } catch(e) { await clientDb.query("ROLLBACK"); throw e; }
    finally { clientDb.release(); }
    clearCookie(res,"otp_oauth_state");
    return res.redirect(302,"/dashboard");
  } catch(e) {
    clearCookie(res,"otp_oauth_state");
    return res.redirect(302,"/login?error="+encodeURIComponent(e instanceof Error?e.message:"Login gagal"));
  }
}
