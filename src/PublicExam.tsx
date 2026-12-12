import { useEffect,useState } from "react";
import "./public-exam.css";
type PublicQuestion={id:string;type:string;text:string;options:string[];points:number};
type PublicExamData={id:string;title:string;description:string;slug:string;duration:number;schoolName:string;appName:string;logo?:string;questions:PublicQuestion[]};
export default function PublicExam({slug}:{slug:string}){
 const [exam,setExam]=useState<PublicExamData|null>(null),[name,setName]=useState(""),[attempt,setAttempt]=useState(""),[deadline,setDeadline]=useState(0),[remaining,setRemaining]=useState(0),[answers,setAnswers]=useState<Record<string,string|string[]>>({}),[error,setError]=useState(""),[done,setDone]=useState("");
 useEffect(()=>{fetch("/api/public/exams/"+encodeURIComponent(slug)).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"Ujian tidak ditemukan");setExam(d.exam);}).catch(e=>setError(e.message));},[slug]);
 useEffect(()=>{if(!deadline)return;const tick=()=>setRemaining(Math.max(0,Math.ceil((deadline-Date.now())/1000)));tick();const timer=window.setInterval(tick,1000);return()=>window.clearInterval(timer);},[deadline]);
 const start=async()=>{setError("");const r=await fetch("/api/public/exams/"+encodeURIComponent(slug)+"/start",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({studentName:name})});const d=await r.json();if(!r.ok){setError(d.error||"Tidak dapat memulai ujian");return;}setAttempt(d.attemptId);setExam(old=>old?{...old,questions:d.questions}:old);setDeadline(new Date(d.deadlineAt).getTime());};
 const submit=async()=>{const r=await fetch("/api/public/attempts/"+encodeURIComponent(attempt)+"/submit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({answers})});const d=await r.json();if(!r.ok){setError(d.error||"Pengumpulan gagal");return;}setDone(d.message+(d.score===null?"":" Nilai: "+d.score+"%"));setAttempt("");};
 useEffect(()=>{if(attempt&&deadline>0&&remaining===0&&Date.now()>=deadline)void submit();},[attempt,remaining,deadline]);
 const clock=String(Math.floor(remaining/3600)).padStart(2,"0")+":"+String(Math.floor((remaining%3600)/60)).padStart(2,"0")+":"+String(remaining%60).padStart(2,"0");
 if(error&&!exam)return <main className="public-shell"><section className="public-card"><h1>Ujian tidak tersedia</h1><p>{error}</p></section></main>;
 if(!exam)return <main className="public-shell"><section className="public-card">Memuat informasi ujian...</section></main>;
 return <main className="public-shell"><section className="public-card">
  <header className="public-brand">{exam.logo&&<img src={exam.logo} alt="Logo sekolah"/>}<div><b>{exam.schoolName}</b><small>{exam.appName}</small></div>{attempt&&<strong className="public-clock">{clock}</strong>}</header>
  {done?<div className="public-done"><h1>Terima kasih</h1><p>{done}</p></div>:!attempt?<><span className="public-kicker">UJIAN ONLINE</span><h1>{exam.title}</h1><p>{exam.description}</p><div className="public-meta"><span>{exam.questions.length} soal</span><span>{exam.duration} menit</span></div><label>Nama lengkap peserta<input value={name} onChange={e=>setName(e.target.value)} placeholder="Nama sesuai daftar peserta"/></label><button className="public-primary" disabled={!name.trim()} onClick={start}>Mulai ujian</button></>:<>
   <span className="public-kicker">PENGERJAAN UJIAN</span><h1>{exam.title}</h1><p>Pastikan jawaban sudah benar sebelum dikirim. Waktu dihitung oleh server.</p>
   {exam.questions.map((q,i)=><article className="public-question" key={q.id}><b>Soal {i+1} <small>{q.points} poin</small></b><p>{q.text}</p>{["multiple_choice","true_false","multiple_select"].includes(q.type)?q.options.map(o=><label className="public-option" key={o}><input type={q.type==="multiple_select"?"checkbox":"radio"} name={q.id} checked={q.type==="multiple_select"?Array.isArray(answers[q.id])&&(answers[q.id] as string[]).includes(o):answers[q.id]===o} onChange={e=>{if(q.type==="multiple_select"){const prev=Array.isArray(answers[q.id])?answers[q.id] as string[]:[];setAnswers(a=>({...a,[q.id]:e.target.checked?[...prev,o]:prev.filter(v=>v!==o)}));}else setAnswers(a=>({...a,[q.id]:o}));}}/>{o}</label>):<textarea value={String(answers[q.id]||"")} onChange={e=>setAnswers(a=>({...a,[q.id]:e.target.value}))} placeholder="Tulis jawaban"/>}</article>)}
   <button className="public-primary" onClick={submit}>Kirim jawaban</button>
  </>}
  {error&&<p className="public-error">{error}</p>}
 </section></main>;
}
