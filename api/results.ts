import type { VercelRequest,VercelResponse } from "@vercel/node";
import { pool } from "./_lib/db";
import { requireUser } from "./_lib/auth";
export default async function handler(req:VercelRequest,res:VercelResponse){
 if(req.method!=="GET")return res.status(405).json({error:"Method not allowed"});
 const user=await requireUser(req,res);if(!user)return;
 await pool.query("UPDATE attempts SET status='expired',submitted_at=deadline_at WHERE status='in_progress' AND deadline_at<now() AND exam_id IN (SELECT id FROM exams WHERE school_id=$1)",[user.schoolId]);
 const r=await pool.query(
  `SELECT a.id,a.exam_id AS "examId",a.student_name AS student,a.score,
    a.submitted_at AS "submittedAt",a.status,e.title AS "examTitle"
   FROM attempts a JOIN exams e ON e.id=a.exam_id
   WHERE e.school_id=$1 AND a.status IN ('submitted','expired') ORDER BY a.started_at DESC LIMIT 1000`,[user.schoolId]);
 return res.status(200).json({results:r.rows});
}
