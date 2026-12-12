import type { VercelRequest,VercelResponse } from "@vercel/node";
import { pool } from "../_lib/db";
import { requireUser } from "../_lib/auth";
import { bodyObject,method } from "../_lib/http";
const allowed=["multiple_choice","multiple_select","true_false","short_answer","fill_blank","numeric","matching","ordering","essay"];
export default async function handler(req:VercelRequest,res:VercelResponse) {
  if(!method(req,res,["GET","PATCH","DELETE"])) return;
  const user=await requireUser(req,res);if(!user)return;
  const id=String(req.query.id||"");
  const found=await pool.query("SELECT id FROM exams WHERE id=$1 AND school_id=$2",[id,user.schoolId]);
  if(!found.rowCount)return res.status(404).json({error:"Ujian tidak ditemukan."});
  if(req.method==="DELETE"){await pool.query("DELETE FROM exams WHERE id=$1 AND school_id=$2",[id,user.schoolId]);return res.status(200).json({ok:true});}
  if(req.method==="GET"){
    const r=await pool.query(`SELECT e.id,e.title,e.slug,e.description,e.duration_minutes AS duration,e.published,
      COALESCE(json_agg(json_build_object('id',q.id,'type',q.type,'text',q.prompt,'options',q.options,'answer',q.answer_key,'points',q.points,'explanation',q.explanation) ORDER BY q.position) FILTER(WHERE q.id IS NOT NULL),'[]') AS questions
      FROM exams e LEFT JOIN questions q ON q.exam_id=e.id WHERE e.id=$1 GROUP BY e.id`,[id]);
    return res.status(200).json({exam:r.rows[0]});
  }
  const b=bodyObject(req);
  if(typeof b.published==="boolean" && b.questions===undefined){
    await pool.query("UPDATE exams SET published=$1,updated_at=now() WHERE id=$2 AND school_id=$3",[b.published,id,user.schoolId]);
    return res.status(200).json({ok:true});
  }
  const title=String(b.title||"").trim(),duration=Number(b.duration||60);
  if(!title||!Number.isInteger(duration)||duration<1||duration>600||!Array.isArray(b.questions)||b.questions.length>200)return res.status(400).json({error:"Data ujian tidak valid."});
  for(const q of b.questions){if(!q||typeof q.text!=="string"||!allowed.includes(q.type)||!Number.isFinite(Number(q.points))||Number(q.points)<=0)return res.status(400).json({error:"Ada data soal yang tidak valid."});}
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    await client.query("UPDATE exams SET title=$1,description=$2,duration_minutes=$3,published=$4,updated_at=now() WHERE id=$5 AND school_id=$6",[title,String(b.description||""),duration,Boolean(b.published),id,user.schoolId]);
    await client.query("DELETE FROM questions WHERE exam_id=$1",[id]);
    for(let i=0;i<b.questions.length;i++){const q=b.questions[i];await client.query(
      `INSERT INTO questions(exam_id,position,type,prompt,options,answer_key,points,explanation) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
      [id,i+1,q.type,String(q.text).trim(),JSON.stringify(Array.isArray(q.options)?q.options:[]),JSON.stringify(q.answer??null),Number(q.points),String(q.explanation||"")]
    );}
    await client.query("COMMIT");return res.status(200).json({ok:true});
  }catch(e){await client.query("ROLLBACK");return res.status(500).json({error:"Gagal memperbarui ujian."});}finally{client.release();}
}
