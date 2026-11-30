'use client';
import type {ReactNode} from 'react';
import {AuthProvider} from '@/components/AuthProvider';
import {ThemeProvider} from '@/components/Theme';

export default function Providers({children}: {children: ReactNode}) {
  return <ThemeProvider><AuthProvider>{children}</AuthProvider></ThemeProvider>;
}
