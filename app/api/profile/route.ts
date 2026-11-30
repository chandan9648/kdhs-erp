import {NextResponse} from 'next/server';
import {requireUser,jsonError} from '@/lib/server-auth';
import {db} from '@/lib/firebase-admin';
import {isPhone10,normPhone,PHONE_MSG} from '@/lib/validate';

// Users may update only their own phone and address (name/email/role are admin-managed).
export async function PATCH(req: Request) {
  try {
    const user = await requireUser(req);
    const body = (await req.json()) as {phone?: unknown; address?: unknown};
    const data: {phone?: string; address?: string} = {};
    if (typeof body.phone === 'string') data.phone = body.phone.trim().slice(0, 20);
    if (typeof body.address === 'string') data.address = body.address.trim().slice(0, 300);
    if (data.phone) {
      if (!isPhone10(data.phone)) return NextResponse.json({message: PHONE_MSG}, {status: 400});
      data.phone = normPhone(data.phone);
    }
    if (!Object.keys(data).length) return NextResponse.json({message: 'Nothing to update'}, {status: 400});
    await db().collection('users').doc(user.uid).set({...data, updatedAt: new Date().toISOString()}, {merge: true});
    return NextResponse.json({success: true});
  } catch (e) { return jsonError(e); }
}
