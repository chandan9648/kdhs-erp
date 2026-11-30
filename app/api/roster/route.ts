import {NextResponse} from 'next/server';
import {requireUser,jsonError} from '@/lib/server-auth';
import {db} from '@/lib/firebase-admin';
import {studentKeys} from '@/lib/family';
import type {Parent,RosterStudent,Student} from '@/lib/types';

// Student list for teachers/admins (attendance, marks). Each student gets the linked parent's email.
export async function GET(req: Request) {
  try {
    await requireUser(req, ['admin', 'teacher']);
    const [st, pa] = await Promise.all([db().collection('students').get(), db().collection('parents').get()]);
    const parents = pa.docs.map(d => d.data() as Parent);
    const items: RosterStudent[] = st.docs.map(d => {
      const s = d.data() as Omit<Student, 'id'>;
      const keys = studentKeys({...s, id: d.id});
      const parent = parents.find(p => p.studentId && keys.includes(String(p.studentId).trim()));
      return {id: d.id, name: s.name || '', email: s.email || '', class: s.class || '', rollNo: s.rollNo || '', parentEmail: parent?.email || ''};
    }).sort((a, b) => a.class.localeCompare(b.class) || (Number(a.rollNo) || 0) - (Number(b.rollNo) || 0) || a.name.localeCompare(b.name));
    return NextResponse.json({items});
  } catch (e) { return jsonError(e); }
}
