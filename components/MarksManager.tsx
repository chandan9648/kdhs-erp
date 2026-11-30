'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {api} from '@/lib/api';
import {downloadCsv} from '@/lib/csv';
import {Plus,Pencil,Trash2,Search,X,Download,Award} from 'lucide-react';
import {errMsg,type ListResponse,type MarksRecord,type RosterStudent} from '@/lib/types';
import {TableSkeleton} from './Loader';

/** The add/edit form (all values kept as strings while typing) */
interface MarksForm {id?: string; studentId: string; subject: string; examType: string; marks: string; totalMarks: string; examDate: string; remarks: string}

const EXAMS=['Unit Test 1','Unit Test 2','Half Yearly','Pre-Board','Annual','Class Test','Assignment'];
const pctOf=(m: unknown,t: unknown): number|null=>{const a=Number(m),b=Number(t);return b>0&&!isNaN(a)?(a/b)*100:null};
const grade=(p: number|null): string=>p===null?'—':p>=90?'A+':p>=75?'A':p>=60?'B':p>=45?'C':p>=33?'D':'F';
const gradeCls=(p: number|null): string=>p===null?'bg-slate-100 text-slate-500':p>=60?'bg-emerald-50 text-emerald-700':p>=33?'bg-amber-50 text-amber-700':'bg-rose-50 text-rose-700';

// Marks & results for admin / teacher: add, edit, delete, filter, export.
export default function MarksManager(){
  const [items,setItems]=useState<MarksRecord[]>([]),[students,setStudents]=useState<RosterStudent[]>([]),[loading,setLoading]=useState(true),[err,setErr]=useState('');
  const [q,setQ]=useState(''),[cls,setCls]=useState('all'),[subj,setSubj]=useState('all'),[exam,setExam]=useState('all');
  const [form,setForm]=useState<MarksForm|null>(null),[saving,setSaving]=useState(false),[formErr,setFormErr]=useState('');

  async function load(){
    setLoading(true);setErr('');
    try{const [m,r]=await Promise.all([api<ListResponse<MarksRecord>>('/records/marks'),api<ListResponse<RosterStudent>>('/roster')]);setItems(m.items||[]);setStudents(r.items||[])}
    catch(e){setErr(errMsg(e))}finally{setLoading(false)}
  }
  useEffect(()=>{load()},[]);
  useEffect(()=>{if(!form)return;const k=(e: KeyboardEvent)=>{if(e.key==='Escape')setForm(null)};window.addEventListener('keydown',k);return ()=>window.removeEventListener('keydown',k)},[form]);

  const classes=[...new Set(items.map(m=>m.class||'').filter(Boolean))].sort();
  const subjects=[...new Set(items.map(m=>m.subject||'').filter(Boolean))].sort();
  const exams=[...new Set(items.map(m=>m.examType||'').filter(Boolean))].sort();
  const list=items.filter(m=>(cls==='all'||m.class===cls)&&(subj==='all'||m.subject===subj)&&(exam==='all'||m.examType===exam)
    &&`${m.studentName} ${m.studentEmail} ${m.subject} ${m.examType} ${m.rollNo}`.toLowerCase().includes(q.toLowerCase()));
  const scores=list.map(m=>pctOf(m.marks,m.totalMarks)).filter((x): x is number=>x!==null);
  const avg=scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length):null;
  const pass=scores.filter(s=>s>=33).length;

  const openAdd=()=>{setFormErr('');setForm({studentId:'',subject:subj!=='all'?subj:'',examType:exam!=='all'?exam:'',marks:'',totalMarks:'100',examDate:'',remarks:''})};
  const openEdit=(m: MarksRecord)=>{setFormErr('');setForm({id:m.id,studentId:m.studentId||students.find(s=>s.email===m.studentEmail)?.id||'',subject:m.subject||'',examType:m.examType||'',marks:String(m.marks??''),totalMarks:String(m.totalMarks??''),examDate:m.examDate||'',remarks:m.remarks||''})};

  async function save(e: FormEvent){
    if(!form)return;
    e.preventDefault();setFormErr('');
    const m=Number(form.marks),t=Number(form.totalMarks);
    if(!form.studentId)return setFormErr('Please select a student');
    if(!(t>0))return setFormErr('Total marks must be greater than 0');
    if(m<0||m>t)return setFormErr(`Marks must be between 0 and ${t}`);
    setSaving(true);
    try{
      const {id,...body}=form;
      if(id)await api(`/records/marks/${id}`,{method:'PATCH',body:JSON.stringify(body)});
      else await api('/records/marks',{method:'POST',body:JSON.stringify(body)});
      setForm(null);await load();
    }catch(e){setFormErr(errMsg(e))}finally{setSaving(false)}
  }
  async function remove(m: MarksRecord){
    if(!confirm(`Delete ${m.subject} (${m.examType}) marks of ${m.studentName}?`))return;
    const prev=items;setItems(items.filter(x=>x.id!==m.id)); // instant
    try{await api(`/records/marks/${m.id}`,{method:'DELETE'})}catch(e){setItems(prev);alert(errMsg(e))}
  }
  function exportCsv(){
    downloadCsv(`marks-${new Date().toISOString().slice(0,10)}.csv`,
      ['Student','Email','Class','Roll No','Subject','Exam','Exam date','Marks','Total','Percent','Grade','Remarks','Entered by'],
      list.map(m=>{const p=pctOf(m.marks,m.totalMarks);return [m.studentName,m.studentEmail,m.class,m.rollNo,m.subject,m.examType,m.examDate,m.marks,m.totalMarks,p===null?'':Math.round(p),grade(p),m.remarks,m.teacherName||m.teacherEmail]}));
  }
  const fp=form?pctOf(form.marks,form.totalMarks):null;

  return <div className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-3">
      {[['Results shown',list.length,'text-blue-700'],['Average score',avg===null?'—':`${avg}%`,'text-violet-600'],['Pass rate (≥33%)',scores.length?`${Math.round(pass/scores.length*100)}%`:'—','text-emerald-700']].map(([l,v,c])=>
        <div key={l} className="surface p-4"><div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{l}</div><div className={`text-2xl font-extrabold mt-1 ${c}`}>{v}</div></div>)}
    </div>

    <div className="surface overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[180px]"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/><input className="field !pl-10" placeholder="Search student, subject…" value={q} onChange={e=>setQ(e.target.value)}/></div>
        <select className="field !w-auto" value={cls} onChange={e=>setCls(e.target.value)}><option value="all">All classes</option>{classes.map(c=><option key={c} value={c}>Class {c}</option>)}</select>
        <select className="field !w-auto" value={subj} onChange={e=>setSubj(e.target.value)}><option value="all">All subjects</option>{subjects.map(c=><option key={c}>{c}</option>)}</select>
        <select className="field !w-auto" value={exam} onChange={e=>setExam(e.target.value)}><option value="all">All exams</option>{exams.map(c=><option key={c}>{c}</option>)}</select>
        <button onClick={exportCsv} disabled={!list.length} className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Download size={16}/>CSV</button>
        <button onClick={openAdd} className="btn flex items-center gap-1.5"><Plus size={17}/>Add marks</button>
      </div>
      {loading?<TableSkeleton cols={7} label="Loading results…"/>
      :err?<div className="p-12 text-center"><div className="font-semibold text-rose-600">Could not load results</div><p className="text-sm text-slate-500 mt-1">{err}</p><button className="btn mt-4" onClick={load}>Try again</button></div>
      :!list.length?<div className="p-12 text-center"><Award size={32} className="mx-auto text-slate-300"/><div className="font-semibold text-slate-700 mt-2">{items.length?'No results match the filters':'No results yet'}</div><p className="text-sm text-slate-500 mt-1">Use “Add marks” to enter exam results.</p></div>
      :<div className="overflow-x-auto"><table className="w-full text-sm text-left">
        <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider"><tr>{['Student','Class','Subject','Exam','Marks','%','Grade',''].map((h,i)=><th key={i} className="px-5 py-3 font-semibold">{h}</th>)}</tr></thead>
        <tbody>{list.map(m=>{const p=pctOf(m.marks,m.totalMarks);return <tr key={m.id} className="border-t border-slate-100 hover:bg-slate-50/60">
          <td className="px-5 py-3"><div className="font-semibold text-slate-900">{m.studentName||m.studentEmail}</div><div className="text-xs text-slate-500">{m.rollNo?`Roll ${m.rollNo} · `:''}{m.studentEmail}</div></td>
          <td className="px-5 py-3 text-slate-600">{m.class||'—'}</td>
          <td className="px-5 py-3 font-medium text-slate-800">{m.subject||'—'}</td>
          <td className="px-5 py-3 text-slate-600">{m.examType||'—'}{m.examDate&&<div className="text-xs text-slate-400">{m.examDate}</div>}</td>
          <td className="px-5 py-3 text-slate-800">{m.marks}{m.totalMarks?` / ${m.totalMarks}`:''}</td>
          <td className="px-5 py-3 text-slate-600">{p===null?'—':`${Math.round(p)}%`}</td>
          <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-bold ${gradeCls(p)}`}>{grade(p)}</span></td>
          <td className="px-5 py-3"><div className="flex gap-1">
            <button title="Edit" onClick={()=>openEdit(m)} className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"><Pencil size={16}/></button>
            <button title="Delete" onClick={()=>remove(m)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><Trash2 size={16}/></button>
          </div></td>
        </tr>})}</tbody>
      </table></div>}
    </div>

    {form&&<div className="fixed inset-0 z-40 bg-slate-900/50 grid place-items-center p-4" onClick={()=>setForm(null)}>
      <form onSubmit={save} onClick={e=>e.stopPropagation()} className="surface w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-auto">
        <div className="flex justify-between items-center"><h2 className="font-bold text-xl">{form.id?'Edit marks':'Add marks'}</h2><button type="button" onClick={()=>setForm(null)}><X/></button></div>
        {formErr&&<div className="text-sm text-rose-600 bg-rose-50 rounded-lg p-3">{formErr}</div>}
        <label className="block text-sm font-medium">Student
          <select className="field mt-1" required value={form.studentId} onChange={e=>setForm({...form,studentId:e.target.value})}>
            <option value="" disabled>{students.length?'Select student…':'No students found'}</option>
            {[...students].sort((a,b)=>String(a.class).localeCompare(String(b.class))||String(a.name).localeCompare(String(b.name))).map(s=><option key={s.id} value={s.id}>{s.name||s.email}{s.class?` — Class ${s.class}`:''}{s.rollNo?` (Roll ${s.rollNo})`:''}</option>)}
          </select></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-medium">Subject<input className="field mt-1" required list="subjects-list" value={form.subject} onChange={e=>setForm({...form,subject:e.target.value})} placeholder="e.g. Maths"/></label>
          <label className="block text-sm font-medium">Exam<input className="field mt-1" required list="exams-list" value={form.examType} onChange={e=>setForm({...form,examType:e.target.value})} placeholder="e.g. Half Yearly"/></label>
        </div>
        <datalist id="subjects-list">{[...new Set([...subjects,'English','Hindi','Maths','Science','Social Science','Computer'])].map(s=><option key={s} value={s}/>)}</datalist>
        <datalist id="exams-list">{[...new Set([...exams,...EXAMS])].map(s=><option key={s} value={s}/>)}</datalist>
        <div className="grid grid-cols-3 gap-3">
          <label className="block text-sm font-medium">Marks<input className="field mt-1" required type="number" min="0" step="0.5" max={form.totalMarks||undefined} value={form.marks} onChange={e=>setForm({...form,marks:e.target.value})}/></label>
          <label className="block text-sm font-medium">Out of<input className="field mt-1" required type="number" min="1" step="0.5" value={form.totalMarks} onChange={e=>setForm({...form,totalMarks:e.target.value})}/></label>
          <div className="text-sm font-medium">Grade<div className={`mt-1 h-[46px] rounded-[10px] grid place-items-center font-bold ${gradeCls(fp)}`}>{fp===null?'—':`${grade(fp)} · ${Math.round(fp)}%`}</div></div>
        </div>
        <label className="block text-sm font-medium">Exam date <span className="text-slate-400 font-normal">(optional)</span><input className="field mt-1" type="date" value={form.examDate} onChange={e=>setForm({...form,examDate:e.target.value})}/></label>
        <label className="block text-sm font-medium">Remarks <span className="text-slate-400 font-normal">(optional)</span><input className="field mt-1" value={form.remarks} onChange={e=>setForm({...form,remarks:e.target.value})} placeholder="e.g. Good improvement"/></label>
        <button className="btn w-full" disabled={saving}>{saving?'Saving…':form.id?'Save changes':'Save marks'}</button>
      </form>
    </div>}
  </div>;
}
