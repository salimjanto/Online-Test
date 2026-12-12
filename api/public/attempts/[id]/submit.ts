import type { VercelRequest,VercelResponse } from "@vercel/node";
import { pool } from "../../../_lib/db";
import { bodyObject,method } from "../../../_lib/http";
function normalize(v:unknown):string{
 if(Array.isArray(v))return JSON.stringify(v.map(x=>String(x).trim().toLowerCase()).sort());
 if(v&&typeof v==="object")return JSON.stringify(v);
 return String(v??"").trim().toLowerCase();
}
export default async function handler(req:VercelRequest,res:VercelResponse){
 if(!method(req,res,["POST"]))return;
 const attemptId=String(req.query.id||""),answers=bodyObject(req).answers;
 if(!answers||typeof answers!=="object"||Array.isArray(answers))return res.status(400).json({error:"Format jawaban tidak valid."});
 const client=await pool.connect();
 try{
  await client.query("BEGIN");
  const attempt=await client.query("SELECT id,exam_id,deadline_at,status FROM attempts WHERE id=$1 FOR UPDATE",[attemptId]);
  if(!attempt.rowCount){await client.query("ROLLBACK");return res.status(404).json({error:"Sesi ujian tidak ditemukan."});}
  const a=attempt.rows[0];
  if(a.status!=="in_progress"){await client.query("ROLLBACK");return res.status(409).json({error:"Ujian sudah dikumpulkan."});}
  const clock=await client.query("SELECT now() AS now");
  const expired=new Date(clock.rows[0].now).getTime()>new Date(a.deadline_at).getTime();
  const questions=await client.query("SELECT id,type,answer_key,points FROM questions WHERE exam_id=$1",[a.exam_id]);
  let earned=0,total=0;
  for(const q of questions.rows){
    if(q.type!=="essay")total+=Number(q.points);
    const answer=(answers as Record<string,unknown>)[q.id]??null;
    let points=0;
    if(answer!==null && q.type!=="essay" && normalize(answer)===normalize(q.answer_key))points=Number(q.points);
    if(!expired && answer!==null)await client.query(
      `INSERT INTO responses(attempt_id,question_id,answer,awarded_points,graded_by)
       VALUES($1,$2,$3,$4,'server') ON CONFLICT(attempt_id,question_id) DO UPDATE SET answer=EXCLUDED.answer,awarded_points=EXCLUDED.awarded_points,updated_at=now()`,
      [attemptId,q.id,JSON.stringify(answer),q.type==="essay"?null:points]);
    if(!expired)earned+=points;
  }
  const score=total?Math.round(earned/total*100):null;
  await client.query("UPDATE attempts SET status=$1,submitted_at=now(),score=$2 WHERE id=$3",[expired?"expired":"submitted",expired?null:score,attemptId]);
  await client.query("COMMIT");
  return res.status(200).json({ok:true,expired,score:expired?null:score,message:expired?"Waktu ujian telah habis.":"Jawaban berhasil dikumpulkan."});
 }catch(e){await client.query("ROLLBACK");return res.status(500).json({error:"Gagal memproses pengumpulan ujian."});}finally{client.release();}
}
