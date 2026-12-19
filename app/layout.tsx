import type { Metadata, Viewport } from 'next';
import './globals.css';

function resolveSiteUrl(): URL {
  const candidates = [
    process.env.APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined,
    'http://localhost:3000',
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      return new URL(candidate);
    } catch {
      continue;
    }
  }
  return new URL('http://localhost:3000');
}

const siteUrl = resolveSiteUrl();

export const viewport: Viewport = {
  themeColor: '#0e1419',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  metadataBase: siteUrl,
  applicationName: 'Echo Vault: Dead Channel',
  title: 'Echo Vault: Dead Channel',
  description:
    'A flagship mobile-first 3D first-person shooter featuring sound-reactive robotic AI inside an underground acoustic research facility.',
  keywords: [
    'Echo Vault',
    'WebGL FPS',
    'Three.js game',
    'mobile FPS PWA',
    'sound-reactive AI',
    'first-person shooter',
  ],
  authors: [{ name: 'devtechedge', url: 'https://github.com/devtechedge' }],
  manifest: '/manifest.webmanifest',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'Echo Vault: Dead Channel',
    description:
      'Recover three encrypted signal cores inside an underground acoustic facility guarded by sound-reactive machines.',
    type: 'website',
    url: '/',
    siteName: 'Echo Vault: Dead Channel',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Echo Vault: Dead Channel - Underground 3D First-Person Shooter',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Echo Vault: Dead Channel',
    description:
      'Recover three encrypted signal cores inside an underground acoustic facility guarded by sound-reactive machines.',
    images: ['/og-image.png'],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Echo Vault',
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'VideoGame',
  name: 'Echo Vault: Dead Channel',
  description:
    'Mobile-first 3D first-person shooter featuring sound-reactive robotic AI inside an underground acoustic research facility.',
  genre: ['First-person shooter', 'Sci-fi', 'Stealth'],
  gamePlatform: ['Web Browser', 'PWA', 'Android', 'iOS', 'Desktop'],
  operatingSystem: 'Any (WebGL2 Browser)',
  applicationCategory: 'Game',
  playMode: 'SinglePlayer',
  author: {
    '@type': 'Organization',
    name: 'devtechedge',
    url: 'https://github.com/devtechedge',
  },
  image: `${siteUrl.origin}/og-image.png`,
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
