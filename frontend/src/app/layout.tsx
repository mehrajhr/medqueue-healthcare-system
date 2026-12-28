import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'MedQueue | Care, on schedule',
  description: 'Book a healthcare appointment and follow your live queue across MedQueue branches.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" data-theme="medqueue"><body>{children}</body></html>;
}
