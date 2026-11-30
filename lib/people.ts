import {normEmail,normPhone} from './validate';
import type {PeopleCollection} from './types';

// Only these fields are stored for each people collection (anything else in a request is ignored).
export const FIELDS: Record<PeopleCollection, readonly string[]> = {
  students: ['name', 'email', 'class', 'rollNo', 'phoneNo'],
  teachers: ['name', 'email', 'subject', 'qualifications', 'experience', 'phoneNo'],
  parents: ['name', 'email', 'studentId', 'relation', 'phoneNo'],
};
export const PEOPLE: readonly PeopleCollection[] = ['students', 'teachers', 'parents'];
export const isPeople = (c: string): c is PeopleCollection => (PEOPLE as readonly string[]).includes(c);
export const PHONE_REQUIRED = (c: PeopleCollection): boolean => c === 'teachers' || c === 'parents';

export type PersonFields = Partial<Record<'name' | 'email' | 'class' | 'rollNo' | 'phoneNo' | 'subject' | 'qualifications' | 'experience' | 'studentId' | 'relation', string>>;

/** Keep only the allowed fields of a request body, trimmed and normalised. */
export function pick(collection: PeopleCollection, body: Record<string, unknown>): PersonFields {
  const out: Record<string, string> = {};
  for (const k of FIELDS[collection]) if (body[k] !== undefined && body[k] !== null) out[k] = String(body[k]).trim();
  if (out.email !== undefined) out.email = normEmail(out.email);
  if (out.phoneNo) out.phoneNo = normPhone(out.phoneNo);
  return out as PersonFields;
}
