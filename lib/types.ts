// Shared data types for the whole app (client and server).

export type Role = 'admin' | 'teacher' | 'student' | 'parent';
export type AttendanceStatus = 'Present' | 'Absent' | 'Late';
export type PeopleCollection = 'students' | 'teachers' | 'parents';
export type RecordCollection = 'attendance' | 'marks';

/** users/{uid} — the login profile returned by /api/me */
export interface AppUser {
  uid: string;
  name?: string;
  email: string;
  role: Role;
  status?: 'active' | 'disabled';
  phone?: string;
  address?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface BaseRecord {
  id: string;
  uid?: string | null;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
}

export interface Student extends BaseRecord {
  name: string;
  email: string;
  class?: string;
  rollNo?: string;
  phoneNo?: string;
}

export interface Teacher extends BaseRecord {
  name: string;
  email: string;
  subject?: string;
  qualifications?: string;
  experience?: string;
  phoneNo?: string;
}

export interface Parent extends BaseRecord {
  name: string;
  email: string;
  /** student doc id (older records may hold the student's uid, email or roll no) */
  studentId?: string;
  relation?: string;
  phoneNo?: string;
}

/** Any people record — used where a table/form handles students, teachers and parents alike. */
export type Person = BaseRecord & Partial<Omit<Student, 'id'> & Omit<Teacher, 'id'> & Omit<Parent, 'id'>> & { name: string; email: string };

/** Student as returned by /api/roster (with the linked parent's email) */
export interface RosterStudent {
  id: string;
  name: string;
  email: string;
  class: string;
  rollNo: string;
  parentEmail: string;
}

/** Student fields copied onto attendance / marks records */
export interface StudentSnapshot {
  studentId: string;
  studentName: string;
  studentEmail: string;
  class: string;
  rollNo: string;
  parentEmail: string;
}

export interface AttendanceRecord extends Partial<StudentSnapshot> {
  id: string;
  date: string; // YYYY-MM-DD
  status: string; // AttendanceStatus (older records may differ in case)
  teacherEmail?: string;
  teacherName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface MarksRecord extends Partial<StudentSnapshot> {
  id: string;
  subject?: string;
  examType?: string;
  marks: number | string;
  totalMarks: number | string;
  examDate?: string;
  remarks?: string;
  teacherEmail?: string;
  teacherName?: string;
  createdAt?: string;
  updatedAt?: string;
}

/** A child shown on the parent / student pages */
export interface ChildProfile extends Student {
  relation?: string;
  parentName?: string;
  parentPhone?: string;
}

/** Generic list response from the API */
export interface ListResponse<T> {
  items: T[];
}

/** Error carrying an HTTP status, thrown by server helpers */
export class HttpError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
  }
}

/** Read a message from an unknown thrown value */
export const errMsg = (e: unknown): string => (e instanceof Error ? e.message : String(e ?? 'Something went wrong'));
/** Read a Firebase-style error code from an unknown thrown value */
export const errCode = (e: unknown): string => (typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : '');

/** Everything the admin / teacher dashboards are computed from */
export interface DashboardStats {
  students: Student[];
  teachers: Teacher[];
  parents: Parent[];
  attendance: AttendanceRecord[];
  marks: MarksRecord[];
}
