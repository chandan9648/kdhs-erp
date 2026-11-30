'use client';
import {useMemo,useState,type ReactNode} from 'react';
import {Chart as ChartJS,CategoryScale,LinearScale,PointElement,LineElement,BarElement,ArcElement,Tooltip,Legend,Filler} from 'chart.js';
import {Line,Bar,Doughnut} from 'react-chartjs-2';
import {useTheme} from './Theme';
import {GraduationCap,Users,UsersRound,UserCheck,Award,ClipboardCheck,Plus,ChevronRight,AlertTriangle,Trophy,UserX,Clock,TrendingUp,School,type LucideIcon} from 'lucide-react';
import type {DashboardStats,MarksRecord,AttendanceRecord,Student} from '@/lib/types';
import {PulseValue} from './Loader';

ChartJS.register(CategoryScale,LinearScale,PointElement,LineElement,BarElement,ArcElement,Tooltip,Legend,Filler);
ChartJS.defaults.font.family='inherit';
ChartJS.defaults.color='#64748b';

const C={blue:'#2563eb',green:'#10b981',rose:'#f43f5e',amber:'#f59e0b',violet:'#8b5cf6',sky:'#0ea5e9',slate:'#e2e8f0',indigo:'#6366f1',teal:'#14b8a6'};
const PALETTE=[C.blue,C.green,C.amber,C.violet,C.sky,C.rose,C.teal,C.indigo];
const ymd=(d: Date): string=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const isP=(s?: string): boolean=>String(s||'').toLowerCase().startsWith('p');
const isA=(s?: string): boolean=>String(s||'').toLowerCase().startsWith('a');
const pct=(m: unknown,t: unknown): number|null=>{const a=Number(m),b=Number(t);return b>0&&!isNaN(a)?(a/b)*100:null};
const grade=(p: number): string=>p>=90?'A+':p>=75?'A':p>=60?'B':p>=45?'C':p>=33?'D':'F';

const baseOpts={responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{backgroundColor:'#0f172a',padding:10,cornerRadius:8,titleFont:{weight:600}}}};

interface PanelProps {title: string; icon?: LucideIcon; iconCls?: string; right?: ReactNode; children: ReactNode; className?: string}
function Panel({title,icon:Icon,iconCls='text-blue-600',right,children,className=''}: PanelProps){
  return <div className={`surface p-5 ${className}`}>
    <div className="flex items-center justify-between gap-3 mb-4">
      <div className="flex items-center gap-2 font-bold text-slate-900">{Icon&&<Icon size={17} className={iconCls}/>}{title}</div>{right}
    </div>
    {children}
  </div>;
}
// while loading: chart placeholder; otherwise the empty-state text
const Empty=({text,busy}: {text: string; busy?: boolean})=>busy
  ?<div className="h-full min-h-[160px] flex items-end gap-2 px-2 pb-2" role="status" aria-label="Loading chart">{[45,70,35,85,55,65,40].map((h,i)=><div key={i} className="flex-1 rounded-t-lg bg-slate-200" style={{height:`${h}%`}}/>)}</div>
  :<div className="h-full min-h-[160px] grid place-items-center text-sm text-slate-400">{text}</div>;

interface Props {stats: DashboardStats; busy: boolean; name: string; onNavigate: (tab: string, openAdd?: boolean) => void}
export default function AdminDashboard({stats,busy,name,onNavigate}: Props){
  const [range,setRange]=useState(14);
  const {dark}=useTheme();
  // theme-aware chart colours
  ChartJS.defaults.color=dark?'#8b9ab0':'#64748b';
  const grid={color:dark?'#1f2a40':'#f1f5f9'};
  const empty=dark?'#24314a':C.slate;
  const {students,teachers,parents,attendance:att,marks}=stats;
  const t=ymd(new Date());

  const d=useMemo(()=>{
    const stuById: Record<string,Student>=Object.fromEntries(students.map(s=>[s.id,s]));
    const stuByEmail: Record<string,Student>=Object.fromEntries(students.map(s=>[s.email,s]));
    const stuOf=(r: Partial<AttendanceRecord|MarksRecord>): Student|undefined=>stuById[r.studentId||'']||stuByEmail[r.studentEmail||''];

    // today
    const todays=att.filter(a=>a.date===t);
    const pT=todays.filter(a=>isP(a.status)).length,aT=todays.filter(a=>isA(a.status)).length,lT=todays.length-pT-aT;
    const notMarked=Math.max(students.length-todays.length,0);
    const todayRate=pT+aT?Math.round(pT/(pT+aT)*100):null;

    // trend (30 days, sliced later)
    const trend=[...Array(30)].map((_,i)=>{const day=new Date();day.setDate(day.getDate()-(29-i));const k=ymd(day);const rows=att.filter(a=>a.date===k);
      const p=rows.filter(r=>isP(r.status)).length,a=rows.filter(r=>isA(r.status)).length;
      return {label:day.toLocaleDateString('en-IN',{day:'numeric',month:'short'}),p,a,rate:p+a?Math.round(p/(p+a)*100):null}});

    // classes
    const classes=[...new Set(students.map(s=>s.class||'—'))].sort((a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true}));
    const perClass=classes.map(c=>students.filter(s=>(s.class||'—')===c).length);
    const since=new Date();since.setDate(since.getDate()-30);const sinceK=ymd(since);
    const recent=att.filter(a=>a.date>=sinceK);
    const classRate=classes.map(c=>{const rows=recent.filter(r=>((stuOf(r)?.class)||r.class||'—')===c);const p=rows.filter(r=>isP(r.status)).length,a=rows.filter(r=>isA(r.status)).length;return p+a?Math.round(p/(p+a)*100):null});

    // marks
    const scored=marks.map(m=>({...m,p:pct(m.marks,m.totalMarks)})).filter((m): m is MarksRecord&{p: number}=>m.p!==null);
    const avg=scored.length?Math.round(scored.reduce((s,m)=>s+m.p,0)/scored.length):null;
    const subjects=[...new Set(scored.map(m=>m.subject||'Other'))];
    const subjAvg=subjects.map(s=>{const r=scored.filter(m=>(m.subject||'Other')===s);return Math.round(r.reduce((x,m)=>x+m.p,0)/r.length)});
    const grades=['A+','A','B','C','D','F'];const gradeCount=grades.map(g=>scored.filter(m=>grade(m.p)===g).length);
    const byStudent: Record<string,{name?: string; cls?: string; sum: number; n: number}>={};scored.forEach(m=>{const k=m.studentId||m.studentEmail||m.studentName;if(!k)return;(byStudent[k]??={name:m.studentName||stuOf(m)?.name||m.studentEmail,cls:m.class||stuOf(m)?.class,sum:0,n:0});byStudent[k].sum+=m.p;byStudent[k].n++});
    const top=Object.values(byStudent).map(s=>({...s,avg:Math.round(s.sum/s.n)})).sort((a,b)=>b.avg-a.avg).slice(0,5);

    // lists
    const absentToday=todays.filter(a=>isA(a.status)).map(a=>({...a,stu:stuOf(a)}));
    const recentPeople=[...students.map(x=>({...x,kind:'Student'})),...teachers.map(x=>({...x,kind:'Teacher'})),...parents.map(x=>({...x,kind:'Parent'}))]
      .filter(x=>x.createdAt).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).slice(0,6);

    // data health
    const keysOf=(s: Partial<Student>&{id?: string}): string[]=>[s.id,s.uid,s.email,s.rollNo].filter(Boolean).map(String);
    const linked=new Set(parents.map(p=>String(p.studentId||'').trim()).filter(Boolean));
    const noParent=students.filter(s=>!keysOf(s).some(k=>linked.has(k))).length;
    const brokenParents=parents.filter(p=>!p.studentId||!students.some(s=>keysOf(s).includes(String(p.studentId).trim()))).length;
    const noClass=students.filter(s=>!s.class).length;

    return {pT,aT,lT,notMarked,todayRate,trend,classes,perClass,classRate,avg,subjects,subjAvg,grades,gradeCount,top,absentToday,recentPeople,noParent,brokenParents,noClass,subjectsTaught:new Set(teachers.map(x=>x.subject).filter(Boolean)).size};
  },[students,teachers,parents,att,marks,t]);

  const hour=new Date().getHours();
  const greet=hour<12?'Good morning':hour<17?'Good afternoon':'Good evening';
  const tr=d.trend.slice(-range);
  const v=(x: ReactNode): ReactNode=>busy?<PulseValue/>:x;

  const kpis=[
    {icon:GraduationCap,bg:'from-blue-500 to-blue-600',label:'Students',value:students.length,sub:`${d.classes.length} classes`,go:'students'},
    {icon:Users,bg:'from-emerald-500 to-emerald-600',label:'Teachers',value:teachers.length,sub:`${d.subjectsTaught} subjects`,go:'teachers'},
    {icon:UsersRound,bg:'from-sky-500 to-sky-600',label:'Parents',value:parents.length,sub:`${students.length-d.noParent} students linked`,go:'parents'},
    {icon:UserCheck,bg:'from-violet-500 to-violet-600',label:"Today's attendance",value:d.todayRate===null?'—':`${d.todayRate}%`,sub:`${d.pT} present · ${d.aT} absent`,go:'attendance'},
    {icon:Award,bg:'from-amber-500 to-amber-600',label:'Average score',value:d.avg===null?'—':`${d.avg}%`,sub:`${marks.length} results`,go:'marks'},
    {icon:School,bg:'from-rose-500 to-rose-600',label:'Student : Teacher',value:teachers.length?`${Math.round(students.length/teachers.length)} : 1`:'—',sub:'ratio',go:'teachers'},
  ];

  // key: remount charts so they pick up the new theme colours
  return <div key={dark?"dark":"light"} className="space-y-5">
    {/* Hero */}
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#14264d] via-[#1e3a8a] to-[#2563eb] text-white p-6 lg:p-8">
      <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-white/5"/><div className="absolute right-24 -bottom-20 w-56 h-56 rounded-full bg-white/5"/>
      <div className="relative flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="text-blue-200 text-sm font-medium">{new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</div>
          <h2 className="text-2xl lg:text-3xl font-extrabold mt-1">{greet}, {name} 👋</h2>
          <p className="text-blue-100 mt-2 max-w-xl text-sm leading-6">
            {busy?<span className="inline-block h-4 w-72 max-w-full rounded-full bg-white/20 align-middle"/>:students.length
              ?<>Attendance has been marked for <b className="text-white">{students.length-d.notMarked} of {students.length}</b> students today{d.todayRate!==null&&<> with <b className="text-white">{d.todayRate}%</b> present</>}.{d.notMarked>0&&<> <b className="text-amber-300">{d.notMarked}</b> still to be marked.</>}</>
              :'Start by adding students, teachers and parents.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[['students','Add student'],['teachers','Add teacher'],['parents','Add parent']].map(([k,l])=><button key={k} onClick={()=>onNavigate(k,true)} className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur text-sm font-semibold border border-white/15"><Plus size={15}/>{l}</button>)}
          <button onClick={()=>onNavigate('attendance')} className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-blue-700 hover:bg-blue-50 text-sm font-bold"><ClipboardCheck size={15}/>Take attendance</button>
        </div>
      </div>
    </div>

    {/* KPIs */}
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
      {kpis.map(k=><button key={k.label} onClick={()=>onNavigate(k.go)} className="surface p-4 text-left group hover:shadow-md hover:-translate-y-0.5 transition">
        <div className="flex items-center justify-between"><div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${k.bg} text-white grid place-items-center shadow-sm`}><k.icon size={18}/></div><ChevronRight size={15} className="text-slate-300 group-hover:text-blue-500"/></div>
        <div className="text-2xl font-extrabold text-slate-900 mt-4">{v(k.value)}</div>
        <div className="text-[11px] font-semibold tracking-wider uppercase text-slate-500 mt-0.5">{k.label}</div>
        <div className="text-xs text-slate-400 mt-1 truncate">{busy?<span className="inline-block h-3 w-20 rounded-full bg-slate-100 align-middle"/>:k.sub}</div>
      </button>)}
    </div>

    {/* Trend + today */}
    <div className="grid gap-4 xl:grid-cols-3">
      <Panel className="xl:col-span-2" title="Attendance trend" icon={TrendingUp}
        right={<div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs font-semibold">{[7,14,30].map(n=><button key={n} onClick={()=>setRange(n)} className={`px-2.5 py-1 rounded-md ${range===n?'bg-white shadow-sm text-blue-700':'text-slate-500'}`}>{n}D</button>)}</div>}>
        <div className="h-72">
          {busy?<Empty busy text=""/>:<Line data={{labels:tr.map(x=>x.label),datasets:[
            {label:'Present',data:tr.map(x=>x.p),borderColor:C.blue,backgroundColor:'rgba(37,99,235,.12)',fill:true,tension:.35,pointRadius:range>14?0:3,pointHoverRadius:5,borderWidth:2.5},
            {label:'Absent',data:tr.map(x=>x.a),borderColor:C.rose,backgroundColor:'rgba(244,63,94,.08)',fill:true,tension:.35,pointRadius:range>14?0:3,pointHoverRadius:5,borderWidth:2.5},
          ]}} options={{...baseOpts,interaction:{mode:'index',intersect:false},plugins:{...baseOpts.plugins,legend:{display:true,position:'top',align:'end',labels:{usePointStyle:true,boxWidth:8}},
            tooltip:{...baseOpts.plugins.tooltip,callbacks:{footer:items=>{const r=tr[items[0].dataIndex].rate;return r===null?'':`Attendance rate: ${r}%`}}}},
            scales:{x:{grid:{display:false},ticks:{maxRotation:0,autoSkip:true,maxTicksLimit:10}},y:{beginAtZero:true,ticks:{precision:0},grid}}}}/>}
        </div>
      </Panel>
      <Panel title="Today's attendance" icon={UserCheck} iconCls="text-violet-600">
        <div className="relative h-56">
          {students.length?<Doughnut data={{labels:['Present','Absent','Late','Not marked'],datasets:[{data:[d.pT,d.aT,d.lT,d.notMarked],backgroundColor:[C.green,C.rose,C.amber,empty],borderWidth:0,hoverOffset:6}]}}
            options={{...baseOpts,cutout:'72%'}}/>:<Empty busy={busy} text="No students yet"/>}
          {students.length>0&&<div className="absolute inset-0 grid place-items-center pointer-events-none"><div className="text-center"><div className="text-3xl font-extrabold text-slate-900">{d.todayRate===null?'—':`${d.todayRate}%`}</div><div className="text-xs text-slate-500">present</div></div></div>}
        </div>
        <div className="grid grid-cols-2 gap-2 mt-4 text-sm">
          {[['Present',d.pT,C.green],['Absent',d.aT,C.rose],['Late',d.lT,C.amber],['Not marked',d.notMarked,'#94a3b8']].map(([l,n,c])=><div key={l} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"><span className="flex items-center gap-2 text-slate-600"><span className="w-2.5 h-2.5 rounded-full" style={{background:c}}/>{l}</span><b className="text-slate-900">{n}</b></div>)}
        </div>
      </Panel>
    </div>

    {/* Classes */}
    <div className="grid gap-4 xl:grid-cols-2">
      <Panel title="Students per class" icon={GraduationCap}>
        <div className="h-64">{d.classes.length?<Bar data={{labels:d.classes.map(c=>c==='—'?'No class':`Class ${c}`),datasets:[{label:'Students',data:d.perClass,backgroundColor:d.classes.map((_,i)=>PALETTE[i%PALETTE.length]),borderRadius:8,maxBarThickness:42}]}}
          options={{...baseOpts,scales:{x:{grid:{display:false}},y:{beginAtZero:true,ticks:{precision:0},grid}}}}/>:<Empty busy={busy} text="No students yet"/>}</div>
      </Panel>
      <Panel title="Class-wise attendance (last 30 days)" icon={ClipboardCheck} iconCls="text-emerald-600">
        <div className="h-64">{d.classRate.some(x=>x!==null)?<Bar data={{labels:d.classes.map(c=>c==='—'?'No class':`Class ${c}`),datasets:[{label:'Attendance %',data:d.classRate.map(x=>x??0),backgroundColor:d.classRate.map(x=>x===null?empty:x>=85?C.green:x>=70?C.amber:C.rose),borderRadius:8,maxBarThickness:28}]}}
          options={{...baseOpts,indexAxis:'y',plugins:{...baseOpts.plugins,tooltip:{...baseOpts.plugins.tooltip,callbacks:{label:c=>d.classRate[c.dataIndex]===null?' No records':` ${c.raw}% present`}}},scales:{x:{min:0,max:100,ticks:{callback:x=>x+'%'},grid},y:{grid:{display:false}}}}}/>:<Empty busy={busy} text="No attendance in the last 30 days"/>}</div>
      </Panel>
    </div>

    {/* Results */}
    <div className="grid gap-4 xl:grid-cols-3">
      <Panel className="xl:col-span-2" title="Subject-wise average score" icon={Award} iconCls="text-amber-600">
        <div className="h-64">{d.subjects.length?<Bar data={{labels:d.subjects,datasets:[{label:'Average %',data:d.subjAvg,backgroundColor:d.subjects.map((_,i)=>PALETTE[(i+2)%PALETTE.length]),borderRadius:8,maxBarThickness:42}]}}
          options={{...baseOpts,plugins:{...baseOpts.plugins,tooltip:{...baseOpts.plugins.tooltip,callbacks:{label:c=>` ${c.raw}% average`}}},scales:{x:{grid:{display:false}},y:{min:0,max:100,ticks:{callback:x=>x+'%'},grid}}}}/>:<Empty busy={busy} text="No results yet"/>}</div>
      </Panel>
      <Panel title="Grade distribution" icon={Trophy} iconCls="text-violet-600">
        <div className="h-64">{d.gradeCount.some(Boolean)?<Doughnut data={{labels:d.grades,datasets:[{data:d.gradeCount,backgroundColor:[C.green,C.teal,C.blue,C.amber,'#fb923c',C.rose],borderWidth:0,hoverOffset:6}]}}
          options={{...baseOpts,cutout:'60%',plugins:{...baseOpts.plugins,legend:{display:true,position:'bottom',labels:{usePointStyle:true,boxWidth:8,padding:12}}}}}/>:<Empty busy={busy} text="No results yet"/>}</div>
      </Panel>
    </div>

    {/* Lists */}
    <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-4">
      <Panel title="Absent today" icon={UserX} iconCls="text-rose-600" right={<span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700">{d.absentToday.length}</span>}>
        {!d.absentToday.length?<div className="text-sm text-slate-400 py-6 text-center">No absentees today 🎉</div>
        :<ul className="space-y-2 max-h-64 overflow-auto">{d.absentToday.map(a=><li key={a.id} className="flex items-center gap-3"><div className="w-8 h-8 rounded-full bg-rose-50 text-rose-600 grid place-items-center text-xs font-bold">{(a.stu?.name||a.studentName||'?')[0].toUpperCase()}</div><div className="min-w-0"><div className="text-sm font-semibold text-slate-800 truncate">{a.stu?.name||a.studentName}</div><div className="text-xs text-slate-500">Class {a.stu?.class||a.class||'—'}{(a.stu?.rollNo||a.rollNo)?` · Roll ${a.stu?.rollNo||a.rollNo}`:''}</div></div></li>)}</ul>}
      </Panel>
      <Panel title="Top performers" icon={Trophy} iconCls="text-amber-500">
        {!d.top.length?<div className="text-sm text-slate-400 py-6 text-center">No results yet</div>
        :<ul className="space-y-2.5">{d.top.map((s,i)=><li key={i} className="flex items-center gap-3"><div className={`w-8 h-8 rounded-full grid place-items-center text-xs font-bold ${i===0?'bg-amber-100 text-amber-700':i===1?'bg-slate-200 text-slate-700':i===2?'bg-orange-100 text-orange-700':'bg-slate-100 text-slate-500'}`}>{i+1}</div><div className="min-w-0 flex-1"><div className="text-sm font-semibold text-slate-800 truncate">{s.name}</div><div className="text-xs text-slate-500">{s.cls?`Class ${s.cls} · `:''}{s.n} result{s.n>1?'s':''}</div></div><b className="text-sm text-emerald-700">{s.avg}%</b></li>)}</ul>}
      </Panel>
      <Panel title="Recently added" icon={Clock} iconCls="text-sky-600">
        {!d.recentPeople.length?<div className="text-sm text-slate-400 py-6 text-center">Nothing yet</div>
        :<ul className="space-y-2.5">{d.recentPeople.map(p=><li key={p.kind+p.id} className="flex items-center gap-3"><div className="w-8 h-8 rounded-full bg-sky-50 text-sky-700 grid place-items-center text-xs font-bold">{(p.name||'?')[0].toUpperCase()}</div><div className="min-w-0 flex-1"><div className="text-sm font-semibold text-slate-800 truncate">{p.name}</div><div className="text-xs text-slate-500">{new Date(p.createdAt||'').toLocaleDateString('en-IN',{day:'numeric',month:'short'})}</div></div><span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${p.kind==='Student'?'bg-blue-50 text-blue-700':p.kind==='Teacher'?'bg-emerald-50 text-emerald-700':'bg-sky-50 text-sky-700'}`}>{p.kind}</span></li>)}</ul>}
      </Panel>
      <Panel title="Needs attention" icon={AlertTriangle} iconCls="text-amber-500">
        <ul className="space-y-2 text-sm">
          {([[d.notMarked,'students not marked today','attendance'],[d.noParent,'students without a linked parent','parents'],[d.brokenParents,'parents not linked to a valid student','parents'],[d.noClass,'students without a class','students']] as Array<[number,string,string]>).map(([n,l,go])=>
            <li key={l}><button onClick={()=>onNavigate(go)} className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left ${n?'bg-amber-50 hover:bg-amber-100 text-amber-900':'bg-emerald-50 text-emerald-800'}`}><span><b>{n}</b> {l}</span>{n?<ChevronRight size={15}/>:<span>✓</span>}</button></li>)}
        </ul>
      </Panel>
    </div>
  </div>;
}
