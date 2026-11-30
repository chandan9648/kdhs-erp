'use client';
import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {Sun,Moon} from 'lucide-react';

type Theme = 'light' | 'dark';
interface ThemeState { theme: Theme; dark: boolean; toggle: () => void }
const Ctx = createContext<ThemeState>({theme: 'light', dark: false, toggle: () => {}});

// The initial theme class is set by lib/theme-script.ts (inlined in <head> by app/layout.tsx).
export function ThemeProvider({children}: {children: ReactNode}) {
  const [theme, setTheme] = useState<Theme>('light');
  useEffect(() => { setTheme(document.documentElement.classList.contains('dark') ? 'dark' : 'light'); }, []);
  const toggle = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', next === 'dark');
    try { localStorage.setItem('theme', next); } catch { /* private mode */ }
    setTheme(next);
  };
  return <Ctx.Provider value={{theme, dark: theme === 'dark', toggle}}>{children}</Ctx.Provider>;
}
export const useTheme = (): ThemeState => useContext(Ctx);

export function ThemeToggle({className = ''}: {className?: string}) {
  const {dark, toggle} = useTheme();
  return <button type="button" onClick={toggle} title={dark ? 'Switch to light mode' : 'Switch to dark mode'} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
    className={`relative inline-flex items-center w-[60px] h-8 rounded-full border transition-colors ${dark ? 'bg-slate-800 border-slate-600' : 'bg-slate-100 border-slate-200'} ${className}`}>
    <Sun size={14} className="absolute left-2 text-amber-500"/>
    <Moon size={14} className="absolute right-2 text-blue-300"/>
    <span className={`absolute top-[3px] w-6 h-6 rounded-full shadow-md grid place-items-center transition-all duration-300 ${dark ? 'left-[31px] bg-slate-900' : 'left-[3px] bg-white'}`}>
      {dark ? <Moon size={13} className="text-blue-300"/> : <Sun size={13} className="text-amber-500"/>}
    </span>
  </button>;
}
