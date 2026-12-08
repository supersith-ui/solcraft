import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'SolarLab', template: '%s · SolarLab' },
  description: 'Design your solar system. Understand how it works.',
};

export const viewport: Viewport = { themeColor: '#f8fafc' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
