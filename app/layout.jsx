import './globals.css';import Providers from './providers';
export const metadata={title:'Kumar Das High School | ERP',description:'School management portal'};
export default function RootLayout({children}){return <html lang="en"><body><Providers>{children}</Providers></body></html>}
