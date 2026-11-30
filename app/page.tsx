'use client';
import {useEffect} from 'react';
import {useRouter} from 'next/navigation';
import {useAuth,homeFor} from '@/components/AuthProvider';
import {ProfileError} from '@/components/Guard';
import {PageLoader} from '@/components/Loader';

/** Entry point: send each user to their own role dashboard. */
export default function Home() {
  const {user, profile, loading, error, logout} = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading) { if (!user) router.replace('/login'); else if (profile) router.replace(homeFor(profile.role)); }
  }, [user, profile, loading, router]);
  if (!loading && user && !profile) return <ProfileError message={error} onLogout={async () => { await logout(); router.replace('/login'); }}/>;
  return <PageLoader text="Opening School ERP…"/>;
}
