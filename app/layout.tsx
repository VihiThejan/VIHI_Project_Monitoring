import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'VIHI Project Monitoring',
  description: 'Project management and hosted application status monitoring for VIHI IT Solutions',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
