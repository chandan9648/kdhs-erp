import {NextResponse} from 'next/server';
import type {UpdateRequest} from 'firebase-admin/auth';
import {requireUser,jsonError} from '@/lib/server-auth';
import {db,adminAuth} from '@/lib/firebase-admin';
import {validatePerson} from '@/lib/validate';
import {pick,isPeople,PHONE_REQUIRED} from '@/lib/people';
import {errCode,type PeopleCollection,type Person,type Role} from '@/lib/types';

type Ctx = {params: Promise<{collection: string; id: string}>};
// Admin manages everyone; teachers may manage students only.
const rolesFor = (c: PeopleCollection): Role[] => (c === 'students' ? ['admin', 'teacher'] : ['admin']);
const invalid = () => NextResponse.json({message: 'Invalid collection'}, {status: 400});

export async function PATCH(req: Request, {params}: Ctx) {
  try {
    const {collection, id} = await params;
    if (!isPeople(collection)) return invalid();
    await requireUser(req, rolesFor(collection));
    const ref = db().collection(collection).doc(id);
    const snap = await ref.get();
    if (!snap.exists) return NextResponse.json({message: 'Record not found'}, {status: 404});
    const body = (await req.json()) as Record<string, unknown>;
    const password = body.password ? String(body.password) : '';
    const v = validatePerson(body, {partial: true, requirePhone: PHONE_REQUIRED(collection)});
    if (v) return NextResponse.json({message: v}, {status: 400});
    const data = pick(collection, body); // only known fields; email lower-cased, phone normalised
    if (collection === 'parents' && data.studentId !== undefined && !data.studentId) return NextResponse.json({message: 'Please select the student'}, {status: 400});
    if (password && password.length < 6) return NextResponse.json({message: 'Password must be at least 6 characters'}, {status: 400});
    const old = snap.data() as Omit<Person, 'id'>;
    if (data.email && data.email !== old.email) {
      const dup = await db().collection(collection).where('email', '==', data.email).limit(1).get();
      if (!dup.empty && dup.docs[0].id !== id) return NextResponse.json({message: 'A record with this email already exists'}, {status: 409});
    }
    // keep the login account in sync
    if (old.uid) {
      const authUpd: UpdateRequest = {};
      if (data.email && data.email !== old.email) authUpd.email = data.email;
      if (data.name && data.name !== old.name) authUpd.displayName = data.name;
      if (password) authUpd.password = password;
      if (Object.keys(authUpd).length) {
        try { await adminAuth().updateUser(old.uid, authUpd); }
        catch (e) {
          if (errCode(e) === 'auth/email-already-exists') return NextResponse.json({message: 'A login account with this email already exists'}, {status: 409});
          throw e;
        }
      }
      const u: {name?: string; email?: string} = {};
      if (data.name) u.name = data.name;
      if (data.email) u.email = data.email;
      if (Object.keys(u).length) await db().collection('users').doc(old.uid).set(u, {merge: true});
    }
    await ref.set({...data, updatedAt: new Date().toISOString()}, {merge: true});
    return NextResponse.json({success: true});
  } catch (e) { return jsonError(e); }
}

export async function DELETE(req: Request, {params}: Ctx) {
  try {
    const {collection, id} = await params;
    if (!isPeople(collection)) return invalid();
    await requireUser(req, rolesFor(collection));
    const ref = db().collection(collection).doc(id);
    const snap = await ref.get();
    if (!snap.exists) return NextResponse.json({message: 'Record not found'}, {status: 404});
    const {uid} = snap.data() as Pick<Person, 'uid'>;
    // also remove the login account so the deleted person can no longer sign in
    if (uid) {
      await adminAuth().deleteUser(uid).catch((e: unknown) => { if (errCode(e) !== 'auth/user-not-found') throw e; });
      await db().collection('users').doc(uid).delete();
    }
    await ref.delete();
    return NextResponse.json({success: true});
  } catch (e) { return jsonError(e); }
}
