import {NextResponse} from 'next/server';
import {requireUser,jsonError} from '@/lib/server-auth';
import {db} from '@/lib/firebase-admin';
import {studentSnapshot,validateMarks,type MarksInput} from '@/lib/family';
import type {StudentSnapshot} from '@/lib/types';

type Ctx = {params: Promise<{collection: string; id: string}>};
const allowed = ['attendance', 'marks'];

// Edit a marks record (admin / teacher)
export async function PATCH(req: Request, {params}: Ctx) {
  try {
    const user = await requireUser(req, ['admin', 'teacher']);
    const {collection, id} = await params;
    if (collection !== 'marks') return NextResponse.json({message: 'Only marks can be edited here'}, {status: 400});
    const ref = db().collection('marks').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return NextResponse.json({message: 'Record not found'}, {status: 404});
    const old = snap.data() as MarksInput;
    const body = (await req.json()) as MarksInput;
    const merged: MarksInput = {...old, ...body};
    const v = validateMarks(merged);
    if (v) return NextResponse.json({message: v}, {status: 400});
    let stu: Partial<StudentSnapshot> = {};
    if (body.studentId && body.studentId !== old.studentId) {
      const s = await studentSnapshot(body.studentId);
      if (!s) return NextResponse.json({message: 'Student not found'}, {status: 400});
      stu = s;
    }
    await ref.set({
      ...stu, subject: String(merged.subject).trim(), examType: String(merged.examType).trim(),
      marks: Number(merged.marks), totalMarks: Number(merged.totalMarks),
      examDate: String(merged.examDate || ''), remarks: String(merged.remarks || '').trim(),
      updatedAt: new Date().toISOString(), updatedBy: user.email,
    }, {merge: true});
    return NextResponse.json({success: true});
  } catch (e) { return jsonError(e); }
}

// Delete an attendance or marks record (admin / teacher)
export async function DELETE(req: Request, {params}: Ctx) {
  try {
    await requireUser(req, ['admin', 'teacher']);
    const {collection, id} = await params;
    if (!allowed.includes(collection)) return NextResponse.json({message: 'Invalid collection'}, {status: 400});
    const ref = db().collection(collection).doc(id);
    if (!(await ref.get()).exists) return NextResponse.json({message: 'Record not found'}, {status: 404});
    await ref.delete();
    return NextResponse.json({success: true});
  } catch (e) { return jsonError(e); }
}
