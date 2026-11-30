import {NextResponse} from 'next/server';
import {requireUser,jsonError} from '@/lib/server-auth';
import {db} from '@/lib/firebase-admin';
import {studentKeys} from '@/lib/family';
import type {AttendanceStatus,Parent,Student} from '@/lib/types';

// Save a whole class's attendance in one go.
// Body: {date:'YYYY-MM-DD', entries:[{studentId, status:'Present'|'Absent'|'Late'}]}
// Doc id is `${date}_${studentId}`, so marking the same day again updates instead of duplicating.
const STATUSES: readonly AttendanceStatus[] = ['Present', 'Absent', 'Late'];
interface BulkBody { date?: string; entries?: Array<{studentId: string; status: AttendanceStatus}> }

export async function POST(req: Request) {
  try {
    const user = await requireUser(req, ['admin', 'teacher']);
    const {date, entries} = (await req.json()) as BulkBody;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({message: 'Valid date is required'}, {status: 400});
    if (!Array.isArray(entries) || !entries.length) return NextResponse.json({message: 'No students selected'}, {status: 400});
    if (entries.some(e => !STATUSES.includes(e.status))) return NextResponse.json({message: 'Invalid status'}, {status: 400});

    const [st, pa] = await Promise.all([db().collection('students').get(), db().collection('parents').get()]);
    const students = new Map(st.docs.map(d => [d.id, d.data() as Omit<Student, 'id'>]));
    const parents = pa.docs.map(d => d.data() as Parent);
    const now = new Date().toISOString();
    const batch = db().batch();
    let saved = 0;
    for (const {studentId, status} of entries) {
      const s = students.get(studentId);
      if (!s) continue;
      const keys = studentKeys({...s, id: studentId});
      const parent = parents.find(p => p.studentId && keys.includes(String(p.studentId).trim()));
      batch.set(db().collection('attendance').doc(`${date}_${studentId}`), {
        studentId, studentName: s.name || '', studentEmail: s.email || '', parentEmail: parent?.email || '',
        class: s.class || '', rollNo: s.rollNo || '', date, status,
        teacherEmail: user.email, teacherName: user.name || '', updatedAt: now, createdAt: now,
      }, {merge: true});
      saved++;
    }
    if (!saved) return NextResponse.json({message: 'No matching students found'}, {status: 400});
    await batch.commit();
    return NextResponse.json({success: true, saved}, {status: 201});
  } catch (e) { return jsonError(e); }
}
