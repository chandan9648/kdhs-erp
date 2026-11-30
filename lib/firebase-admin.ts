import {cert,getApps,initializeApp,type App} from 'firebase-admin/app';
import {getAuth,type Auth} from 'firebase-admin/auth';
import {getFirestore,type Firestore} from 'firebase-admin/firestore';

function adminApp(): App {
  if (getApps().length) return getApps()[0];
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!projectId || !clientEmail || !privateKey) throw new Error('Firebase Admin credentials are missing. Configure FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY.');
  return initializeApp({credential: cert({projectId, clientEmail, privateKey})});
}
export function adminAuth(): Auth { return getAuth(adminApp()); }
export function db(): Firestore { return getFirestore(adminApp()); }
