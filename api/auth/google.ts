import { randomUUID } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { OAuth2Client } from "google-auth-library";
import { SignJWT } from "jose";
import { method, setCookie } from "../_lib/http";

function oauth() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URI) throw new Error("Google OAuth environment variables are missing.");
  return new OAuth2Client(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI);
}
function stateKey() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters.");
  return new TextEncoder().encode(value);
}
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!method(req,res,["GET"])) return;
  try {
    const state = randomUUID();
    const signed = await new SignJWT({ state }).setProtectedHeader({alg:"HS256"}).setIssuedAt().setExpirationTime("10m").sign(stateKey());
    setCookie(res,"otp_oauth_state",signed,600);
    const url = oauth().generateAuthUrl({ access_type:"online", scope:["openid","email","profile"], state, prompt:"select_account" });
    return res.redirect(302,url);
  } catch (e) { return res.status(500).json({error:e instanceof Error?e.message:"OAuth initialization failed"}); }
}
