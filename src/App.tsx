import { useEffect, useMemo, useRef, useState } from "react";
import type { Branding, Exam, Question, QuestionType } from "./types";
import PublicExam from "./PublicExam";

const BRAND_KEY = "otp_branding_v1";
const EXAM_KEY = "otp_exams_v1";
const SUBMISSION_KEY = "otp_submissions_v1";
type Submission = { id: string; examId: string; student: string; answers: Record<string, string | string[]>; score: number; submittedAt: string };
const defaultBrand: Branding = { schoolName: "Nama Sekolah Anda", appName: "Online Test Pro", logo: "", accent: "#2457a6" };
const sample: Exam[] = [{
  id: "demo-leadership", title: "Ujian Kepemimpinan", description: "Contoh ujian untuk demonstrasi sistem.", duration: 30,
  published: true, createdAt: new Date().toISOString(), attempts: 12,
  questions: [
    { id: "q1", type: "multiple_choice", text: "Apa inti kepemimpinan yang melayani?", options: ["Mencari kekuasaan", "Mengutamakan kebutuhan orang yang dipimpin", "Menghindari tanggung jawab", "Mengendalikan semua keputusan"], answer: "Mengutamakan kebutuhan orang yang dipimpin", points: 10, explanation: "Kepemimpinan yang melayani berfokus pada pertumbuhan dan kebutuhan orang lain." },
    { id: "q2", type: "true_false", text: "Integritas berarti keselarasan antara perkataan dan tindakan.", options: ["Benar", "Salah"], answer: "Benar", points: 10 }
  ]
}];
const uid = () => Math.random().toString(36).slice(2, 10);
const read = <T,>(key: string, fallback: T): T => { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) as T : fallback; } catch { return fallback; } };

function AdminApp() {
  const [brand, setBrand] = useState<Branding>(() => read(BRAND_KEY, defaultBrand));
  const [exams, setExams] = useState<Exam[]>(() => read(EXAM_KEY, sample));
  const [submissions, setSubmissions] = useState<Submission[]>(() => read(SUBMISSION_KEY, []));
  const [page, setPage] = useState<"dashboard" | "exams" | "branding" | "results" | "settings" | "take">("dashboard");
  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [editing, setEditing] = useState<Exam | null>(null);
  const [notice, setNotice] = useState("");
  const [authUser,setAuthUser] = useState<{id:string;email:string;name:string;schoolId:string;role:string}|null>(null);
  const [authReady,setAuthReady] = useState(false);
  const [remoteLoaded,setRemoteLoaded] = useState(false);
  const logoInput = useRef<HTMLInputElement>(null);

  useEffect(() => { localStorage.setItem(BRAND_KEY, JSON.stringify(brand)); document.title = brand.appName; }, [brand]);
  useEffect(() => { localStorage.setItem(EXAM_KEY, JSON.stringify(exams)); }, [exams]);
  useEffect(() => { localStorage.setItem(SUBMISSION_KEY, JSON.stringify(submissions)); }, [submissions]);
  useEffect(() => {
    if(!authUser||!remoteLoaded)return;
    const timer=window.setTimeout(()=>{fetch("/api/school",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(brand)}).then(r=>{if(!r.ok)setNotice("Gagal menyimpan identitas sekolah ke database.");}).catch(()=>setNotice("Koneksi database terputus."));},700);
    return ()=>window.clearTimeout(timer);
  },[brand,authUser,remoteLoaded]);

  useEffect(() => {
    let live=true;
    fetch("/api/auth/me").then(async r=>{if(!r.ok)throw new Error("signed out");return r.json();}).then(async d=>{
      if(!live)return;setAuthUser(d.user);
      const [examResponse,schoolResponse,resultResponse]=await Promise.all([fetch("/api/exams"),fetch("/api/school"),fetch("/api/results")]);
      if(!examResponse.ok||!schoolResponse.ok||!resultResponse.ok)throw new Error("remote load failed");
      const ed=await examResponse.json(),sd=await schoolResponse.json(),rd=await resultResponse.json();
      if(!live)return;
      setExams((ed.exams||[]).map((e:any)=>({...e,createdAt:e.createdAt||new Date().toISOString(),attempts:Number(e.attempts||0)})));
      setSubmissions((rd.results||[]).map((r:any)=>({...r,answers:{}})));
      const school=sd.school;
      if(school)setBrand({schoolName:school.schoolName,appName:school.appName,logo:school.logo||"",accent:school.accent||"#2457a6"});
      setRemoteLoaded(true);
    }).catch(()=>{if(live){setAuthUser(null);setRemoteLoaded(false);}}).finally(()=>{if(live)setAuthReady(true);});
    return ()=>{live=false;};
  },[]);

  const totalQuestions = useMemo(() => exams.reduce((n, e) => n + e.questions.length, 0), [exams]);
  const saveExam = async (exam: Exam) => {
    const exists=exams.some(e=>e.id===exam.id);
    const payload={title:exam.title,description:exam.description,duration:exam.duration,published:exam.published,questions:exam.questions};
    const response=await fetch(exists?"/api/exams/"+exam.id:"/api/exams",{method:exists?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const data=await response.json();
    if(!response.ok){setNotice(data.error||"Gagal menyimpan ujian.");return;}
    const list=await fetch("/api/exams").then(r=>r.json());
    setExams((list.exams||[]).map((e:any)=>({...e,attempts:Number(e.attempts||0)})));
    setEditing(null);setNotice("Ujian tersimpan pada database sekolah.");
  };
  const togglePublished=async(exam:Exam)=>{
    const response=await fetch("/api/exams/"+exam.id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({published:!exam.published})});
    if(!response.ok){setNotice("Gagal memperbarui status publikasi.");return;}
    const list=await fetch("/api/exams").then(r=>r.json());setExams((list.exams||[]).map((e:any)=>({...e,attempts:Number(e.attempts||0)})));
  };
  const deleteRemoteExam=async(exam:Exam)=>{
    if(!confirm("Hapus ujian ini beserta hasil peserta?"))return;
    const response=await fetch("/api/exams/"+exam.id,{method:"DELETE"});
    if(response.ok)setExams(old=>old.filter(e=>e.id!==exam.id));else setNotice("Gagal menghapus ujian.");
  };
  const logout=async()=>{await fetch("/api/auth/logout",{method:"POST"});setAuthUser(null);setRemoteLoaded(false);};

  const newExam = () => setEditing({ id: uid(), title: "Ujian Baru", description: "", duration: 60, published: false, createdAt: new Date().toISOString(), attempts: 0, questions: [] });
  const updateBrand = (patch: Partial<Branding>) => setBrand(old => ({ ...old, ...patch }));
  const uploadLogo = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setNotice("File harus berupa gambar."); return; }
    if (file.size > 2 * 1024 * 1024) { setNotice("Ukuran logo maksimal 2 MB."); return; }
    const reader = new FileReader(); reader.onload = () => updateBrand({ logo: String(reader.result) }); reader.readAsDataURL(file);
  };
  const startStudentView = (exam: Exam) => { if(exam.slug&&exam.published){window.open("/u/"+exam.slug,"_blank","noopener,noreferrer");return;} setActiveExam(exam); setPage("take"); };

  if(!authReady)return <div className="auth-screen">Memeriksa sesi administrator...</div>;
  if(!authUser)return <div className="auth-screen"><section className="auth-card"><div className="auth-mark">OT</div><span className="eyebrow">ONLINE TEST PRO</span><h1>Masuk ke workspace sekolah</h1><p>Gunakan akun Google yang telah didaftarkan sebagai administrator aplikasi.</p><button className="primary" onClick={()=>window.location.href="/api/auth/google"}>Lanjutkan dengan Google</button><small>Administrator perlu memasukkan email ke ALLOWED_ADMIN_EMAILS pada konfigurasi server.</small>{new URLSearchParams(window.location.search).get("error")&&<p className="auth-error">{new URLSearchParams(window.location.search).get("error")}</p>}</section></div>;
  if(!remoteLoaded)return <div className="auth-screen">Menghubungkan database sekolah...</div>;
  return <div className="app" style={{ "--accent": brand.accent } as React.CSSProperties}>
    <aside className="sidebar">
      <div className="identity">
        {brand.logo ? <img className="school-logo" src={brand.logo} alt="Logo sekolah" /> : <div className="logo-placeholder">OT</div>}
        <div><strong>{brand.appName}</strong><small>{brand.schoolName}</small></div>
      </div>
      <div className="nav-label">MENU UTAMA</div>
      <button className={page === "dashboard" ? "nav active" : "nav"} onClick={() => { setPage("dashboard"); setEditing(null); setActiveExam(null); }}>▦ <span>Dashboard</span></button>
      <button className={page === "exams" ? "nav active" : "nav"} onClick={() => { setPage("exams"); setEditing(null); }}>▤ <span>Manajemen Ujian</span></button>
      <button className={page === "results" ? "nav active" : "nav"} onClick={() => { setPage("results"); setActiveExam(null); }}>▥ <span>Hasil & Analitik</span></button>
      <div className="nav-label">KUSTOMISASI</div>
      <button className={page === "branding" ? "nav active" : "nav"} onClick={() => setPage("branding")}>✧ <span>Identitas Sekolah</span></button>
      <button className={page === "settings" ? "nav active" : "nav"} onClick={() => setPage("settings")}>⚙ <span>Pengaturan</span></button>
      <div className="sidebar-bottom"><span className="pro-pill">PRO EDITION</span><small>Self-hosted edition</small><small>Build 1.0.0</small></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><span className="breadcrumb">Online Test / </span><strong>{pageTitle(page, editing)}</strong></div><div className="top-actions"><span className="status-dot"/> {authUser.name||authUser.email} <button className="small-button" onClick={logout}>Keluar</button><div className="avatar">A</div></div></header>
      <div className="content">
        {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice("")}>×</button></div>}
        {editing ? <ExamEditor exam={editing} onSave={saveExam} onCancel={() => setEditing(null)} /> :
        page === "branding" ? <section className="panel narrow"><div className="panel-head"><div><h2>Identitas Sekolah</h2><p>Atur nama aplikasi dan identitas visual sekolah.</p></div><span className="pro-pill">PRO</span></div>
          <label>Nama sekolah<input value={brand.schoolName} onChange={e => updateBrand({ schoolName: e.target.value })} placeholder="Contoh: SMA Nusantara" /></label>
          <label>Nama aplikasi<input value={brand.appName} onChange={e => updateBrand({ appName: e.target.value })} /></label>
          <label>Warna utama<div className="color-row"><input type="color" value={brand.accent} onChange={e => updateBrand({ accent: e.target.value })}/><code>{brand.accent}</code></div></label>
          <label>Logo sekolah</label><div className="logo-upload">{brand.logo ? <img src={brand.logo} alt="Logo saat ini"/> : <div className="logo-placeholder large">LOGO</div>}<div><button className="secondary" onClick={() => logoInput.current?.click()}>Pilih gambar</button><button className="text-button" onClick={() => updateBrand({ logo: "" })}>Hapus logo</button><small>PNG, JPG, SVG. Maksimal 2 MB.</small></div></div>
          <input ref={logoInput} hidden type="file" accept="image/*" onChange={e => uploadLogo(e.target.files?.[0])}/>
          <p className="hint">Perubahan tersimpan ke database sekolah dan akan tampil pada sesi administrator berikutnya.</p>
        </section> :
        page === "exams" ? <><div className="page-heading"><div><h1>Manajemen Ujian</h1><p>Buat, edit, dan publikasikan ujian sekolah.</p></div><button className="primary" onClick={newExam}>＋ Buat Ujian</button></div><ExamTable exams={exams} onEdit={setEditing} onPreview={startStudentView} onToggle={togglePublished} onDelete={deleteRemoteExam}/></> :
        page === "take" && activeExam ? <TakeExam exam={activeExam} onCancel={() => { setActiveExam(null); setPage("exams"); }} onSubmit={() => { setNotice("Pratinjau lokal selesai. Gunakan tautan publik untuk mengumpulkan jawaban peserta ke database."); setActiveExam(null); setPage("exams"); }} /> :
        page === "results" ? <section className="panel"><div className="panel-head"><div><h2>Hasil & Analitik</h2><p>Rekap hasil ujian dari database sekolah.</p></div></div>{submissions.length ? <div className="table-wrap"><table><thead><tr><th>Nama peserta</th><th>Ujian</th><th>Nilai</th><th>Waktu pengumpulan</th></tr></thead><tbody>{submissions.map(s=><tr key={s.id}><td><strong>{s.student}</strong></td><td>{exams.find(e=>e.id===s.examId)?.title || "Ujian dihapus"}</td><td><strong>{(s as any).status==="expired"?"Waktu habis":s.score===null?"Menunggu penilaian":s.score+"%"}</strong></td><td>{new Date(s.submittedAt).toLocaleString("id-ID")}</td></tr>)}</tbody></table></div> : <div className="empty-state"><div className="empty-icon">▥</div><h3>Belum ada hasil ujian</h3><p>Hasil dari tautan ujian publik akan muncul di sini setelah peserta mengirim jawaban.</p></div>}</section> :
        page === "settings" ? <section className="panel narrow"><h2>Pengaturan Sistem</h2><p>Versi mandiri Online Test Pro.</p><div className="setting-row"><div><strong>Status lisensi</strong><small>Fitur Pro tersedia pada edisi self-hosted ini.</small></div><span className="pro-pill">AKTIF</span></div><div className="setting-row"><div><strong>Penyimpanan</strong><small>Database PostgreSQL sekolah aktif pada server.</small></div><span className="soft-pill">POSTGRESQL</span></div><div className="setting-row"><div><strong>Integrasi eksternal</strong><small>Login Google dan database menggunakan konfigurasi deployment.</small></div><span className="soft-pill">CONNECTED</span></div></section> :
        <><div className="welcome"><div><span className="eyebrow">SCHOOL EXAMINATION PLATFORM</span><h1>Selamat datang di {brand.appName}</h1><p>Kelola ujian, pantau hasil, dan sesuaikan identitas sekolah dari satu dashboard.</p></div><div className="welcome-mark">{brand.logo ? <img src={brand.logo} alt=""/> : "✦"}</div></div>
          <div className="stats"><Stat label="Total Ujian" value={exams.length} icon="▤"/><Stat label="Total Soal" value={totalQuestions} icon="☷"/><Stat label="Ujian Dipublikasikan" value={exams.filter(e => e.published).length} icon="↗"/><Stat label="Total Percobaan" value={exams.reduce((n,e) => n + e.attempts, 0)} icon="♧"/></div>
          <div className="section-title"><div><h2>Ujian Terbaru</h2><p>Daftar ujian yang dikelola sekolah.</p></div><button className="text-button" onClick={() => setPage("exams")}>Lihat semua →</button></div>
          <ExamTable exams={exams.slice(0,4)} onEdit={setEditing} onPreview={startStudentView} onToggle={togglePublished} onDelete={deleteRemoteExam}/>
          <div className="tip"><strong>✦ Kelola identitas sekolah</strong><span>Tambahkan logo dan nama sekolah agar tampil pada dashboard ujian.</span><button onClick={() => setPage("branding")}>Atur sekarang →</button></div>
        </>}
      </div>
    </main>
  </div>;
}
function pageTitle(page: string, editing: Exam | null) { return editing ? "Editor Ujian" : ({dashboard:"Dashboard",exams:"Manajemen Ujian",branding:"Identitas Sekolah",results:"Hasil & Analitik",settings:"Pengaturan",take:"Mode Peserta"} as Record<string,string>)[page] || "Dashboard"; }
function Stat({label,value,icon}:{label:string;value:number;icon:string}) { return <div className="stat-card"><span className="stat-icon">{icon}</span><div><small>{label}</small><strong>{value}</strong></div></div>; }
function ExamTable({exams,onEdit,onPreview,onToggle,onDelete}:{exams:Exam[];onEdit:(e:Exam)=>void;onPreview:(e:Exam)=>void;onToggle:(e:Exam)=>void;onDelete:(e:Exam)=>void}) {
  if (!exams.length) return <div className="panel empty-state"><h3>Belum ada ujian</h3><p>Buat ujian pertama untuk memulai.</p></div>;
  return <div className="panel table-wrap"><table><thead><tr><th>Nama Ujian</th><th>Jumlah Soal</th><th>Durasi</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{exams.map(e=><tr key={e.id}><td><strong>{e.title}</strong><small>{e.description || "Tanpa deskripsi"}</small></td><td>{e.questions.length} soal</td><td>{e.duration} menit</td><td><span className={e.published?"published":"draft"}>{e.published?"Dipublikasikan":"Draft"}</span></td><td><div className="actions"><button className="small-button" onClick={()=>onEdit(e)}>Edit</button><button className="small-button" onClick={()=>onPreview(e)}>Preview</button>{e.slug&&<button className="small-button" onClick={()=>window.open("/u/"+e.slug,"_blank","noopener,noreferrer")}>Link Publik</button>}<button className="small-button" onClick={()=>onToggle(e)}>{e.published?"Nonaktifkan":"Publikasikan"}</button><button className="small-button" onClick={()=>onDelete(e)}>Hapus</button></div></td></tr>)}</tbody></table></div>;
}
function ExamEditor({exam,onSave,onCancel}:{exam:Exam;onSave:(e:Exam)=>void;onCancel:()=>void}) {
  const [draft,setDraft] = useState<Exam>(exam);
  const patch = (p:Partial<Exam>) => setDraft(d=>({...d,...p}));
  const addQuestion = () => patch({questions:[...draft.questions,{id:uid(),type:"multiple_choice",text:"Pertanyaan baru",options:["Pilihan A","Pilihan B","Pilihan C","Pilihan D"],answer:"Pilihan A",points:10}]});
  const updateQuestion = (id:string,p:Partial<Question>) => patch({questions:draft.questions.map(q=>q.id===id?{...q,...p}:q)});
  return <section className="panel editor"><div className="panel-head"><div><h2>{exam.title}</h2><p>Atur detail ujian dan susun pertanyaan.</p></div><button className="secondary" onClick={onCancel}>Tutup</button></div>
    <div className="form-grid"><label>Nama ujian<input value={draft.title} onChange={e=>patch({title:e.target.value})}/></label><label>Durasi (menit)<input type="number" min="1" value={draft.duration} onChange={e=>patch({duration:Number(e.target.value)})}/></label></div>
    <label>Deskripsi<textarea value={draft.description} onChange={e=>patch({description:e.target.value})}/></label>
    <div className="section-title"><div><h3>Daftar Pertanyaan ({draft.questions.length})</h3><p>Gunakan format pertanyaan yang sesuai.</p></div><button className="secondary" onClick={addQuestion}>＋ Tambah Soal</button></div>
    {draft.questions.map((q,i)=><div className="question-card" key={q.id}><div className="question-top"><strong>Soal {i+1}</strong><button className="text-button danger" onClick={()=>patch({questions:draft.questions.filter(x=>x.id!==q.id)})}>Hapus</button></div>
      <label>Pertanyaan<textarea value={q.text} onChange={e=>updateQuestion(q.id,{text:e.target.value})}/></label>
      <div className="form-grid"><label>Tipe soal<select value={q.type} onChange={e=>updateQuestion(q.id,{type:e.target.value as QuestionType, options:e.target.value==="true_false"?["Benar","Salah"]:q.options})}><option value="multiple_choice">Pilihan ganda</option><option value="multiple_select">Pilihan ganda kompleks</option><option value="true_false">Benar / Salah</option><option value="short_answer">Jawaban singkat</option><option value="numeric">Numerik</option><option value="essay">Uraian</option><option value="fill_blank">Isian rumpang</option><option value="matching">Menjodohkan</option><option value="ordering">Mengurutkan</option></select></label><label>Bobot nilai<input type="number" min="1" max="100" value={q.points} onChange={e=>updateQuestion(q.id,{points:Number(e.target.value)})}/></label></div>
      {(q.type==="multiple_choice"||q.type==="multiple_select"||q.type==="true_false")&&<><label>Pilihan jawaban (satu per baris)<textarea value={q.options.join("\n")} onChange={e=>updateQuestion(q.id,{options:e.target.value.split("\n"),answer:q.type==="multiple_select"?[]:""})}/></label><label>Kunci jawaban<input value={Array.isArray(q.answer)?q.answer.join(", "):q.answer} onChange={e=>updateQuestion(q.id,{answer:q.type==="multiple_select"?e.target.value.split(",").map(x=>x.trim()):e.target.value})}/></label></>}
      {(q.type==="short_answer"||q.type==="numeric"||q.type==="fill_blank"||q.type==="matching"||q.type==="ordering")&&<label>Kunci jawaban<input value={String(q.answer)} onChange={e=>updateQuestion(q.id,{answer:e.target.value})}/></label>}
      <label>Pembahasan (opsional)<textarea value={q.explanation||""} onChange={e=>updateQuestion(q.id,{explanation:e.target.value})}/></label>
    </div>)}
    <div className="editor-footer"><button className="secondary" onClick={onCancel}>Batal</button><button className="primary" onClick={()=>onSave(draft)}>Simpan Ujian</button></div>
  </section>;
}
function TakeExam({ exam, onCancel, onSubmit }: { exam: Exam; onCancel: () => void; onSubmit: (s: Submission) => void }) {
  const [student, setStudent] = useState("");
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const setAnswer = (id: string, value: string | string[]) => setAnswers(old => ({ ...old, [id]: value }));
  const score = () => {
    const objective = exam.questions.filter(q => q.type !== "essay");
    const max = objective.reduce((n, q) => n + q.points, 0);
    const earned = objective.reduce((n, q) => {
      const given = answers[q.id];
      const expected = q.answer;
      const correct = Array.isArray(expected)
        ? Array.isArray(given) && expected.length === given.length && expected.every(v => given.includes(v))
        : String(given ?? "").trim().toLowerCase() === String(expected ?? "").trim().toLowerCase();
      return n + (correct ? q.points : 0);
    }, 0);
    return max ? Math.round(earned / max * 100) : 0;
  };
  const submit = () => {
    if (!student.trim()) { alert("Masukkan nama peserta terlebih dahulu."); return; }
    if (!confirm("Kirim jawaban ujian sekarang?")) return;
    onSubmit({ id: uid(), examId: exam.id, student: student.trim(), answers, score: score(), submittedAt: new Date().toISOString() });
  };
  return <section className="panel editor">
    <div className="panel-head"><div><span className="eyebrow">MODE PESERTA</span><h2>{exam.title}</h2><p>{exam.duration} menit · {exam.questions.length} soal</p></div><button className="secondary" onClick={onCancel}>Keluar</button></div>
    <label>Nama lengkap peserta<input value={student} onChange={e => setStudent(e.target.value)} placeholder="Masukkan nama peserta" /></label>
    {exam.questions.map((q, i) => <div className="question-card" key={q.id}>
      <div className="question-top"><strong>Soal {i + 1}</strong><span className="soft-pill">{q.points} poin</span></div>
      <p>{q.text}</p>
      {(q.type === "multiple_choice" || q.type === "multiple_select" || q.type === "true_false") && q.options.map(option => <label className="student-option" key={option}>
        <input type={q.type === "multiple_select" ? "checkbox" : "radio"} name={q.id}
          checked={q.type === "multiple_select" ? Array.isArray(answers[q.id]) && (answers[q.id] as string[]).includes(option) : answers[q.id] === option}
          onChange={e => {
            if (q.type === "multiple_select") {
              const previous = Array.isArray(answers[q.id]) ? answers[q.id] as string[] : [];
              setAnswer(q.id, e.target.checked ? [...previous, option] : previous.filter(x => x !== option));
            } else setAnswer(q.id, option);
          }} />{option}
      </label>)}
      {(q.type === "short_answer" || q.type === "numeric" || q.type === "fill_blank") && <input value={String(answers[q.id] ?? "")} onChange={e => setAnswer(q.id, e.target.value)} placeholder="Tulis jawaban" />}
      {(q.type === "essay" || q.type === "matching" || q.type === "ordering") && <textarea value={String(answers[q.id] ?? "")} onChange={e => setAnswer(q.id, e.target.value)} placeholder="Tulis jawaban uraian" />}
    </div>)}
    <div className="editor-footer"><button className="secondary" onClick={onCancel}>Batal</button><button className="primary" onClick={submit}>Kirim Jawaban</button></div>
    <p className="hint">Nilai otomatis hanya menghitung soal objektif dan jawaban singkat/numerik. Soal uraian perlu diperiksa guru. Ini mode demo lokal, bukan ujian aman berbasis server.</p>
  </section>;
}

export default function App(){
 const path=window.location.pathname;
 if(path.startsWith("/u/"))return <PublicExam slug={decodeURIComponent(path.slice(3).split("/")[0])}/>;
 return <AdminApp/>;
}
