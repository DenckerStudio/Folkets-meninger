import type { ReactNode } from 'react';

/** The main sticky case navigation is the only navigation; overview content flows below it. */
export function SakOversiktShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-6 pb-[max(5rem,env(safe-area-inset-bottom))] lg:pb-0">
      {children}
    </div>
  );
}
