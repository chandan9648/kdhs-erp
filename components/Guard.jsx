'use client';
import {useAuth} from './AuthProvider';
import {useRouter} from 'next/navigation';
import {useEffect} from 'react';
export default function Guard({children,roles}){
 const {user,profile,loading}=useAuth(),router=useRouter();
 useEffect(()=>{if(!loading){if(!user)router.replace('/login');else if(profile&&roles&&!roles.includes(profile.role))router.replace('/')}} ,[loading,user,profile,roles,router]);
 if(loading||!user||!profile)return <div className="min-h-screen grid place-items-center text-slate-500">Loading your school workspace…</div>;
 if(roles&&!roles.includes(profile.role))return null;
 return children;
}
