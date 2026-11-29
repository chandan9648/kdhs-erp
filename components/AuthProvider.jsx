'use client';
import {createContext,useContext,useEffect,useState} from 'react';
import {onAuthStateChanged,signOut} from 'firebase/auth';
import {auth} from '@/lib/firebase';
const C=createContext(null);
export function AuthProvider({children}){
 const [user,setUser]=useState(null),[profile,setProfile]=useState(null),[loading,setLoading]=useState(true);
 useEffect(()=>onAuthStateChanged(auth,async u=>{
  setUser(u);
  if(u){try{const token=await u.getIdToken();const r=await fetch('/api/me',{headers:{Authorization:`Bearer ${token}`},cache:'no-store'});const d=await r.json();setProfile(d.user||null)}catch{setProfile(null)}}else setProfile(null);
  setLoading(false);
 }),[]);
 const logout=()=>signOut(auth);
 return <C.Provider value={{user,profile,loading,logout,refreshProfile:async()=>{if(auth.currentUser){const t=await auth.currentUser.getIdToken(true);const r=await fetch('/api/me',{headers:{Authorization:`Bearer ${t}`}});const d=await r.json();setProfile(d.user||null)}}}}>{children}</C.Provider>
}
export const useAuth=()=>useContext(C);
