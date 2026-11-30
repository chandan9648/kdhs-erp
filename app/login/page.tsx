'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {useRouter} from 'next/navigation';
import {signInWithEmailAndPassword,sendPasswordResetEmail,signOut} from 'firebase/auth';
import {Eye,EyeOff} from 'lucide-react';
import {auth} from '@/lib/firebase';
import {useAuth,homeFor} from '@/components/AuthProvider';
import {ThemeToggle} from '@/components/Theme';
import {errCode,errMsg,type AppUser} from '@/lib/types';

const friendly = (e: unknown): string => {
  const c = errCode(e);
  if (c === 'auth/invalid-credential' || c === 'auth/wrong-password' || c === 'auth/user-not-found') return 'Incorrect email or password.';
  if (c === 'auth/too-many-requests') return 'Too many attempts. Please try again in a few minutes.';
  if (c === 'auth/user-disabled') return 'This account has been disabled.';
  return errMsg(e).replace('Firebase: ', '') || 'Something went wrong';
};

export default function Login() {
  const [show, setShow] = useState(false), [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const router = useRouter();
  const {user, profile, loading} = useAuth();

  // already signed in → straight to own dashboard
  useEffect(() => { if (!loading && user && profile && !busy) router.replace(homeFor(profile.role)); }, [loading, user, profile, busy, router]);

  async function resetPassword() {
    if (!email) { setError('Enter your email address first.'); return; }
    try { await sendPasswordResetEmail(auth, email); setError('Password reset email sent. Check your inbox.'); }
    catch (e) { setError(friendly(e)); }
  }

  async function submit(e: FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      // look up the role and open that role's dashboard directly
      const r = await fetch('/api/me', {headers: {Authorization: `Bearer ${await cred.user.getIdToken()}`}, cache: 'no-store'});
      const d = (await r.json().catch(() => ({}))) as {user?: AppUser; message?: string};
      if (!r.ok || !d.user) { await signOut(auth); throw new Error(d.message || 'Your profile could not be loaded. Contact the school administrator.'); }
      router.replace(homeFor(d.user.role));
    } catch (e) { setError(friendly(e)); setBusy(false); }
  }

  return <main className="min-h-screen grid lg:grid-cols-2 bg-white">
    <section className="hidden lg:flex flex-col justify-between bg-[#14264d] p-14 text-white">
      <div className="text-sm tracking-[.25em] font-semibold text-blue-200">KDHS · SCHOOL ERP</div>
      <div>
        <div className="text-5xl font-bold leading-tight max-w-xl">A smarter way to manage school life.</div>
        <p className="text-blue-100 mt-5 max-w-md leading-7">One secure workspace for school administrators, teachers, students and parents.</p>
      </div>
      <div className="text-blue-200 text-sm">Kumar Das High School · Learning together</div>
    </section>
    <section className="relative flex items-center justify-center p-6">
      <div className="fixed top-4 right-4 sm:top-5 sm:right-6 z-50"><ThemeToggle/></div>
      <div className="w-full max-w-md">
        <div className="mb-10">
          <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white grid place-items-center text-xl font-bold">K</div>
          <h1 className="text-3xl font-bold mt-6 text-slate-900">Welcome back</h1>
          <p className="text-slate-500 mt-2">Sign in to your school portal to continue.</p>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm font-medium">Email address
            <input type="email" className="field mt-2" value={email} onChange={e => setEmail(e.target.value)} required/>
          </label>
          <label className="block text-sm font-medium">Password
            <div className="relative mt-2">
              <input type={show ? 'text' : 'password'} minLength={6} className="field pr-11" value={password} onChange={e => setPassword(e.target.value)} required/>
              <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700" aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
            </div>
          </label>
          {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{error}</p>}
          <button className="btn w-full !py-3" disabled={busy}>{busy ? 'Please wait…' : 'Sign in'}</button>
        </form>
        <button onClick={resetPassword} className="text-sm text-blue-600 mt-4">Forgot password?</button>
        <p className="text-xs text-slate-400 mt-8 text-center">Accounts are created by the school administrator. Access is assigned according to your school role.</p>
      </div>
    </section>
  </main>;
}
