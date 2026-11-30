import {NextResponse} from 'next/server';
import {requireUser,jsonError} from '@/lib/server-auth';
import {db} from '@/lib/firebase-admin';
import {childrenOf,selfStudent,recordsForStudents,studentSnapshot,validateMarks,type MarksInput} from '@/lib/family';
import type {AttendanceRecord,MarksRecord} from '@/lib/types';

type Ctx = {params: Promise<{collection: string}>};
type Rec = AttendanceRecord | MarksRecord;
const allowed = ['attendance', 'marks'];

export async function GET(req: Request, {params}: Ctx) {
  try {
    const user = await requireUser(req);
    const {collection} = await params;
    if (!allowed.includes(collection)) return NextResponse.json({message: 'Invalid collection'}, {status: 400});
    let items: Rec[];
    if (user.role === 'parent') {
      // everything for the linked children, plus anything explicitly tagged with this parent's email
      items = await recordsForStudents<Rec>(collection, await childrenOf(user), [db().collection(collection).where('parentEmail', '==', user.email).get()]);
    } else if (user.role === 'student') {
      const me = await selfStudent(user);
      items = await recordsForStudents<Rec>(collection, me ? [me] : [{email: user.email}]);
    } else {
      // admin and teachers see the whole school (teachers share classes, so one teacher must
      // see attendance/marks entered by another — otherwise they'd show "not marked" and get overwritten)
      items = (await db().collection(collection).get()).docs.map(d => ({...d.data(), id: d.id}) as Rec);
    }
    const sortKey = (r: Rec) => String(('date' in r && r.date) || r.createdAt || '');
    items.sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
    return NextResponse.json({items});
  } catch (e) { return jsonError(e); }
}

// Marks: {studentId, subject, examType, marks, totalMarks, examDate?, remarks?}
// Student name/email/class/parent email are filled in on the server from studentId.
export async function POST(req: Request, {params}: Ctx) {
  try {
    const user = await requireUser(req, ['admin', 'teacher']);
    const {collection} = await params;
    if (collection !== 'marks') return NextResponse.json({message: collection === 'attendance' ? 'Use /api/attendance/bulk to mark attendance' : 'Invalid collection'}, {status: 400});
    const body = (await req.json()) as MarksInput;
    const v = validateMarks(body);
    if (v) return NextResponse.json({message: v}, {status: 400});
    const stu = await studentSnapshot(body.studentId);
    if (!stu) return NextResponse.json({message: 'Student not found'}, {status: 400});
    const now = new Date().toISOString();
    const ref = await db().collection('marks').add({
      ...stu, subject: String(body.subject).trim(), examType: String(body.examType).trim(),
      marks: Number(body.marks), totalMarks: Number(body.totalMarks), examDate: String(body.examDate || ''), remarks: String(body.remarks || '').trim(),
      teacherEmail: user.email, teacherName: user.name || '', createdAt: now, updatedAt: now,
    });
    return NextResponse.json({success: true, id: ref.id}, {status: 201});
  } catch (e) { return jsonError(e); }
}
