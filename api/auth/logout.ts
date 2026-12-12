import type { VercelRequest,VercelResponse } from "@vercel/node";
import { clearCookie } from "../_lib/http";
export default async function handler(req:VercelRequest,res:VercelResponse) {
  if(req.method!=="POST") return res.status(405).json({error:"Method not allowed"});
  clearCookie(res,"otp_session");
  return res.status(200).json({ok:true});
}
