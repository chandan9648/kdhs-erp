'use client';
import {useEffect,useMemo,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {useAuth} from './AuthProvider';
import Guard from './Guard';
import AdminDashboard from './AdminDashboard';
import {ThemeToggle} from './Theme';
import ProfileModal from './ProfileModal';
import MarksManager from './MarksManager';
import {api} from '@/lib/api';
import {downloadCsv} from '@/lib/csv';
import {isGmail,isPhone10,normEmail,validatePerson,EMAIL_MSG,PHONE_MSG} from '@/lib/validate';
import {AreaChart,Area,XAxis,YAxis,CartesianGrid,Tooltip,ResponsiveContainer} from 'recharts';
import {LayoutDashboard,Users,GraduationCap,BookOpen,ClipboardCheck,ChartNoAxesCombined,LogOut,Plus,RefreshCw,Trash2,Search,Menu,X,ChevronRight,UserCheck,UserX,Activity,Award,CalendarDays,School,UsersRound,Pencil,ArrowLeft,Eye,Download,type LucideIcon} from 'lucide-react';
import {errMsg,type AttendanceRecord,type AttendanceStatus,type ChildProfile,type DashboardStats,type ListResponse,type MarksRecord,type Person,type Role,type RosterStudent} from '@/lib/types';
import {TableSkeleton,CardsSkeleton,PulseValue} from './Loader';

/** A row of the generic records table (people, attendance or marks) */
type Row = Person & Partial<Omit<AttendanceRecord,'id'>> & Partial<Omit<MarksRecord,'id'|'marks'|'totalMarks'>> & {marks?: number|string; totalMarks?: number|string};
/** Add/edit form values (all strings while typing; _relOther='1' when relation is "Others") */
type FormState = Record<string, string|undefined>;
type Tab = 'overview'|'students'|'teachers'|'parents'|'attendance'|'marks';
type Menu = [Tab, string, LucideIcon];

const roleMeta: Record<Role,{title: string}>={admin:{title:'Administrator'},teacher:{title:'Teacher'},student:{title:'Student'},parent:{title:'Parent'}};
const PEOPLE: string[]=['students','teachers','parents'];
const PHONE_REQ=['teachers','parents']; // phone is optional for students

// Icon tile colour sets, matching the soft pastel cards in the reference design
const tone: Record<string,string>={
  blue:'bg-blue-50 text-blue-600',
  green:'bg-emerald-50 text-emerald-600',
  sky:'bg-sky-50 text-sky-600',
  rose:'bg-rose-50 text-rose-500',
  amber:'bg-amber-50 text-amber-500',
  violet:'bg-violet-50 text-violet-600',
};

const today=(): string=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const isPresent=(s?: string): boolean=>String(s||'').toLowerCase().startsWith('p');
const isAbsent=(s?: string): boolean=>String(s||'').toLowerCase().startsWith('a');
const pct=(m: unknown,t: unknown): number|null=>{const a=Number(m),b=Number(t);return b>0&&!isNaN(a)?(a/b)*100:null};

function StatCard({icon:Icon,color,label,value,sub,onClick}: {icon: LucideIcon; color: string; label: string; value: ReactNode; sub: string; onClick: () => void}){
  return <button onClick={onClick} className="surface p-5 text-left relative group hover:shadow-md hover:-translate-y-0.5 transition">
    <div className={`w-10 h-10 rounded-xl grid place-items-center ${tone[color]}`}><Icon size={19}/></div>
    <div className="mt-5 text-[11px] font-semibold tracking-wider uppercase text-slate-500">{label}</div>
    <div className="text-2xl font-extrabold text-slate-900 mt-1">{value}</div>
    <div className="text-xs text-slate-500 mt-1">{sub}</div>
    <ChevronRight size={15} className="absolute right-4 bottom-5 text-slate-300 group-hover:text-blue-500"/>
  </button>;
}

function QuickStat({icon:Icon,bg,iconBg,value,label}: {icon: LucideIcon; bg: string; iconBg: string; value: ReactNode; label: string}){
  return <div className={`rounded-2xl p-5 ${bg}`}>
    <div className={`w-10 h-10 rounded-xl grid place-items-center ${iconBg}`}><Icon size={18}/></div>
    <div className="text-2xl font-extrabold text-slate-900 mt-4">{value}</div>
    <div className="text-[11px] font-semibold tracking-wider uppercase text-slate-500 mt-1">{label}</div>
  </div>;
}

const ymd=(d: Date): string=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const pill=(st?: string): string=>isPresent(st)?'bg-emerald-50 text-emerald-700':isAbsent(st)?'bg-rose-50 text-rose-700':'bg-amber-50 text-amber-700';

// All students + attendance. Two views:
//  - Day:   pick a date, mark each student P / A (saves instantly)
//  - Month: register grid (students × days); click a cell to set P, click again for A
function StudentsAttendance({onChange,title='My students'}: {onChange?: () => void; title?: string}){
  const [students,setStudents]=useState<RosterStudent[]>([]),[records,setRecords]=useState<AttendanceRecord[]>([]),[loading,setLoading]=useState(true),[err,setErr]=useState('');
  const [view,setView]=useState<'day'|'month'>('day'),[date,setDate]=useState(today()),[month,setMonth]=useState(today().slice(0,7));
  const [cls,setCls]=useState('all'),[q,setQ]=useState(''),[saving,setSaving]=useState('');
  useEffect(()=>{
    Promise.all([api<ListResponse<RosterStudent>>('/roster'),api<ListResponse<AttendanceRecord>>('/records/attendance')])
      .then(([r,a])=>{setStudents(r.items||[]);setRecords(a.items||[])})
      .catch(e=>setErr(errMsg(e))).finally(()=>setLoading(false));
  },[]);

  // index: "date|studentId" -> status (old manual records matched by email)
  const byKey=useMemo(()=>{
    const emailToId: Record<string,string>=Object.fromEntries(students.map(s=>[s.email,s.id]));
    const m: Record<string,string>={};records.forEach(r=>{const id=r.studentId||emailToId[r.studentEmail||''];if(id&&r.date)m[`${r.date}|${id}`]=r.status});return m;
  },[records,students]);
  const statusOf=(s: RosterStudent,d: string): string=>byKey[`${d}|${s.id}`]||'';

  const classes=[...new Set(students.map(s=>s.class||''))].sort();
  const list=students.filter(s=>(cls==='all'||(s.class||'')===cls)&&`${s.name} ${s.email} ${s.rollNo}`.toLowerCase().includes(q.toLowerCase()));
  const unmarked=list.filter(s=>!statusOf(s,date));
  const n={present:list.filter(s=>isPresent(statusOf(s,date))).length,absent:list.filter(s=>isAbsent(statusOf(s,date))).length};

  const [yy,mm]=month.split('-').map(Number);
  const days=[...Array(new Date(yy,mm,0).getDate())].map((_,i)=>{const dt=new Date(yy,mm-1,i+1);return {key:ymd(dt),day:i+1,wd:dt.toLocaleDateString('en-IN',{weekday:'narrow'}),sun:dt.getDay()===0}});
  const t=today();

  // Optimistic marking: the UI updates instantly; saves run in the background one after another
  // (so rapid clicks reach the server in order). On failure the affected cells are rolled back.
  const queue=useRef<Promise<unknown>>(Promise.resolve()),pending=useRef(0),version=useRef<Record<string,number>>({});
  function mark(targets: RosterStudent[],d: string,status: AttendanceStatus){
    if(!targets.length)return;
    setErr('');
    const ids=new Set(targets.map(s=>s.id));
    const prev=Object.fromEntries(targets.map(s=>[s.id,byKey[`${d}|${s.id}`]||'']));
    const ver: Record<string,number>={};targets.forEach(s=>{const k=`${d}|${s.id}`;ver[k]=version.current[k]=(version.current[k]||0)+1});
    setRecords(rs=>[...rs.filter(r=>!(r.date===d&&ids.has(r.studentId||''))),...targets.map(s=>({id:`${d}_${s.id}`,studentId:s.id,studentEmail:s.email,date:d,status}))]);
    pending.current++;setSaving('bg');
    queue.current=queue.current.then(()=>api('/attendance/bulk',{method:'POST',body:JSON.stringify({date:d,entries:targets.map(s=>({studentId:s.id,status}))})}))
      .then(()=>onChange?.())
      .catch(e=>{
        setErr(`Could not save attendance: ${errMsg(e)}`);
        // roll back only cells that were not changed again after this click
        const back=targets.filter(s=>version.current[`${d}|${s.id}`]===ver[`${d}|${s.id}`]);
        const bIds=new Set(back.map(s=>s.id));
        setRecords(rs=>[...rs.filter(r=>!(r.date===d&&bIds.has(r.studentId||''))),...back.filter(s=>prev[s.id]).map(s=>({id:`${d}_${s.id}`,studentId:s.id,studentEmail:s.email,date:d,status:prev[s.id]}))]);
      })
      .finally(()=>{if(--pending.current===0)setSaving('')});
  }
  const btn=(cur: string,st: string,on: string): string=>`w-9 h-9 rounded-lg text-xs font-bold border transition disabled:opacity-50 ${cur===st?on:'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'}`;
  const shiftMonth=(k: number)=>{const d=new Date(yy,mm-1+k,1);setMonth(ymd(d).slice(0,7))};

  return <div className="surface overflow-hidden">
    <div className="p-4 border-b border-slate-100 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 font-bold text-slate-900"><GraduationCap size={18} className="text-blue-600"/>{title} <span className="ml-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs">{list.length} of {students.length} students</span></div>
        <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50 text-sm font-semibold">
          {([['day','Day wise'],['month','Monthly register']] as Array<['day'|'month',string]>).map(([k,l])=><button key={k} onClick={()=>setView(k)} className={`px-3 py-1.5 rounded-lg ${view===k?'bg-white shadow-sm text-blue-700':'text-slate-500'}`}>{l}</button>)}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        {view==='day'
          ?<input type="date" className="field !w-auto" value={date} max={t} onChange={e=>e.target.value&&setDate(e.target.value)}/>
          :<div className="flex items-center gap-1"><button className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50" onClick={()=>shiftMonth(-1)}><ChevronRight size={16} className="rotate-180"/></button><input type="month" className="field !w-auto" value={month} max={t.slice(0,7)} onChange={e=>e.target.value&&setMonth(e.target.value)}/><button className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40" disabled={month>=t.slice(0,7)} onClick={()=>shiftMonth(1)}><ChevronRight size={16}/></button></div>}
        <select className="field !w-auto" value={cls} onChange={e=>setCls(e.target.value)}><option value="all">All classes</option>{classes.map(c=><option key={c} value={c}>{c||'(No class)'}</option>)}</select>
        <div className="relative flex-1 min-w-[180px]"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/><input className="field !pl-10" placeholder="Search student…" value={q} onChange={e=>setQ(e.target.value)}/></div>
      </div>
      {view==='day'&&<div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">{n.present} present</span>
          <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700">{n.absent} absent</span>
          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">{unmarked.length} not marked</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50" disabled={!list.length}
            onClick={()=>confirm(`Mark all ${list.length} students PRESENT for ${date}?`)&&mark(list,date,'Present')}>{`Mark all present (${list.length})`}</button>
          <button className="px-4 py-2 rounded-xl text-sm font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50" disabled={!list.length}
            onClick={()=>confirm(`Mark all ${list.length} students ABSENT for ${date}?`)&&mark(list,date,'Absent')}>{`Mark all absent (${list.length})`}</button>
          {unmarked.length>0&&unmarked.length<list.length&&<button className="px-4 py-2 rounded-xl text-sm font-semibold border border-emerald-600 text-emerald-700 hover:bg-emerald-50"
            onClick={()=>mark(unmarked,date,'Present')}>Remaining present ({unmarked.length})</button>}
        </div>
      </div>}
      {view==='month'&&<div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">Kisi bhi din ke box par click karein: khaali → <b className="text-emerald-700">P</b> → <b className="text-rose-700">A</b> → <b className="text-emerald-700">P</b>. Future dates band hain.</p>
        <button disabled={!list.length} onClick={()=>downloadCsv(`attendance-${month}${cls!=='all'?`-class-${cls}`:''}.csv`,
            ['Roll No','Student','Class',...days.map(x=>String(x.day)),'Present','Absent','%'],
            list.map(s=>{const sts=days.map(x=>statusOf(s,x.key));const p=sts.filter(isPresent).length,a=sts.filter(isAbsent).length;
              return [s.rollNo,s.name||s.email,s.class,...sts.map(x=>isPresent(x)?'P':isAbsent(x)?'A':x?'L':''),p,a,p+a?Math.round(p/(p+a)*100):0]}))}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Download size={15}/>Export CSV</button>
      </div>}
      {err&&<div className="text-sm text-rose-600 bg-rose-50 rounded-lg p-3">{err}</div>}
    </div>

    {loading?<TableSkeleton rows={8} label="Loading students…"/>
    :!list.length?<div className="p-12 text-center text-slate-500">{students.length?'No students match the filter':'No students found. Ask the admin to add students.'}</div>
    :view==='day'
    ?<div className="overflow-x-auto"><table className="w-full text-sm text-left">
      <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider"><tr>{['Roll','Student','Class','Status','Mark'].map(x=><th key={x} className="px-5 py-3 font-semibold">{x}</th>)}</tr></thead>
      <tbody>{list.map(s=>{const cur=statusOf(s,date);return <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50/60">
        <td className="px-5 py-3 text-slate-500">{s.rollNo||'—'}</td>
        <td className="px-5 py-3"><div className="font-semibold text-slate-900">{s.name||s.email}</div><div className="text-xs text-slate-500">{s.email}</div></td>
        <td className="px-5 py-3 text-slate-600">{s.class||'—'}</td>
        <td className="px-5 py-3">{cur?<span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${pill(cur)}`}>{cur}</span>:<span className="text-xs text-slate-400">Not marked</span>}</td>
        <td className="px-5 py-3"><div className="flex gap-1.5">
          <button title="Present" className={btn(cur,'Present','bg-emerald-600 text-white border-emerald-600')} onClick={()=>mark([s],date,'Present')}>P</button>
          <button title="Absent" className={btn(cur,'Absent','bg-rose-600 text-white border-rose-600')} onClick={()=>mark([s],date,'Absent')}>A</button>
        </div></td>
      </tr>})}</tbody>
    </table></div>
    :<div className="overflow-x-auto"><table className="text-xs border-collapse">
      <thead className="bg-slate-50 text-slate-500"><tr>
        <th className="sticky left-0 z-10 bg-slate-50 px-4 py-2 text-left font-semibold min-w-[180px]">Student</th>
        {days.map(d=><th key={d.key} className={`px-0.5 py-1 font-semibold text-center min-w-[30px] ${d.key===t?'bg-blue-100 text-blue-700':d.sun?'text-rose-400':''}`}><div>{d.day}</div><div className="font-normal">{d.wd}</div></th>)}
        <th className="px-3 py-2 font-semibold text-emerald-700">P</th><th className="px-3 py-2 font-semibold text-rose-700">A</th><th className="px-3 py-2 font-semibold">%</th>
      </tr></thead>
      <tbody>{list.map(s=>{
        const sts=days.map(d=>statusOf(s,d.key));const p=sts.filter(isPresent).length,a=sts.filter(isAbsent).length;
        return <tr key={s.id} className="border-t border-slate-100">
          <td className="sticky left-0 z-10 bg-white px-4 py-2"><div className="font-semibold text-slate-900 truncate max-w-[200px]">{s.rollNo&&<span className="text-slate-400 mr-1">#{s.rollNo}</span>}{s.name||s.email}</div><div className="text-[11px] text-slate-500">{s.class}</div></td>
          {days.map((d,i)=>{const cur=sts[i],future=d.key>t;
            return <td key={d.key} className={`p-0.5 text-center ${d.key===t?'bg-blue-50':''}`}>
              <button disabled={future} title={`${d.key}: ${cur||'Not marked'}`} onClick={()=>mark([s],d.key,isPresent(cur)?'Absent':'Present')}
                className={`w-7 h-7 rounded-md font-bold transition ${isPresent(cur)?'bg-emerald-500 text-white':isAbsent(cur)?'bg-rose-500 text-white':cur?'bg-amber-400 text-white':future?'bg-slate-50 text-slate-200 cursor-not-allowed':'bg-slate-100 text-slate-400 hover:bg-blue-100'}`}>
                {isPresent(cur)?'P':isAbsent(cur)?'A':cur?'L':'·'}
              </button></td>})}
          <td className="px-3 text-center font-bold text-emerald-700">{p}</td>
          <td className="px-3 text-center font-bold text-rose-700">{a}</td>
          <td className="px-3 text-center text-slate-600">{p+a?Math.round(p/(p+a)*100):0}</td>
        </tr>})}</tbody>
    </table></div>}
  </div>;
}

// Parent / student view: linked child's profile, attendance and marks (read-only).
function FamilyView({section,role}: {section: Tab; role: Role}){
  const [children,setChildren]=useState<ChildProfile[]>([]),[att,setAtt]=useState<AttendanceRecord[]>([]),[marks,setMarks]=useState<MarksRecord[]>([]),[loading,setLoading]=useState(true),[err,setErr]=useState('');
  const [sel,setSel]=useState(0),[month,setMonth]=useState(today().slice(0,7));
  useEffect(()=>{
    Promise.all([api<{children: ChildProfile[]}>('/family'),api<ListResponse<AttendanceRecord>>('/records/attendance'),api<ListResponse<MarksRecord>>('/records/marks')])
      .then(([f,a,m])=>{setChildren(f.children||[]);setAtt(a.items||[]);setMarks(m.items||[])})
      .catch(e=>setErr(errMsg(e))).finally(()=>setLoading(false));
  },[]);
  if(loading)return <div className="space-y-4"><div className="surface p-5 flex items-center gap-4"><div className="w-14 h-14 rounded-2xl bg-slate-200"/><div className="space-y-2 flex-1"><div className="h-5 w-48 rounded-lg bg-slate-200"/><div className="h-3 w-24 rounded-full bg-slate-100"/></div></div><CardsSkeleton/><div className="surface"><TableSkeleton rows={5} label="Loading…"/></div></div>;
  if(err)return <div className="surface p-6 text-rose-600">{err}</div>;
  if(!children.length)return <div className="surface p-10 text-center">
    <GraduationCap size={36} className="mx-auto text-slate-300"/>
    <div className="font-semibold text-slate-800 mt-3">{role==='parent'?'No student is linked to your account yet':'Your student profile was not found'}</div>
    <p className="text-sm text-slate-500 mt-1">Please contact the school administrator.</p>
  </div>;

  const c=children[Math.min(sel,children.length-1)];
  const mine=(r: AttendanceRecord|MarksRecord): boolean=>r.studentId===c.id||(!!c.email&&r.studentEmail===c.email);
  const A=att.filter(mine).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const M=marks.filter(mine);
  const t=today();
  const todayRec=A.find(r=>r.date===t);
  const present=A.filter(r=>isPresent(r.status)).length,absent=A.filter(r=>isAbsent(r.status)).length;
  const rate=present+absent?Math.round(present/(present+absent)*100):0;
  const scores=M.map(m=>pct(m.marks,m.totalMarks)).filter(x=>x!==null);
  const avg=scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length):0;
  const grade=(p: number|null): string=>p===null?'—':p>=90?'A+':p>=75?'A':p>=60?'B':p>=45?'C':p>=33?'D':'F';

  const [yy,mm]=month.split('-').map(Number);
  const first=new Date(yy,mm-1,1),nDays=new Date(yy,mm,0).getDate();
  const byDate: Record<string,string>=Object.fromEntries(A.map(r=>[r.date,r.status]));
  const monthRecs=A.filter(r=>String(r.date).startsWith(month));
  const mP=monthRecs.filter(r=>isPresent(r.status)).length,mA=monthRecs.filter(r=>isAbsent(r.status)).length;
  const shiftMonth=(k: number)=>{const d=new Date(yy,mm-1+k,1);setMonth(ymd(d).slice(0,7))};

  const Info=({k,v}: {k: string; v?: string})=><div><div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">{k}</div><div className="font-semibold text-slate-900 mt-0.5 break-words">{v||'—'}</div></div>;

  const profile=<div className="surface p-5">
    <div className="flex flex-wrap items-center gap-4">
      <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 grid place-items-center text-2xl font-extrabold">{(c.name||'?')[0].toUpperCase()}</div>
      <div className="flex-1 min-w-[160px]"><div className="text-xl font-extrabold text-slate-900">{c.name}</div><div className="text-sm text-slate-500">{role==='parent'?'Your child':'Student profile'}</div></div>
      {todayRec?<span className={`px-3 py-1.5 rounded-full text-sm font-semibold ${pill(todayRec.status)}`}>Today: {todayRec.status}</span>:<span className="px-3 py-1.5 rounded-full text-sm font-semibold bg-slate-100 text-slate-600">Today: Not marked yet</span>}
    </div>
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5 pt-5 border-t border-slate-100">
      <Info k="Class" v={c.class}/><Info k="Roll No." v={c.rollNo}/><Info k="Email" v={c.email}/><Info k="Phone No." v={c.phoneNo}/>
      {role==='parent'&&<><Info k="Student relation" v={c.relation}/><Info k="Parent name" v={c.parentName}/><Info k="Parent phone" v={c.parentPhone}/></>}
    </div>
  </div>;

  const statCards=<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
    {[{icon:ClipboardCheck,color:'blue',label:'Attendance rate',value:`${rate}%`,sub:`${present+absent} days recorded`},
      {icon:UserCheck,color:'green',label:'Days present',value:present,sub:`${mP} this month`},
      {icon:UserX,color:'rose',label:'Days absent',value:absent,sub:`${mA} this month`},
      {icon:Award,color:'violet',label:'Average score',value:`${avg}%`,sub:`${M.length} results`}]
      .map(s=><div key={s.label} className="surface p-5"><div className={`w-10 h-10 rounded-xl grid place-items-center ${tone[s.color]}`}><s.icon size={19}/></div><div className="mt-4 text-[11px] font-semibold tracking-wider uppercase text-slate-500">{s.label}</div><div className="text-2xl font-extrabold text-slate-900 mt-1">{s.value}</div><div className="text-xs text-slate-500 mt-1">{s.sub}</div></div>)}
  </div>;

  const calendar=<div className="surface p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2 font-bold text-slate-900"><CalendarDays size={17} className="text-blue-600"/>Attendance calendar</div>
      <div className="flex items-center gap-1">
        <button className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50" onClick={()=>shiftMonth(-1)}><ChevronRight size={16} className="rotate-180"/></button>
        <div className="px-3 text-sm font-semibold min-w-[130px] text-center">{first.toLocaleDateString('en-IN',{month:'long',year:'numeric'})}</div>
        <button className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40" disabled={month>=t.slice(0,7)} onClick={()=>shiftMonth(1)}><ChevronRight size={16}/></button>
      </div>
    </div>
    <div className="flex flex-wrap gap-2 text-xs font-semibold mt-3">
      <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">{mP} present</span>
      <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700">{mA} absent</span>
      <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700">{mP+mA?Math.round(mP/(mP+mA)*100):0}% this month</span>
    </div>
    <div className="grid grid-cols-7 gap-1.5 mt-4 text-center text-xs">
      {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=><div key={d} className={`font-semibold py-1 ${d==='Sun'?'text-rose-400':'text-slate-500'}`}>{d}</div>)}
      {[...Array(first.getDay())].map((_,i)=><div key={'e'+i}/>)}
      {[...Array(nDays)].map((_,i)=>{const key=ymd(new Date(yy,mm-1,i+1)),st=byDate[key];
        return <div key={key} title={st||'Not marked'} className={`aspect-square max-h-14 rounded-lg grid place-items-center font-semibold ${key===t?'ring-2 ring-blue-500':''} ${isPresent(st)?'bg-emerald-500 text-white':isAbsent(st)?'bg-rose-500 text-white':st?'bg-amber-400 text-white':key>t?'bg-slate-50 text-slate-300':'bg-slate-100 text-slate-500'}`}>
          <div><div>{i+1}</div>{st&&<div className="text-[9px] font-bold opacity-90">{isPresent(st)?'P':isAbsent(st)?'A':'L'}</div>}</div></div>})}
    </div>
  </div>;

  const history=(limit: number)=><div className="surface overflow-hidden">
    <div className="p-4 border-b border-slate-100 font-bold text-slate-900 flex items-center gap-2"><ClipboardCheck size={17} className="text-blue-600"/>{limit?'Recent attendance':'Attendance history'}</div>
    {!A.length?<div className="p-8 text-center text-slate-500 text-sm">No attendance recorded yet.</div>
    :<table className="w-full text-sm text-left"><thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider"><tr><th className="px-5 py-3">Date</th><th className="px-5 py-3">Day</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 hidden sm:table-cell">Marked by</th></tr></thead>
      <tbody>{(limit?A.slice(0,limit):A).map(r=><tr key={r.id} className="border-t border-slate-100">
        <td className="px-5 py-3 font-medium text-slate-800">{new Date(r.date+'T00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</td>
        <td className="px-5 py-3 text-slate-500">{new Date(r.date+'T00:00').toLocaleDateString('en-IN',{weekday:'long'})}</td>
        <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${pill(r.status)}`}>{r.status}</span></td>
        <td className="px-5 py-3 text-slate-500 hidden sm:table-cell">{r.teacherName||r.teacherEmail||'—'}</td>
      </tr>)}</tbody></table>}
  </div>;

  const results=(limit: number)=><div className="surface overflow-hidden">
    <div className="p-4 border-b border-slate-100 font-bold text-slate-900 flex items-center gap-2"><Award size={17} className="text-violet-600"/>{limit?'Recent results':'Marks & results'}</div>
    {!M.length?<div className="p-8 text-center text-slate-500 text-sm">No results published yet.</div>
    :<div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider"><tr>{['Subject','Exam','Marks','%','Grade'].map(h=><th key={h} className="px-5 py-3">{h}</th>)}</tr></thead>
      <tbody>{(limit?M.slice(0,limit):M).map(m=>{const p=pct(m.marks,m.totalMarks);return <tr key={m.id} className="border-t border-slate-100">
        <td className="px-5 py-3 font-medium text-slate-800">{m.subject||'—'}</td>
        <td className="px-5 py-3 text-slate-600">{m.examType||'—'}</td>
        <td className="px-5 py-3 text-slate-800">{m.marks}{m.totalMarks?` / ${m.totalMarks}`:''}</td>
        <td className="px-5 py-3 text-slate-600">{p===null?'—':`${Math.round(p)}%`}</td>
        <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-bold ${p===null?'bg-slate-100 text-slate-500':p>=60?'bg-emerald-50 text-emerald-700':p>=33?'bg-amber-50 text-amber-700':'bg-rose-50 text-rose-700'}`}>{grade(p)}</span></td>
      </tr>})}</tbody></table></div>}
  </div>;

  return <div className="space-y-4">
    {children.length>1&&<div className="flex flex-wrap gap-2">{children.map((ch,i)=><button key={ch.id} onClick={()=>setSel(i)} className={`px-4 py-2 rounded-xl text-sm font-semibold border ${i===sel?'bg-blue-600 text-white border-blue-600':'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}>{ch.name}{ch.class?` · ${ch.class}`:''}</button>)}</div>}
    {section==='overview'&&<>{profile}{statCards}<div className="grid gap-4 xl:grid-cols-2">{calendar}{history(7)}</div>{results(5)}</>}
    {section==='attendance'&&<>{statCards}<div className="grid gap-4 xl:grid-cols-2">{calendar}{history(0)}</div></>}
    {section==='marks'&&results(0)}
  </div>;
}

export default function Workspace({role}: {role: Role}){
  const {profile,logout}=useAuth();
  const [tab,setTabRaw]=useState<Tab>('overview'),[items,setItems]=useState<Row[]>([]),[busy,setBusy]=useState(false),[search,setSearch]=useState(''),[menuSearch,setMenuSearch]=useState(''),[modal,setModal]=useState(false),[mobile,setMobile]=useState(false),[collapsed,setCollapsed]=useState(false),[form,setForm]=useState<FormState>({});
  const [stats,setStats]=useState<DashboardStats>({students:[],teachers:[],parents:[],attendance:[],marks:[]}),[statsBusy,setStatsBusy]=useState(false);
  const admin=role==='admin';
  const firstName=(profile?.name||'User').split(' ')[0];

  const menus: Menu[]=admin
    ?[['overview','Dashboard',LayoutDashboard],['students','Students',GraduationCap],['teachers','Teachers',Users],['parents','Parents',UsersRound],['attendance','Attendance',ClipboardCheck],['marks','Marks & results',ChartNoAxesCombined]]
    :[['overview','Dashboard',LayoutDashboard],...(role==='teacher'?[['students','All students',GraduationCap] as Menu]:[]),['attendance','Attendance',ClipboardCheck],['marks','Marks & results',role==='teacher'?ChartNoAxesCombined:BookOpen]];

  // ---- Section navigation synced with the browser URL (?tab=...) ----
  // Every section change is a history entry, so the browser's back/forward buttons
  // move one section at a time, and a page refresh stays on the same section.
  const validTab=(t: string|null|undefined): Tab=>(menus.find(m=>m[0]===t)?.[0])||'overview';
  const urlTab=()=>validTab(new URLSearchParams(window.location.search).get('tab'));
  const closeOverlays=()=>{setModal(false);setViewRec(null);setEditId(null);setMobile(false);setProfileOpen(false)};
  function setTab(next: string){
    const t=validTab(next);if(t===tab)return;
    const idx=(window.history.state?.idx||0)+1;
    window.history.pushState({...window.history.state,tab:t,idx},'',t==='overview'?window.location.pathname:`?tab=${t}`);
    setSearch('');setTabRaw(t);
  }
  function goBack(){
    if((window.history.state?.idx||0)>0)window.history.back(); // same as the browser's back button
    else{window.history.replaceState({...window.history.state,tab:'overview',idx:0},'',window.location.pathname);setSearch('');setTabRaw('overview')}
  }
  useEffect(()=>{
    const t=urlTab();
    window.history.replaceState({...window.history.state,tab:t,idx:window.history.state?.idx||0},'',t==='overview'?window.location.pathname:`?tab=${t}`);
    setTabRaw(t);
    const onPop=()=>{closeOverlays();setSearch('');setTabRaw(urlTab())};
    window.addEventListener('popstate',onPop);
    return ()=>window.removeEventListener('popstate',onPop);
  },[]);
  const shownMenus=menus.filter(([,l])=>l.toLowerCase().includes(menuSearch.toLowerCase()));

  // people tabs the current user may add / edit / delete (teacher: students only)
  const canManage=admin?PEOPLE.includes(tab):role==='teacher'&&tab==='students';
  const [editId,setEditId]=useState<string|null>(null),[viewRec,setViewRec]=useState<Row|null>(null);
  // students for the parent form's "Student" dropdown
  const [studentOpts,setStudentOpts]=useState<Person[]>([]);
  useEffect(()=>{if(admin&&tab==='parents')api<ListResponse<Person>>('/admin/students').then(d=>setStudentOpts(d.items||[])).catch(()=>setStudentOpts([]))},[tab]);
  // parents.studentId may be a doc id, or (older records) a uid / email / roll no
  const findStudent=(v?: string): Person|null|undefined=>v?studentOpts.find(s=>[s.id,s.uid,s.email,s.rollNo].filter(Boolean).map(String).includes(String(v).trim())):null;
  const studentLabel=(s: Person): string=>`${s.name||s.email}${s.class?` — Class ${s.class}`:''}${s.rollNo?` (Roll ${s.rollNo})`:''}`;

  const family=role==='parent'||role==='student'; // FamilyView loads its own data
  // refreshKey remounts self-loading views (attendance, parent/student pages) when Refresh is pressed
  const [refreshKey,setRefreshKey]=useState(0),[loadErr,setLoadErr]=useState(''),[profileOpen,setProfileOpen]=useState(false);
  const reqId=useRef(0);
  async function load(){
    setLoadErr('');
    if(family)return;
    if(tab==='overview')return loadStats();
    if((tab==='attendance'||tab==='marks')&&(admin||role==='teacher'))return; // StudentsAttendance / MarksManager load their own data
    const my=++reqId.current; // ignore responses from a section the user already left
    setBusy(true);setItems([]);
    try{const d=await api<ListResponse<Row>>(canManage?`/admin/${tab}`:`/records/${tab}`);if(my===reqId.current)setItems(d.items||[])}
    catch(e){if(my===reqId.current){setItems([]);setLoadErr(errMsg(e))}}
    finally{if(my===reqId.current)setBusy(false)}
  }
  function refresh(){setRefreshKey(k=>k+1);load()}
  // Esc closes the add/edit form and the details popup
  useEffect(()=>{if(!modal&&!viewRec)return;const k=(e: KeyboardEvent)=>{if(e.key==='Escape'){setModal(false);setEditId(null);setViewRec(null)}};window.addEventListener('keydown',k);return ()=>window.removeEventListener('keydown',k)},[modal,viewRec]);
  async function loadStats(){
    setStatsBusy(true);
    const keys: Array<keyof DashboardStats>=admin?['students','teachers','parents','attendance','marks']:role==='teacher'?['students','attendance','marks']:['attendance','marks'];
    const res=await Promise.allSettled(keys.map(k=>api<ListResponse<never>>(k==='students'&&!admin?'/roster':PEOPLE.includes(k)?`/admin/${k}`:`/records/${k}`)));
    const next: DashboardStats={students:[],teachers:[],parents:[],attendance:[],marks:[]};
    res.forEach((r,i)=>{if(r.status==='fulfilled')next[keys[i]]=r.value.items||[]});
    setStats(next);setStatsBusy(false);
  }
  useEffect(()=>{load()},[tab]);

  async function save(e: FormEvent){
    e.preventDefault();
    if(PEOPLE.includes(tab)){ // same rules the server enforces
      const v=validatePerson(form,{requirePhone:PHONE_REQ.includes(tab)});
      if(v)return alert(v);
    }
    setBusy(true);
    try{
      const {_relOther,...data}=form; // _relOther is a UI-only flag for the relation dropdown
      if(data.email)data.email=normEmail(data.email);
      if(editId){
        const {password,...rest}=data;
        await api(`/admin/${tab}/${editId}`,{method:'PATCH',body:JSON.stringify(password?data:rest)});
      }else{
        await api(canManage?`/admin/${tab}`:`/records/${tab}`,{method:'POST',body:JSON.stringify(data)});
      }
      setModal(false);setForm({});setEditId(null);await load();
    }catch(e){alert(errMsg(e))}finally{setBusy(false)}
  }
  function openAdd(){setEditId(null);setForm({});setModal(true)}
  function openEdit(x: Row){
    const {id,uid:_u,createdAt:_c,createdBy:_b,updatedAt:_up,...rest}=x;
    // form fields are edited as strings
    setEditId(id);setForm(Object.fromEntries(Object.entries(rest).filter(([,v])=>v!=null).map(([k,v])=>[k,String(v)])));setModal(true);
  }
  async function remove(id: string){if(!confirm(PEOPLE.includes(tab)?'Delete this record? Their login account will also be removed.':'Delete this record?'))return;try{await api(`/admin/${tab}/${id}`,{method:'DELETE'});load()}catch(e){alert(errMsg(e))}}
  const visible=items.filter(x=>JSON.stringify(x).toLowerCase().includes(search.toLowerCase()));

  // ---- derived dashboard numbers ----
  const d=useMemo(()=>{
    const att=stats.attendance,mk=stats.marks,t=today();
    const todays=att.filter(a=>a.date===t);
    const scores=mk.map(m=>pct(m.marks,m.totalMarks)).filter(x=>x!==null);
    const avg=scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length):0;
    const presentAll=att.filter(a=>isPresent(a.status)).length;
    const trend=[...Array(7)].map((_,i)=>{
      const day=new Date();day.setDate(day.getDate()-(6-i));const key=ymd(day);
      const rows=att.filter(a=>a.date===key);
      return {day:day.toLocaleDateString('en-IN',{weekday:'short',day:'numeric'}),Present:rows.filter(r=>isPresent(r.status)).length,Absent:rows.filter(r=>isAbsent(r.status)).length};
    });
    return {
      classes:new Set(stats.students.map(s=>s.class).filter(Boolean)).size,
      subjects:new Set(stats.teachers.map(s=>s.subject).filter(Boolean)).size,
      linked:stats.parents.filter(p=>p.studentId).length,
      presentToday:todays.filter(a=>isPresent(a.status)).length,
      absentToday:todays.filter(a=>isAbsent(a.status)).length,
      rate:att.length?Math.round(presentAll/att.length*100):0,
      exams:new Set(mk.map(m=>m.examType).filter(Boolean)).size,
      avg,
      top:scores.filter(s=>s>=90).length,
      trend,
    };
  },[stats]);

  const cards=admin?[
    {icon:GraduationCap,color:'blue',label:'Students',value:stats.students.length,sub:`${d.classes} classes`,go:'students'},
    {icon:Users,color:'green',label:'Teachers',value:stats.teachers.length,sub:`${d.subjects} subjects`,go:'teachers'},
    {icon:UsersRound,color:'sky',label:'Parents',value:stats.parents.length,sub:`${d.linked} linked to students`,go:'parents'},
    {icon:UserCheck,color:'rose',label:'Present today',value:d.presentToday,sub:`${d.absentToday} absent`,go:'attendance'},
    {icon:ClipboardCheck,color:'amber',label:'Attendance',value:stats.attendance.length,sub:`${d.rate}% present overall`,go:'attendance'},
    {icon:Award,color:'violet',label:'Results',value:stats.marks.length,sub:`${d.avg}% average score`,go:'marks'},
  ]:role==='teacher'?[
    {icon:GraduationCap,color:'blue',label:'Total students',value:stats.students.length,sub:`${d.classes} classes`,go:'students'},
    {icon:UserCheck,color:'green',label:'Present today',value:d.presentToday,sub:`${d.absentToday} absent`,go:'attendance'},
    {icon:UserX,color:'rose',label:'Not marked today',value:Math.max(stats.students.length-stats.attendance.filter(a=>a.date===today()).length,0),sub:'Mark attendance now',go:'attendance'},
    {icon:Award,color:'violet',label:'Results',value:stats.marks.length,sub:`${d.avg}% average score`,go:'marks'},
  ]:[
    {icon:ClipboardCheck,color:'blue',label:'Attendance records',value:stats.attendance.length,sub:`${d.rate}% present`,go:'attendance'},
    {icon:UserCheck,color:'green',label:'Present today',value:d.presentToday,sub:`${d.absentToday} absent`,go:'attendance'},
    {icon:Award,color:'violet',label:'Results',value:stats.marks.length,sub:`${d.exams} exams`,go:'marks'},
    {icon:ChartNoAxesCombined,color:'amber',label:'Average score',value:`${d.avg}%`,sub:`${d.top} scores above 90%`,go:'marks'},
  ];

  const addLabel: string=({overview:'',students:'student',teachers:'teacher',parents:'parent',attendance:'attendance',marks:'marks'} as Record<Tab,string>)[tab];

  return <Guard roles={[role]}><div className="min-h-screen flex bg-[#f5f7fb]">
    {mobile&&<div className="fixed inset-0 z-20 bg-slate-900/40 lg:hidden" onClick={()=>setMobile(false)}/>}

    {/* Sidebar */}
    <aside className={`${mobile?'fixed inset-y-0 left-0 z-30 flex':'hidden'} ${collapsed?'lg:hidden':'lg:flex'} lg:sticky lg:top-0 lg:h-screen w-64 shrink-0 bg-white border-r border-slate-200 flex-col`}>
      <div className="h-[72px] flex items-center px-5 border-b border-slate-100">
        <div className="h-9 w-9 rounded-xl bg-blue-600 text-white grid place-items-center"><School size={19}/></div>
        <div className="ml-2.5 leading-tight"><div className="font-extrabold text-slate-900 tracking-tight">KDHS</div><div className="text-[11px] text-slate-500">School ERP</div></div>
        <button className="ml-auto lg:hidden text-slate-500" onClick={()=>setMobile(false)}><X size={20}/></button>
      </div>
      <div className="p-3">
        <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input className="w-full border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-sm outline-none focus:border-blue-400" placeholder="Search menu..." value={menuSearch} onChange={e=>setMenuSearch(e.target.value)}/></div>
      </div>
      <nav className="px-3 space-y-1 overflow-y-auto">
        {shownMenus.map(([id,label,Icon])=><button key={id} onClick={()=>{setTab(id);setMobile(false)}} className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${tab===id?'bg-blue-50 text-blue-700':'text-slate-700 hover:bg-slate-50'}`}><Icon size={18} className={tab===id?'text-blue-600':'text-slate-500'}/>{label}</button>)}
        {shownMenus.length===0&&<p className="px-3 py-2 text-xs text-slate-400">No menu found</p>}
      </nav>
      <div className="mt-auto p-3 border-t border-slate-100">
        <button onClick={logout} className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-600"><LogOut size={18}/> Sign out</button>
      </div>
    </aside>

    <main className="min-w-0 flex-1">
      {/* Top bar */}
      <header className="h-[72px] bg-white border-b border-slate-200 flex items-center justify-between px-4 lg:px-7 sticky top-0 z-10">
        <button className="p-2 rounded-lg text-slate-600 hover:bg-slate-100" onClick={()=>window.innerWidth>=1024?setCollapsed(!collapsed):setMobile(true)} aria-label="Toggle menu"><Menu size={22}/></button>
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden md:flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 text-sm text-slate-600"><CalendarDays size={16}/>{new Date().toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</div>
          <button onClick={refresh} className="p-2.5 rounded-lg bg-slate-50 text-slate-600 hover:bg-slate-100" title="Refresh"><RefreshCw size={17}/></button>
          <button onClick={()=>setProfileOpen(true)} title="My profile" className="flex items-center gap-2.5 pl-2 sm:pl-3 sm:border-l border-slate-200 text-left rounded-lg hover:opacity-80">
            <div className="w-9 h-9 rounded-full bg-blue-50 border border-blue-100 text-blue-700 grid place-items-center font-bold">{(profile?.name||'U')[0].toUpperCase()}</div>
            {/* full email shown; if the name is just the email's first part, show the email instead of repeating it */}
            {(()=>{const email=profile?.email||'',nm=(profile?.name||'').trim(),sameAsEmail=!nm||nm.toLowerCase()===email.split('@')[0].toLowerCase();
              return <div className="hidden sm:block leading-tight max-w-[260px]">
                <div className="text-sm font-semibold text-slate-900 truncate" title={sameAsEmail?email:nm}>{sameAsEmail?email:nm}</div>
                <div className="text-[11px] text-slate-500 truncate" title={email}>{sameAsEmail?roleMeta[role].title:<>{email} · {roleMeta[role].title}</>}</div>
              </div>})()}
          </button>
          {/* light / dark switch — top-right corner */}
          <div className="pl-2 sm:pl-3 border-l border-slate-200"><ThemeToggle/></div>
        </div>
      </header>

      <div className="p-4 lg:p-7">
        {/* Page heading (admin dashboard has its own hero banner) */}
        {!(admin&&tab==='overview')&&<div className="flex flex-wrap justify-between items-center gap-4 mb-6">
          <div className="flex items-start gap-3">
            {tab!=='overview'&&<button onClick={goBack} title="Go back" aria-label="Go back" className="mt-0.5 w-10 h-10 shrink-0 grid place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-blue-600 shadow-sm transition"><ArrowLeft size={19}/></button>}
            <div>
            <h1 className="text-2xl font-extrabold text-slate-900">{menus.find(x=>x[0]===tab)?.[1]}</h1>
            <p className="text-sm text-slate-500 mt-1">{tab==='overview'?<>Welcome back, <b className="text-slate-800">{firstName}</b>! {role==='parent'?"Here's how your child is doing at Kumar Das High School.":"Here's what's happening at Kumar Das High School today."}</>:family?(tab==='attendance'?'Day-wise attendance record.':'Exam marks and grades.'):'View and manage records.'}</p>
            </div>
          </div>
          {(admin||role==='teacher')&&tab!=='attendance'&&tab!=='marks'&&(tab!=='overview'
            ?<button className="btn flex items-center gap-2 shadow-sm" onClick={openAdd}><Plus size={17}/> Add {addLabel}</button>
            :null)}
        </div>}

        {family?<FamilyView key={tab+refreshKey} section={tab} role={role}/>
        :admin&&tab==='overview'?<AdminDashboard stats={stats} busy={statsBusy} name={firstName} onNavigate={(t,add)=>{setTab(t);if(add)openAdd()}}/>
        :tab==='overview'?<>
          {/* Stat cards */}
          <div className={`grid gap-4 sm:grid-cols-2 ${admin?'lg:grid-cols-3 2xl:grid-cols-6':'xl:grid-cols-4'}`}>
            {cards.map(c=><StatCard key={c.label} {...c} value={statsBusy?<PulseValue/>:c.value} onClick={()=>setTab(c.go)}/>)}
          </div>

          {/* Trend + quick stats */}
          <div className="grid gap-4 xl:grid-cols-3 mt-4">
            <div className="surface p-5 xl:col-span-2">
              <div className="flex items-center gap-2 font-bold text-slate-900"><Activity size={17} className="text-blue-600"/>7-Day Attendance Trend</div>
              <div className="h-72 mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={d.trend} margin={{top:5,right:10,left:-20,bottom:0}}>
                    <defs>
                      <linearGradient id="gP" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2563eb" stopOpacity={.25}/><stop offset="100%" stopColor="#2563eb" stopOpacity={0}/></linearGradient>
                      <linearGradient id="gA" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f43f5e" stopOpacity={.2}/><stop offset="100%" stopColor="#f43f5e" stopOpacity={0}/></linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0"/>
                    <XAxis dataKey="day" tick={{fontSize:12,fill:'#64748b'}} axisLine={false} tickLine={false}/>
                    <YAxis allowDecimals={false} tick={{fontSize:12,fill:'#64748b'}} axisLine={false} tickLine={false}/>
                    <Tooltip contentStyle={{borderRadius:12,border:'1px solid #e2e8f0',fontSize:13}}/>
                    <Area type="monotone" dataKey="Present" stroke="#2563eb" strokeWidth={2} fill="url(#gP)"/>
                    <Area type="monotone" dataKey="Absent" stroke="#f43f5e" strokeWidth={2} fill="url(#gA)"/>
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="surface p-5">
              <div className="flex items-center gap-2 font-bold text-slate-900"><Activity size={17} className="text-blue-600"/>Quick Stats</div>
              <div className="grid grid-cols-2 gap-3 mt-4">
                <QuickStat icon={UserCheck} bg="bg-violet-50/70" iconBg="bg-violet-100 text-violet-600" value={d.presentToday} label="Present today"/>
                <QuickStat icon={UserX} bg="bg-sky-50/70" iconBg="bg-sky-100 text-sky-600" value={d.absentToday} label="Absent today"/>
                <QuickStat icon={ChartNoAxesCombined} bg="bg-emerald-50/70" iconBg="bg-emerald-100 text-emerald-600" value={`${d.avg}%`} label="Avg. score"/>
                <QuickStat icon={Award} bg="bg-amber-50/70" iconBg="bg-amber-100 text-amber-600" value={d.top} label="Scores 90%+"/>
              </div>
            </div>
          </div>
        </>:(admin||role==='teacher')&&tab==='attendance'?<StudentsAttendance key={refreshKey} title={admin?'All students':'My students'}/>
        :(admin||role==='teacher')&&tab==='marks'?<MarksManager key={refreshKey}/>:
        /* Records table */
        <div className="surface overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-xs"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/><input className="field !pl-10" placeholder="Search records…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
            <span className="text-sm text-slate-500">{visible.length} records</span>
          </div>
          {busy?<TableSkeleton label="Loading records…"/>
          :loadErr?<div className="p-12 text-center"><div className="font-semibold text-rose-600">Could not load records</div><p className="text-sm text-slate-500 mt-1">{loadErr}</p><button className="btn mt-4" onClick={load}>Try again</button></div>
          :visible.length===0?<div className="p-12 text-center"><div className="font-semibold text-slate-700">No records found</div><p className="text-sm text-slate-500 mt-1">Records will appear here when they are added.</p></div>
          :tab==='teachers'?<div className="overflow-x-auto"><table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider"><tr>{['Name','Phone No.','Subject','Experience','Actions'].map((x,i)=><th className="px-5 py-3 font-semibold" key={i}>{x}</th>)}</tr></thead>
            <tbody>{visible.map(x=><tr key={x.id} className="border-t border-slate-100 hover:bg-slate-50/60">
              <td className="px-5 py-4"><div className="font-semibold text-slate-900">{x.name||'—'}</div><div className="text-xs text-slate-500">{x.email}</div></td>
              <td className="px-5 py-4 text-slate-600">{x.phoneNo||'—'}</td>
              <td className="px-5 py-4">{x.subject?<span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">{x.subject}</span>:<span className="text-slate-400">—</span>}</td>
              <td className="px-5 py-4 text-slate-600">{x.experience||'—'}</td>
              <td className="px-5 py-4"><div className="flex gap-1">
                {canManage&&<button title="Edit" onClick={()=>openEdit(x)} className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"><Pencil size={16}/></button>}
                {canManage&&<button title="Delete" onClick={()=>remove(x.id)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><Trash2 size={16}/></button>}
                <button title="View details" onClick={()=>setViewRec(x)} className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"><Eye size={16}/></button>
              </div></td>
            </tr>)}</tbody>
          </table></div>
          :tab==='parents'?<div className="overflow-x-auto"><table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider"><tr>{['Name','Phone No.','Student name','Actions'].map((x,i)=><th className="px-5 py-3 font-semibold" key={i}>{x}</th>)}</tr></thead>
            <tbody>{visible.map(x=>{const st=findStudent(x.studentId);return <tr key={x.id} className="border-t border-slate-100 hover:bg-slate-50/60">
              <td className="px-5 py-4"><div className="font-semibold text-slate-900">{x.name||'—'}</div>{x.relation&&<div className="text-xs text-slate-500 capitalize">{x.relation}</div>}</td>
              <td className="px-5 py-4 text-slate-600">{x.phoneNo||'—'}</td>
              <td className="px-5 py-4">{st?<><div className="font-medium text-slate-800">{st.name||st.email}</div><div className="text-xs text-slate-500">{st.class?`Class ${st.class}`:''}{st.rollNo?` · Roll ${st.rollNo}`:''}</div></>:x.studentId?<span className="text-amber-600 text-sm">Student not found</span>:<span className="text-slate-400">—</span>}</td>
              <td className="px-5 py-4"><div className="flex gap-1">
                {canManage&&<button title="Edit" onClick={()=>openEdit(x)} className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"><Pencil size={16}/></button>}
                {canManage&&<button title="Delete" onClick={()=>remove(x.id)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><Trash2 size={16}/></button>}
                <button title="View details" onClick={()=>setViewRec(x)} className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"><Eye size={16}/></button>
              </div></td>
            </tr>})}</tbody>
          </table></div>
          :tab==='students'?<div className="overflow-x-auto"><table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider"><tr>{['Roll','Name','Email','Class','Phone',canManage?'Actions':''].map((x,i)=><th className="px-5 py-3 font-semibold" key={i}>{x}</th>)}</tr></thead>
            <tbody>{[...visible].sort((a,b)=>String(a.class||'').localeCompare(String(b.class||''))||(Number(a.rollNo)||0)-(Number(b.rollNo)||0)).map(x=><tr key={x.id} className="border-t border-slate-100 hover:bg-slate-50/60">
              <td className="px-5 py-4 text-slate-500">{x.rollNo||'—'}</td>
              <td className="px-5 py-4 font-semibold text-slate-900">{x.name||'—'}</td>
              <td className="px-5 py-4 text-slate-600">{x.email||'—'}</td>
              <td className="px-5 py-4 text-slate-600">{x.class||'—'}</td>
              <td className="px-5 py-4 text-slate-600">{x.phoneNo||'—'}</td>
              <td className="px-5 py-4">{canManage&&<div className="flex gap-1">
                <button title="Edit" onClick={()=>openEdit(x)} className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"><Pencil size={16}/></button>
                <button title="Delete" onClick={()=>remove(x.id)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><Trash2 size={16}/></button>
              </div>}</td>
            </tr>)}</tbody>
          </table></div>
          :<div className="overflow-x-auto"><table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider"><tr>{['Name / Student','Email','Class / Subject','Details',''].map((x,i)=><th className="px-5 py-3 font-semibold" key={i}>{x}</th>)}</tr></thead>
            <tbody>{visible.map(x=><tr key={x.id} className="border-t border-slate-100 hover:bg-slate-50/60">
              <td className="px-5 py-4 font-semibold text-slate-900">{x.name||x.studentName||x.studentEmail||'—'}</td>
              <td className="px-5 py-4 text-slate-600">{x.email||x.studentEmail||'—'}</td>
              <td className="px-5 py-4 text-slate-600">{x.class||x.subject||x.examType||'—'}</td>
              <td className="px-5 py-4 text-slate-600">{tab==='attendance'?<>{x.date||'—'} <span className={`ml-2 px-2 py-0.5 rounded-full text-xs font-semibold ${isPresent(x.status)?'bg-emerald-50 text-emerald-700':isAbsent(x.status)?'bg-rose-50 text-rose-700':'bg-amber-50 text-amber-700'}`}>{x.status||'—'}</span></>:x.date||x.status||x.marks||x.rollNo||'—'}</td>
              <td className="px-5 py-4">{canManage&&<div className="flex gap-1">
                <button title="Edit" onClick={()=>openEdit(x)} className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"><Pencil size={16}/></button>
                <button title="Delete" onClick={()=>remove(x.id)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><Trash2 size={16}/></button>
              </div>}</td>
            </tr>)}</tbody>
          </table></div>}
        </div>}
      </div>
    </main>

    {profileOpen&&<ProfileModal roleTitle={roleMeta[role].title} onClose={()=>setProfileOpen(false)} onLogout={logout}/>}
    {viewRec&&(()=>{const st=findStudent(viewRec.studentId);const DRow=({k,v}: {k: string; v?: ReactNode})=><div className="grid grid-cols-3 gap-3 py-2.5 border-b border-slate-100 last:border-0 text-sm"><div className="text-slate-500">{k}</div><div className="col-span-2 font-medium text-slate-900 break-words">{v||'—'}</div></div>;
      const fmt=(d?: string): string=>d?new Date(d).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}):'';
      return <div className="fixed inset-0 z-40 bg-slate-900/50 grid place-items-center p-4" onClick={()=>setViewRec(null)}><div className="surface w-full max-w-lg p-6 max-h-[90vh] overflow-auto" onClick={e=>e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-3"><div className="w-11 h-11 rounded-full bg-sky-50 text-sky-600 grid place-items-center font-bold text-lg">{(viewRec.name||'?')[0].toUpperCase()}</div><div><h2 className="font-bold text-xl leading-tight">{viewRec.name}</h2><div className="text-xs text-slate-500">{tab==='teachers'?'Teacher details':'Parent details'}</div></div></div>
          <button type="button" onClick={()=>setViewRec(null)}><X/></button>
        </div>
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mt-2 mb-1">{tab==='teachers'?'Teacher':'Parent'}</div>
        <DRow k="Name" v={viewRec.name}/><DRow k="Email" v={viewRec.email}/><DRow k="Phone No." v={viewRec.phoneNo}/>
        {tab==='teachers'
          ?<><DRow k="Subject" v={viewRec.subject}/><DRow k="Qualifications" v={viewRec.qualifications}/><DRow k="Experience" v={viewRec.experience}/></>
          :<DRow k="Student relation" v={viewRec.relation}/>}
        <DRow k="Login account" v={viewRec.uid?<span className="text-emerald-700">Active</span>:<span className="text-slate-500">No login (added without password)</span>}/>
        <DRow k="Added on" v={fmt(viewRec.createdAt)}/>{viewRec.updatedAt&&<DRow k="Last updated" v={fmt(viewRec.updatedAt)}/>}
        {tab==='parents'&&<>
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mt-5 mb-1">Student</div>
        {st?<><DRow k="Name" v={st.name}/><DRow k="Email" v={st.email}/><DRow k="Class" v={st.class}/><DRow k="Roll No." v={st.rollNo}/><DRow k="Phone No." v={st.phoneNo}/></>
          :<div className="text-sm text-amber-600 py-2">{viewRec.studentId?'Linked student not found. Edit this parent and select the student again.':'No student linked.'}</div>}
        </>}
        {canManage&&<div className="grid grid-cols-2 gap-2 mt-5">
          <button className="py-2.5 rounded-xl border border-slate-200 font-semibold text-sm hover:bg-slate-50" onClick={()=>{const r=viewRec;setViewRec(null);openEdit(r)}}>Edit</button>
          <button className="btn" onClick={()=>setViewRec(null)}>Close</button>
        </div>}
      </div></div>})()}
    {modal&&<div className="fixed inset-0 z-40 bg-slate-900/50 grid place-items-center p-4"><form onSubmit={save} className="surface w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-auto">
      <div className="flex justify-between items-center"><h2 className="font-bold text-xl capitalize">{editId?'Edit':'Add'} {addLabel}</h2><button type="button" onClick={()=>{setModal(false);setEditId(null)}}><X/></button></div>
      {(tab==='students'?['name','email','password','class','rollNo','phoneNo']:tab==='teachers'?['name','email','password','subject','qualifications','experience','phoneNo']:tab==='parents'?['name','email','password','studentId','relation','phoneNo']:tab==='attendance'?['studentName','studentEmail','parentEmail','class','date','status']:['studentName','studentEmail','parentEmail','class','subject','examType','marks','totalMarks']).map(k=>k==='studentId'
        ?<label key={k} className="block text-sm font-medium">Student
          <select className="field mt-1" required value={findStudent(form.studentId)?.id||''} onChange={e=>setForm({...form,studentId:e.target.value})}>
            <option value="" disabled>{studentOpts.length?'Select student…':'No students found — add students first'}</option>
            {[...studentOpts].sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''))).map(s=><option key={s.id} value={s.id}>{studentLabel(s)}</option>)}
          </select></label>
        :k==='relation'?(()=>{const sel=['Son','Daughter'].includes(form.relation||'')?form.relation:(form.relation||form._relOther)?'Others':'';
          return <div key={k}><label className="block text-sm font-medium">Student relation
            <select className="field mt-1" required value={sel} onChange={e=>{const v=e.target.value;setForm(v==='Others'?{...form,relation:'',_relOther:'1'}:{...form,relation:v,_relOther:''})}}>
              <option value="" disabled>Select relation…</option>
              <option value="Son">Son</option><option value="Daughter">Daughter</option><option value="Others">Others</option>
            </select></label>
            {sel==='Others'&&<input className="field mt-2" required placeholder="Specify relation (e.g. Nephew, Ward, Grandson)" value={form.relation||''} onChange={e=>setForm({...form,relation:e.target.value,_relOther:'1'})}/>}
          </div>})()
        :k==='phoneNo'?<label key={k} className="block text-sm font-medium">Phone No.{PHONE_REQ.includes(tab)?'':<span className="text-slate-400 font-normal"> (optional)</span>}
          <div className="relative mt-1"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm pointer-events-none">+91</span>
          <input className="field !pl-12" type="tel" inputMode="numeric" maxLength={10} pattern="\d{10}" title={PHONE_MSG} placeholder="10-digit mobile number" required={PHONE_REQ.includes(tab)}
            value={form.phoneNo||''} onChange={e=>setForm({...form,phoneNo:e.target.value.replace(/\D/g,'').slice(0,10)})}/></div>
          {form.phoneNo&&!isPhone10(form.phoneNo)&&<span className="text-xs text-rose-600">{10-String(form.phoneNo).length} more digit{10-String(form.phoneNo).length===1?'':'s'} needed</span>}
        </label>
        :k==='email'?<label key={k} className="block text-sm font-medium">Email
          <input className="field mt-1" type="email" required placeholder="name@gmail.com" pattern="[a-zA-Z0-9._%+\-]+@[gG][mM][aA][iI][lL]\.[cC][oO][mM]" title={EMAIL_MSG}
            value={form.email||''} onChange={e=>setForm({...form,email:e.target.value.replace(/\s/g,'')})}/>
          {form.email&&form.email.includes('@')&&!isGmail(form.email)&&<span className="text-xs text-rose-600">Only @gmail.com addresses are allowed</span>}
        </label>
        :<label key={k} className="block text-sm font-medium capitalize">{k.replace(/([A-Z])/g,' $1')}<input className="field mt-1" required={['name','email','password','studentName','studentEmail','date','status','marks'].includes(k)&&!(editId&&k==='password')} placeholder={editId&&k==='password'?'Leave blank to keep current password':undefined} minLength={k==='password'?6:undefined} type={k==='password'?'password':k==='date'?'date':k==='email'||k.endsWith('Email')?'email':'text'} value={form[k]||''} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}
      <button className="btn w-full" disabled={busy}>{busy?'Saving…':'Save record'}</button>
    </form></div>}
  </div></Guard>;
}
