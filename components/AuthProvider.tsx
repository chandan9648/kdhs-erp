'use client';
import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {onAuthStateChanged,signOut,type User} from 'firebase/auth';
import {auth} from '@/lib/firebase';
import {errMsg,type AppUser,type Role} from '@/lib/types';

export const ROLES: Role[] = ['admin', 'teacher', 'student', 'parent'];
/** Where each role lands after login */
export const homeFor = (role?: string): string => (ROLES.includes(role as Role) ? `/${role}` : '/login');

interface AuthState {
  user: User | null;
  profile: AppUser | null;
  loading: boolean;
  error: string;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}
const C = createContext<AuthState | null>(null);

async function fetchProfile(u: User, force = false): Promise<AppUser> {
  const token = await u.getIdToken(force);
  const r = await fetch('/api/me', {headers: {Authorization: `Bearer ${token}`}, cache: 'no-store'});
  const d = (await r.json().catch(() => ({}))) as {user?: AppUser; message?: string};
  if (!r.ok || !d.user) throw new Error(d.message || 'Could not load your profile');
  if (!ROLES.includes(d.user.role)) throw new Error('Your account has no valid role. Contact the school administrator.');
  return d.user;
}

export function AuthProvider({children}: {children: ReactNode}) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => onAuthStateChanged(auth, async u => {
    setLoading(true); setError(''); setUser(u);
    if (u) { try { setProfile(await fetchProfile(u)); } catch (e) { setProfile(null); setError(errMsg(e)); } }
    else setProfile(null);
    setLoading(false);
  }), []);
  const logout = () => signOut(auth);
  const refreshProfile = async () => {
    if (auth.currentUser) { try { setProfile(await fetchProfile(auth.currentUser, true)); } catch (e) { setError(errMsg(e)); } }
  };
  return <C.Provider value={{user, profile, loading, error, logout, refreshProfile}}>{children}</C.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(C);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
