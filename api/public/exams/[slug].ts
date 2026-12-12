import type { VercelRequest,VercelResponse } from "@vercel/node";
import { pool } from "../../_lib/db";
import { method } from "../../_lib/http";
export default async function handler(req:VercelRequest,res:VercelResponse){
 if(!method(req,res,["GET"]))return;
 const slug=String(req.query.slug||"");
 const r=await pool.query(
  `SELECT e.id,e.title,e.description,e.slug,e.duration_minutes AS duration,s.name AS "schoolName",s.app_name AS "appName",s.logo_url AS logo
   FROM exams e JOIN schools s ON s.id=e.school_id WHERE e.slug=$1 AND e.published=true`,[slug]);
 if(!r.rowCount)return res.status(404).json({error:"Ujian tidak ditemukan atau belum dipublikasikan."});
 const q=await pool.query("SELECT id,type,prompt AS text,options,points FROM questions WHERE exam_id=$1 ORDER BY position",[r.rows[0].id]);
 return res.status(200).json({exam:{...r.rows[0],questions:q.rows}});
}
