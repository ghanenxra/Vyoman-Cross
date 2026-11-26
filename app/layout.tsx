import type { Metadata } from 'next';
import { Exo_2, Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const exo2 = Exo_2({
  subsets: ['latin'],
  variable: '--font-heading',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Vyoman Cross - Orbital Atlas & Satellite Tracker',
  description:
    'Interactive 3D cartographic globe tracking 10,000 active low-Earth orbit satellites, including Starlink shells, ISS, and Tiangong.',
  keywords: ['satellite tracker', 'ISS tracker', 'starlink', 'low earth orbit', 'visible passes'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body
        className={`${exo2.variable} ${inter.variable} ${jetbrainsMono.variable} min-h-screen bg-vc-bg text-vc-text`}
      >
        {children}
      </body>
    </html>
  );
}
