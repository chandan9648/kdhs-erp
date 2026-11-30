import {auth} from './firebase';

/** Call one of our /api routes with the signed-in user's token. Throws with the server's message on failure. */
export async function api<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in again.');
  const token = await user.getIdToken();
  const res = await fetch('/api' + path, {
    ...options,
    headers: {'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(options.headers as Record<string, string> | undefined)},
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as {message?: string}).message || 'Request failed');
  return data as T;
}
