// Create or update a users/{uid} profile for an existing Firebase Auth account.
// Usage: npm run set-role -- <email> [role]
//   (= node --env-file=.env.local --experimental-strip-types scripts/set-user-role.mts <email> [role])
// role: admin | teacher | student | parent (default: admin)
import {cert,initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';

type Role = 'admin' | 'teacher' | 'student' | 'parent';
const ROLES: Role[] = ['admin', 'teacher', 'student', 'parent'];

const [email, roleArg = 'admin'] = process.argv.slice(2);
if (!email) { console.error('Usage: npm run set-role -- <email> [admin|teacher|student|parent]'); process.exit(1); }
if (!ROLES.includes(roleArg as Role)) { console.error(`Invalid role "${roleArg}". Use one of: ${ROLES.join(', ')}`); process.exit(1); }
const role = roleArg as Role;

const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
if (!projectId || !clientEmail || !privateKey) { console.error('Missing FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY'); process.exit(1); }

initializeApp({credential: cert({projectId, clientEmail, privateKey})});

const user = await getAuth().getUserByEmail(email);
const ref = getFirestore().collection('users').doc(user.uid);
const existing = await ref.get();
await ref.set({
  name: (existing.data()?.name as string | undefined) || user.displayName || email.split('@')[0],
  email,
  role,
  status: 'active',
  ...(existing.exists ? {} : {createdAt: new Date().toISOString()}),
}, {merge: true});
console.log(`users/${user.uid} -> role=${role}, status=active (${existing.exists ? 'updated' : 'created'})`);
