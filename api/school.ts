import type { VercelRequest,VercelResponse } from "@vercel/node";
import { pool } from "./_lib/db";
import { requireUser } from "./_lib/auth";
import { bodyObject,method } from "./_lib/http";
export default async function handler(req:VercelRequest,res:VercelResponse){
 if(!method(req,res,["GET","PATCH"]))return;
 const user=await requireUser(req,res);if(!user)return;
 if(req.method==="GET"){
  const r=await pool.query("SELECT id,name AS \"schoolName\",app_name AS \"appName\",logo_url AS logo,accent_color AS accent FROM schools WHERE id=$1",[user.schoolId]);
  return res.status(200).json({school:r.rows[0]});
 }
 const b=bodyObject(req),name=String(b.schoolName||"").trim(),app=String(b.appName||"Online Test Pro").trim(),accent=String(b.accent||"#2457a6");
 if(!name||name.length>180||!/^#[0-9a-fA-F]{6}$/.test(accent))return res.status(400).json({error:"Identitas sekolah atau warna tidak valid."});
 const logo=typeof b.logo==="string"?b.logo:"";
 if(logo.length>3_000_000)return res.status(413).json({error:"Logo terlalu besar. Gunakan URL penyimpanan gambar atau file di bawah 2 MB."});
 const r=await pool.query("UPDATE schools SET name=$1,app_name=$2,logo_url=$3,accent_color=$4,updated_at=now() WHERE id=$5 RETURNING id,name AS \"schoolName\",app_name AS \"appName\",logo_url AS logo,accent_color AS accent",[name,app,logo||null,accent,user.schoolId]);
 return res.status(200).json({school:r.rows[0]});
}
