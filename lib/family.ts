import type {QuerySnapshot} from 'firebase-admin/firestore';
import {db} from './firebase-admin';
import type {AppUser,ChildProfile,Parent,Student,StudentSnapshot} from './types';

/** All keys a parent record's `studentId` may refer to (doc id, uid, email or roll no). */
export const studentKeys = (s: Partial<Student> & {id: string}): string[] =>
  [s.id, s.uid, s.email, s.rollNo].filter(Boolean).map(String);

/** Students linked to a logged-in parent (parents collection, matched by email). */
export async function childrenOf(user: Pick<AppUser, 'email'>): Promise<ChildProfile[]> {
  const [pa, st] = await Promise.all([
    db().collection('parents').where('email', '==', user.email).get(),
    db().collection('students').get(),
  ]);
  const students = st.docs.map(d => ({...(d.data() as Omit<Student, 'id'>), id: d.id}));
  const out: ChildProfile[] = [];
  for (const p of pa.docs.map(d => d.data() as Parent)) {
    const key = String(p.studentId || '').trim();
    if (!key) continue;
    const s = students.find(x => studentKeys(x).includes(key));
    if (s && !out.some(o => o.id === s.id)) {
      const {password: _pw, ...safe} = s as Student & {password?: string};
      out.push({...safe, relation: p.relation || '', parentName: p.name || '', parentPhone: p.phoneNo || ''});
    }
  }
  return out;
}

/** The student record for a logged-in student. */
export async function selfStudent(user: Pick<AppUser, 'email'>): Promise<Student | null> {
  const s = await db().collection('students').where('email', '==', user.email).limit(1).get();
  if (s.empty) return null;
  const d = s.docs[0];
  const {password: _pw, ...safe} = d.data() as Omit<Student, 'id'> & {password?: string};
  return {...safe, id: d.id};
}

/** Denormalised student fields stored on attendance / marks records. */
export async function studentSnapshot(studentId: unknown): Promise<StudentSnapshot | null> {
  if (!studentId) return null;
  const doc = await db().collection('students').doc(String(studentId)).get();
  if (!doc.exists) return null;
  const s = doc.data() as Omit<Student, 'id'>;
  const keys = studentKeys({...s, id: doc.id});
  const pa = await db().collection('parents').get();
  const parent = pa.docs.map(d => d.data() as Parent).find(p => p.studentId && keys.includes(String(p.studentId).trim()));
  return {studentId: doc.id, studentName: s.name || '', studentEmail: s.email || '', class: s.class || '', rollNo: s.rollNo || '', parentEmail: parent?.email || ''};
}

export interface MarksInput {
  studentId?: unknown; subject?: unknown; examType?: unknown; marks?: unknown; totalMarks?: unknown; examDate?: unknown; remarks?: unknown;
}

/** Returns an error message, or '' when the marks entry is valid. */
export function validateMarks(b: MarksInput): string {
  if (!b.studentId) return 'Please select a student';
  if (!String(b.subject || '').trim()) return 'Subject is required';
  if (!String(b.examType || '').trim()) return 'Exam type is required';
  const m = Number(b.marks), t = Number(b.totalMarks);
  if (b.marks === '' || b.marks == null || isNaN(m)) return 'Marks must be a number';
  if (b.totalMarks === '' || b.totalMarks == null || isNaN(t) || t <= 0) return 'Total marks must be greater than 0';
  if (m < 0) return 'Marks cannot be negative';
  if (m > t) return 'Marks cannot be more than total marks';
  return '';
}

/** Fetch docs of a collection for a set of students (by studentId or studentEmail), de-duplicated. */
export async function recordsForStudents<T extends {id: string}>(
  collection: string,
  students: Array<{id?: string; email?: string}>,
  extra: Array<Promise<QuerySnapshot>> = [],
): Promise<T[]> {
  const ids = students.map(s => s.id).filter((x): x is string => !!x);
  const emails = students.map(s => s.email).filter((x): x is string => !!x);
  const chunks = (a: string[]): string[][] => { const r: string[][] = []; for (let i = 0; i < a.length; i += 30) r.push(a.slice(i, i + 30)); return r; };
  const qs: Array<Promise<QuerySnapshot>> = [
    ...chunks(ids).map(c => db().collection(collection).where('studentId', 'in', c).get()),
    ...chunks(emails).map(c => db().collection(collection).where('studentEmail', 'in', c).get()),
    ...extra,
  ];
  const map = new Map<string, T>();
  for (const snap of await Promise.all(qs)) snap.docs.forEach(d => map.set(d.id, {...d.data(), id: d.id} as T));
  return [...map.values()];
}
