import type {Metadata} from 'next';
import type {ReactNode} from 'react';
import './globals.css';
import Providers from './providers';
import {themeInitScript} from '@/lib/theme-script';

export const metadata: Metadata = {title: 'Kumar Das High School | ERP', description: 'School management portal'};

export default function RootLayout({children}: {children: ReactNode}) {
  return <html lang="en" suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{__html: themeInitScript}}/></head>
    <body><Providers>{children}</Providers></body>
  </html>;
}
