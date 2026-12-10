import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { Providers } from './providers';
import './globals.css';

const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'SCENARIA — Studio d’écriture de scénario',
  description: "Studio d'écriture de scénario propulsé par l'IA. De l'idée au découpage technique : une discussion, puis 6 étapes.",
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'SCENARIA',
  },
  icons: {
    icon: '/logo.png',
    apple: '/apple-touch-icon.png',
  },
};

// Pinch-zoom stays available (accessibility); inputs are 16px so iOS does not zoom on focus.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#020202',
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={inter.variable} suppressHydrationWarning>
      <body suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
