'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {EmailAuthProvider,reauthenticateWithCredential,updatePassword} from 'firebase/auth';
import {auth} from '@/lib/firebase';
import {api} from '@/lib/api';
import {useAuth} from './AuthProvider';
import {X,KeyRound,UserRound,LogOut,type LucideIcon} from 'lucide-react';
import {errCode,errMsg} from '@/lib/types';

type Msg = {type?: 'ok' | 'err'; text?: string};
type Tab = 'details' | 'password';
interface Props { onClose: () => void; roleTitle: string; onLogout: () => void }

// "My profile": view account details, update phone/address, change password. Available to every role.
export default function ProfileModal({onClose,roleTitle,onLogout}: Props){
  const {profile,refreshProfile}=useAuth();
  const [tab,setTab]=useState<Tab>('details');
  const [info,setInfo]=useState({phone:profile?.phone||'',address:profile?.address||''});
  const [pw,setPw]=useState({current:'',next:'',confirm:''});
  const [msg,setMsg]=useState<Msg>({}),[busy,setBusy]=useState(false);
  useEffect(()=>{const k=(e: KeyboardEvent)=>e.key==='Escape'&&onClose();window.addEventListener('keydown',k);return ()=>window.removeEventListener('keydown',k)},[onClose]);

  async function saveInfo(e: FormEvent){
    e.preventDefault();setBusy(true);setMsg({});
    try{await api('/profile',{method:'PATCH',body:JSON.stringify(info)});await refreshProfile();setMsg({type:'ok',text:'Profile updated.'})}
    catch(e){setMsg({type:'err',text:errMsg(e)})}finally{setBusy(false)}
  }
  async function changePw(e: FormEvent){
    e.preventDefault();setMsg({});
    if(pw.next.length<6)return setMsg({type:'err',text:'New password must be at least 6 characters.'});
    if(pw.next!==pw.confirm)return setMsg({type:'err',text:'New passwords do not match.'});
    if(pw.next===pw.current)return setMsg({type:'err',text:'New password must be different from the current one.'});
    setBusy(true);
    try{
      const u=auth.currentUser;
      if(!u||!u.email)throw new Error('Please sign in again.');
      await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,pw.current));
      await updatePassword(u,pw.next);
      setPw({current:'',next:'',confirm:''});setMsg({type:'ok',text:'Password changed successfully.'});
    }catch(e){
      const c=errCode(e);
      setMsg({type:'err',text:c==='auth/invalid-credential'||c==='auth/wrong-password'?'Current password is incorrect.':c==='auth/too-many-requests'?'Too many attempts. Try again later.':errMsg(e).replace('Firebase: ','')});
    }finally{setBusy(false)}
  }

  const Row=({k,v}: {k: string; v?: string})=><div className="flex justify-between gap-4 py-2.5 border-b border-slate-100 text-sm"><span className="text-slate-500">{k}</span><span className="font-medium text-slate-900 text-right break-all">{v||'—'}</span></div>;
  return <div className="fixed inset-0 z-50 bg-slate-900/50 grid place-items-center p-4" onClick={onClose}>
    <div className="surface w-full max-w-md p-6 max-h-[90vh] overflow-auto" onClick={e=>e.stopPropagation()}>
      <div className="flex justify-between items-start">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-700 grid place-items-center text-xl font-bold">{(profile?.name||'U')[0].toUpperCase()}</div>
          <div><div className="font-bold text-lg text-slate-900">{profile?.name}</div><div className="text-xs text-slate-500">{roleTitle} · {profile?.email}</div></div>
        </div>
        <button onClick={onClose} aria-label="Close"><X/></button>
      </div>
      <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50 text-sm font-semibold mt-5">
        {([['details','Details',UserRound],['password','Password',KeyRound]] as Array<[Tab,string,LucideIcon]>).map(([k,l,I])=><button key={k} onClick={()=>{setTab(k);setMsg({})}} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg ${tab===k?'bg-white shadow-sm text-blue-700':'text-slate-500'}`}><I size={15}/>{l}</button>)}
      </div>
      {msg.text&&<div className={`mt-4 text-sm rounded-lg p-3 ${msg.type==='ok'?'bg-emerald-50 text-emerald-700':'bg-rose-50 text-rose-600'}`}>{msg.text}</div>}
      {tab==='details'
        ?<form onSubmit={saveInfo} className="mt-4 space-y-4">
          <div><Row k="Name" v={profile?.name}/><Row k="Email" v={profile?.email}/><Row k="Role" v={roleTitle}/><Row k="Status" v={profile?.status||'active'}/></div>
          <label className="block text-sm font-medium">Phone<input className="field mt-1" type="tel" inputMode="numeric" maxLength={10} pattern="\d{10}" title="Phone number must be exactly 10 digits" value={info.phone} onChange={e=>setInfo({...info,phone:e.target.value.replace(/\D/g,'').slice(0,10)})} placeholder="10-digit mobile number"/></label>
          <label className="block text-sm font-medium">Address<textarea className="field mt-1" rows={2} value={info.address} onChange={e=>setInfo({...info,address:e.target.value})} placeholder="Your address"/></label>
          <button className="btn w-full" disabled={busy}>{busy?'Saving…':'Save changes'}</button>
          <p className="text-xs text-slate-400 text-center">Name and email can only be changed by the school administrator.</p>
        </form>
        :<form onSubmit={changePw} className="mt-4 space-y-4">
          <label className="block text-sm font-medium">Current password<input className="field mt-1" type="password" required value={pw.current} onChange={e=>setPw({...pw,current:e.target.value})} autoComplete="current-password"/></label>
          <label className="block text-sm font-medium">New password<input className="field mt-1" type="password" required minLength={6} value={pw.next} onChange={e=>setPw({...pw,next:e.target.value})} autoComplete="new-password"/></label>
          <label className="block text-sm font-medium">Confirm new password<input className="field mt-1" type="password" required minLength={6} value={pw.confirm} onChange={e=>setPw({...pw,confirm:e.target.value})} autoComplete="new-password"/></label>
          <button className="btn w-full" disabled={busy}>{busy?'Updating…':'Change password'}</button>
        </form>}
      <button onClick={onLogout} className="mt-5 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-rose-600 hover:bg-rose-50"><LogOut size={16}/>Sign out</button>
    </div>
  </div>;
}
