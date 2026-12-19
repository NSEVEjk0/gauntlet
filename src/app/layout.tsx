import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Gauntlet — Ultra-fast red-team arena for AI agents',
  description:
    'Gauntlet launches a swarm of adversarial agents against a tool-using AI agent in parallel, verifies the first real exploit in seconds, then patches it and proves the fix.',
  openGraph: {
    title: 'Gauntlet — Break your agent before someone else does.',
    description:
      'Parallel red-team swarm + auto-defense + regression proof. Built for the Fireworks Ultra-fast AI Buildathon.',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
