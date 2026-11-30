import {NextResponse} from 'next/server';
import {requireUser,jsonError} from '@/lib/server-auth';
import {db,adminAuth} from '@/lib/firebase-admin';
import {validatePerson} from '@/lib/validate';
import {pick,isPeople,PHONE_REQUIRED} from '@/lib/people';
import {errCode,type PeopleCollection,type Role} from '@/lib/types';

type Ctx = {params: Promise<{collection: string}>};
// Admin manages everyone; teachers may manage students only.
const rolesFor = (c: PeopleCollection): Role[] => (c === 'students' ? ['admin', 'teacher'] : ['admin']);
const roleOf = (c: PeopleCollection): Role => (c === 'students' ? 'student' : c === 'teachers' ? 'teacher' : 'parent');
const invalid = () => NextResponse.json({message: 'Invalid collection'}, {status: 400});

export async function GET(req: Request, {params}: Ctx) {
  try {
    const {collection} = await params;
    if (!isPeople(collection)) return invalid();
    await requireUser(req, rolesFor(collection));
    const s = await db().collection(collection).orderBy('createdAt', 'desc').get().catch(() => db().collection(collection).get());
    return NextResponse.json({items: s.docs.map(d => { const {password: _pw, ...x} = d.data(); return {...x, id: d.id}; })});
  } catch (e) { return jsonError(e); }
}

export async function POST(req: Request, {params}: Ctx) {
  try {
    const {collection} = await params;
    if (!isPeople(collection)) return invalid();
    const actor = await requireUser(req, rolesFor(collection));
    const body = (await req.json()) as Record<string, unknown>;
    const v = validatePerson(body, {requirePhone: PHONE_REQUIRED(collection)});
    if (v) return NextResponse.json({message: v}, {status: 400});
    const record = pick(collection, body);
    if (collection === 'parents' && !record.studentId) return NextResponse.json({message: 'Please select the student'}, {status: 400});
    const email = record.email as string, name = record.name as string;
    const dup = await db().collection(collection).where('email', '==', email).limit(1).get();
    if (!dup.empty) return NextResponse.json({message: 'A record with this email already exists'}, {status: 409});
    let uid: string | null = null;
    if (body.password) {
      const password = String(body.password);
      if (password.length < 6) return NextResponse.json({message: 'Password must be at least 6 characters'}, {status: 400});
      try { uid = (await adminAuth().createUser({email, password, displayName: name})).uid; }
      catch (e) {
        if (errCode(e) === 'auth/email-already-exists') return NextResponse.json({message: 'A login account with this email already exists'}, {status: 409});
        throw e;
      }
      await db().collection('users').doc(uid).set({name, email, role: roleOf(collection), status: 'active', createdAt: new Date().toISOString()});
    }
    const ref = await db().collection(collection).add({...record, uid, createdAt: new Date().toISOString(), createdBy: actor.uid});
    return NextResponse.json({success: true, id: ref.id, uid}, {status: 201});
  } catch (e) { return jsonError(e); }
}
