import {NextResponse} from 'next/server';
import {requireUser,jsonError} from '@/lib/server-auth';

// The signed-in user's profile (role decides which dashboard opens).
export async function GET(req: Request) {
  try { return NextResponse.json({success: true, user: await requireUser(req)}); }
  catch (e) { return jsonError(e); }
}
