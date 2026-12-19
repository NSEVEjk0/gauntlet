import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Gauntlet — Guardrail Mutation Testing for AI Agents',
  description:
    'Gauntlet is mutation testing for AI agent guardrails. It measures whether your safety evals catch broken policies, closes the gaps with synthesized tests, hardens the agent, and proves the fix with a deterministic regression replay.',
  openGraph: {
    title: 'Gauntlet — Guardrail Mutation Testing for AI Agents',
    description:
      'Measure whether your agent safety evals catch broken guardrails. Kill matrix, targeted test synthesis, automated hardening, and regression replay.',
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
