import {auth} from './firebase';
export async function api(path,options={}){
 const user=auth.currentUser;if(!user)throw new Error('Please sign in again.');
 const token=await user.getIdToken();
 const res=await fetch('/api'+path,{...options,headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`,...options.headers},cache:'no-store'});
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw new Error(data.message||'Request failed');
 return data;
}
