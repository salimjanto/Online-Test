import { randomUUID } from "node:crypto";
import type { VercelRequest,VercelResponse } from "@vercel/node";
import { pool } from "../_lib/db";
import { requireUser } from "../_lib/auth";
import { bodyObject,method } from "../_lib/http";
const allowedTypes=["multiple_choice","multiple_select","true_false","short_answer","fill_blank","numeric","matching","ordering","essay"];
function cleanQuestions(input:unknown) {
  if(!Array.isArray(input)||input.length>200) throw new Error("Daftar soal tidak valid (maksimal 200 soal).");
  return input.map((raw:any,i)=>{
    if(!raw || typeof raw.text!=="string" || !raw.text.trim()) throw new Error("Teks soal nomor "+(i+1)+" wajib diisi.");
    if(!allowedTypes.includes(raw.type)) throw new Error("Jenis soal nomor "+(i+1)+" tidak dikenal.");
    const points=Number(raw.points);
    if(!Number.isFinite(points)||points<=0||points>1000) throw new Error("Bobot soal tidak valid.");
    return {type:raw.type,prompt:raw.text.trim(),options:Array.isArray(raw.options)?raw.options:[],answer_key:raw.answer??null,points,explanation:typeof raw.explanation==="string"?raw.explanation:""};
  });
}
export default async function handler(req:VercelRequest,res:VercelResponse) {
  if(!method(req,res,["GET","POST"])) return;
  const user=await requireUser(req,res); if(!user) return;
  if(req.method==="GET") {
    const result=await pool.query(
      `SELECT e.id,e.title,e.slug,e.description,e.duration_minutes AS duration,e.published,e.created_at AS "createdAt",
       COALESCE(json_agg(json_build_object('id',q.id,'type',q.type,'text',q.prompt,'options',q.options,'answer',q.answer_key,'points',q.points,'explanation',q.explanation) ORDER BY q.position) FILTER(WHERE q.id IS NOT NULL),'[]') AS questions,
       (SELECT count(*) FROM attempts a WHERE a.exam_id=e.id) AS attempts
       FROM exams e LEFT JOIN questions q ON q.exam_id=e.id WHERE e.school_id=$1 GROUP BY e.id ORDER BY e.created_at DESC`,
      [user.schoolId]);
    return res.status(200).json({exams:result.rows});
  }
  try {
    const body=bodyObject(req), title=String(body.title||"").trim(), description=String(body.description||"");
    const duration=Number(body.duration||60), questions=cleanQuestions(body.questions);
    if(!title||title.length>180) return res.status(400).json({error:"Nama ujian wajib diisi (maksimal 180 karakter)."});
    if(!Number.isInteger(duration)||duration<1||duration>600) return res.status(400).json({error:"Durasi harus 1 sampai 600 menit."});
    const slug=(title.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,70)||"ujian")+"-"+randomUUID().slice(0,8);
    const client=await pool.connect();
    try {
      await client.query("BEGIN");
      const exam=(await client.query(
        `INSERT INTO exams(school_id,created_by,title,slug,description,duration_minutes,published)
         VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,slug`,
        [user.schoolId,user.id,title,slug,description,duration,Boolean(body.published)]
      )).rows[0];
      for(let i=0;i<questions.length;i++){
        const q=questions[i];
        await client.query(
          `INSERT INTO questions(exam_id,position,type,prompt,options,answer_key,points,explanation)
           VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
          [exam.id,i+1,q.type,q.prompt,JSON.stringify(q.options),JSON.stringify(q.answer_key),q.points,q.explanation]
        );
      }
      await client.query("COMMIT");
      return res.status(201).json({id:exam.id,slug:exam.slug,publicUrl:"/u/"+exam.slug});
    } catch(e){await client.query("ROLLBACK");throw e;} finally{client.release();}
  } catch(e){return res.status(400).json({error:e instanceof Error?e.message:"Tidak dapat menyimpan ujian."});}
}
