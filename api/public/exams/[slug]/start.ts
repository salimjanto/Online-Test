import type { VercelRequest,VercelResponse } from "@vercel/node";
import { pool } from "../../../_lib/db";
import { bodyObject,method } from "../../../_lib/http";
export default async function handler(req:VercelRequest,res:VercelResponse){
 if(!method(req,res,["POST"]))return;
 const slug=String(req.query.slug||""),name=String(bodyObject(req).studentName||"").trim();
 if(!name||name.length>140)return res.status(400).json({error:"Nama peserta wajib diisi."});
 const exam=await pool.query("SELECT id,duration_minutes FROM exams WHERE slug=$1 AND published=true",[slug]);
 if(!exam.rowCount)return res.status(404).json({error:"Ujian tidak tersedia."});
 const row=exam.rows[0];
 const attempt=await pool.query(
  `INSERT INTO attempts(exam_id,device_hash,student_name,deadline_at)
   VALUES($1,$2,$3,now()+($4::int * interval '1 minute'))
   RETURNING id,started_at,deadline_at`,
  [row.id,"public",name,row.duration_minutes]);
 const questions=await pool.query("SELECT id,type,prompt AS text,options,points FROM questions WHERE exam_id=$1 ORDER BY position",[row.id]);
 return res.status(201).json({attemptId:attempt.rows[0].id,startedAt:attempt.rows[0].started_at,deadlineAt:attempt.rows[0].deadline_at,serverTime:new Date().toISOString(),questions:questions.rows});
}
