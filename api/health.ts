import type { VercelRequest,VercelResponse } from "@vercel/node";
import { pool } from "./_lib/db";
export default async function handler(req:VercelRequest,res:VercelResponse){
 if(req.method!=="GET")return res.status(405).json({error:"Method not allowed"});
 const config={
  databaseConfigured:Boolean(process.env.DATABASE_URL),
  googleOAuthConfigured:Boolean(process.env.GOOGLE_CLIENT_ID&&process.env.GOOGLE_CLIENT_SECRET&&process.env.GOOGLE_REDIRECT_URI),
  sessionConfigured:Boolean(process.env.SESSION_SECRET&&process.env.SESSION_SECRET.length>=32),
  adminAllowlistConfigured:Boolean((process.env.ALLOWED_ADMIN_EMAILS||"").split(",").some(v=>v.trim()))
 };
 try{
  await pool.query("SELECT 1");
  return res.status(200).json({ok:Object.values(config).every(Boolean),database:"connected",config});
 }catch{
  return res.status(503).json({ok:false,database:"unavailable",config});
 }
}
