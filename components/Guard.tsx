'use client';
import {useEffect,type ReactNode} from 'react';
import {useRouter} from 'next/navigation';
import {useAuth,homeFor} from './AuthProvider';
import {ThemeToggle} from './Theme';
import type {Role} from '@/lib/types';
import {PageLoader} from './Loader';

/** Protects a role's dashboard: not logged in → /login, wrong role → that user's own dashboard. */
export default function Guard({children, roles}: {children: ReactNode; roles?: Role[]}) {
  const {user, profile, loading, error, logout} = useAuth(), router = useRouter();
  useEffect(() => {
    if (loading) return;
    if (!user) router.replace('/login');
    else if (profile && roles && !roles.includes(profile.role)) router.replace(homeFor(profile.role));
  }, [loading, user, profile, roles, router]);
  if (!loading && user && !profile) return <ProfileError message={error} onLogout={async () => { await logout(); router.replace('/login'); }}/>;
  if (loading || !user || !profile) return <PageLoader text="Loading your school workspace…"/>;
  if (roles && !roles.includes(profile.role)) return <PageLoader text="Opening your dashboard…"/>;
  return <>{children}</>;
}

export function ProfileError({message, onLogout}: {message?: string; onLogout: () => void}) {
  return <div className="relative min-h-screen grid place-items-center p-6 bg-[#f5f7fb]">
    <div className="fixed top-4 right-4 sm:top-5 sm:right-6 z-50"><ThemeToggle/></div>
    <div className="surface max-w-md w-full p-8 text-center">
      <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 grid place-items-center mx-auto text-xl font-bold">!</div>
      <h1 className="text-xl font-bold text-slate-900 mt-4">Can&apos;t open your account</h1>
      <p className="text-sm text-slate-500 mt-2">{message || 'Your profile could not be loaded.'}</p>
      <button className="btn w-full mt-6" onClick={onLogout}>Back to sign in</button>
    </div>
  </div>;
}
