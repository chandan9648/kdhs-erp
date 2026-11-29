import {NextResponse} from 'next/server';import {requireUser,jsonError} from '@/lib/server-auth';import {db,adminAuth} from '@/lib/firebase-admin';
const allowed=['students','teachers','parents'];
export async function GET(req,{params}){try{await requireUser(req,['admin']);const {collection}=await params;if(!allowed.includes(collection))return NextResponse.json({message:'Invalid collection'},{status:400});const s=await db().collection(collection).orderBy('createdAt','desc').get().catch(async()=>db().collection(collection).get());return NextResponse.json({items:s.docs.map(d=>({id:d.id,...d.data()}))})}catch(e){return jsonError(e)}}
export async function POST(req,{params}){try{const actor=await requireUser(req,['admin']);const {collection}=await params;if(!allowed.includes(collection))return NextResponse.json({message:'Invalid collection'},{status:400});const body=await req.json();if(!body.name||!body.email)return NextResponse.json({message:'Name and email are required'},{status:400});
 let uid=body.uid;
 if(collection==='students'||collection==='teachers'||collection==='parents'){
  if(body.password){const u=await adminAuth().createUser({email:body.email,password:body.password,displayName:body.name});uid=u.uid;await db().collection('users').doc(uid).set({name:body.name,email:body.email,role:collection==='students'?'student':collection==='teachers'?'teacher':'parent',status:'active',createdAt:new Date().toISOString()})}
 }
 const {password,...record}=body;const ref=await db().collection(collection).add({...record,uid:uid||null,createdAt:new Date().toISOString(),createdBy:actor.uid});
 return NextResponse.json({success:true,id:ref.id,uid:uid||null},{status:201});
 }catch(e){return jsonError(e)}}
