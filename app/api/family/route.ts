import {NextResponse} from 'next/server';
import {requireUser,jsonError} from '@/lib/server-auth';
import {childrenOf,selfStudent} from '@/lib/family';

// Parent: their linked children's profiles. Student: their own profile.
export async function GET(req: Request) {
  try {
    const user = await requireUser(req, ['parent', 'student']);
    if (user.role === 'parent') return NextResponse.json({children: await childrenOf(user)});
    const me = await selfStudent(user);
    return NextResponse.json({children: me ? [me] : []});
  } catch (e) { return jsonError(e); }
}
