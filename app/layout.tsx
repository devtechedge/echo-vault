import type { Metadata, Viewport } from 'next';
import './globals.css';

export const viewport: Viewport = {
  themeColor: '#0e1419',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'Echo Vault: Dead Channel',
  description:
    'A flagship mobile-first 3D first-person shooter featuring sound-reactive robotic AI inside an underground acoustic research facility.',
  openGraph: {
    title: 'Echo Vault: Dead Channel',
    description:
      'Recover three encrypted signal cores inside an underground acoustic facility guarded by sound-reactive machines.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Echo Vault: Dead Channel',
    description:
      'Recover three encrypted signal cores inside an underground acoustic facility guarded by sound-reactive machines.',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Echo Vault',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        data-state="title"
        className="bg-[#0e1419] text-[#e6edf3] font-sans antialiased overflow-hidden select-none"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
