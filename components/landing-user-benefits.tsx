'use client';

import { LANDING_BENEFITS_LINES } from '@/lib/landing/homepage-copy';

export function LandingUserBenefits() {
  return (
    <ul className="space-y-5 sm:space-y-6">
      {LANDING_BENEFITS_LINES.map((line) => (
        <li key={line}>
          <p className="text-pretty text-xl font-semibold leading-snug tracking-tight text-foreground sm:text-2xl">
            {line}
          </p>
        </li>
      ))}
    </ul>
  );
}