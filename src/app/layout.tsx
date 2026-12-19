import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Gauntlet — Guardrail mutation testing for AI agents',
  description:
    'Your agent passed its safety evals. Gauntlet mutates its guardrails 10 ways, proves which evals catch the broken versions, synthesizes the missing tests in parallel, hardens the agent, and replays the suite.',
  openGraph: {
    title: 'Gauntlet — Guardrail mutation testing for AI agents',
    description:
      'Mutation testing for agent guardrails: kill matrix, adaptive attack synthesis, auto-defense, and regression proof. Built for the Fireworks Ultra-fast AI Buildathon.',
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
