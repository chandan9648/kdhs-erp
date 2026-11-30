// Shared validation rules — used by the forms (browser) and the API routes (server).

// Email must be a Gmail address, e.g. name.surname@gmail.com
export const GMAIL_RE = /^[a-z0-9](?:[a-z0-9._%+-]{0,62}[a-z0-9])?@gmail\.com$/;
export const normEmail = (v: unknown): string => String(v || '').trim().toLowerCase();
export const isGmail = (v: unknown): boolean => GMAIL_RE.test(normEmail(v)) && !normEmail(v).includes('..');

// Phone must be exactly 10 digits (spaces / dashes / +91 prefix are stripped first)
export const normPhone = (v: unknown): string => {
  let d = String(v || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d;
};
export const isPhone10 = (v: unknown): boolean => /^\d{10}$/.test(normPhone(v));

export const EMAIL_MSG = 'Email must be a valid @gmail.com address (e.g. name@gmail.com)';
export const PHONE_MSG = 'Phone number must be exactly 10 digits';

export interface PersonInput { name?: unknown; email?: unknown; phoneNo?: unknown }

/** Validates name/email/phone of a person record. Returns an error message or ''. */
export function validatePerson(b: PersonInput, {partial = false, requirePhone = false}: {partial?: boolean; requirePhone?: boolean} = {}): string {
  if (!partial || b.name !== undefined) { if (!String(b.name || '').trim()) return 'Name is required'; }
  if (!partial || b.email !== undefined) { if (!isGmail(b.email)) return EMAIL_MSG; }
  const hasPhone = b.phoneNo !== undefined && b.phoneNo !== null && String(b.phoneNo).trim() !== '';
  if (hasPhone && !isPhone10(b.phoneNo)) return PHONE_MSG;
  if (requirePhone && (!partial || b.phoneNo !== undefined) && !hasPhone) return 'Phone number is required';
  return '';
}
