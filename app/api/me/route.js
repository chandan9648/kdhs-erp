import {NextResponse} from 'next/server';import {requireUser,jsonError} from '@/lib/server-auth';
export async function GET(req){try{return NextResponse.json({success:true,user:await requireUser(req)})}catch(e){return jsonError(e)}}
