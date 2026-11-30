import {adminAuth,db} from './firebase-admin';
import {HttpError,errMsg,type AppUser,type Role} from './types';

/** Verify the Bearer token and load the user's profile. Optionally restrict to roles. */
export async function requireUser(req: Request, roles: Role[] = []): Promise<AppUser> {
  const h = req.headers.get('authorization') || '';
  if (!h.startsWith('Bearer ')) throw new HttpError('Authentication required', 401);
  let decoded;
  try { decoded = await adminAuth().verifyIdToken(h.slice(7)); }
  catch { throw new HttpError('Invalid or expired session', 401); }
  const snap = await db().collection('users').doc(decoded.uid).get();
  if (!snap.exists) throw new HttpError('User profile not found. Contact the school administrator.', 403);
  const data = snap.data() as Omit<AppUser, 'uid'>;
  const user: AppUser = {...data, uid: decoded.uid, email: decoded.email || data.email};
  if (user.status === 'disabled') throw new HttpError('Your account is disabled', 403);
  if (roles.length && !roles.includes(user.role)) throw new HttpError('You are not allowed to perform this action', 403);
  return user;
}

/** Turn any thrown value into a JSON error response. */
export function jsonError(e: unknown): Response {
  const status = e instanceof HttpError ? e.status : 500;
  return Response.json({success: false, message: errMsg(e) || 'Server error'}, {status});
}
