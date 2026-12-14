'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Command as CommandPrimitive } from 'cmdk';
import { Search } from 'lucide-react';
import { adminCommandActions, adminHubSections } from '@/lib/admin/nav';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function AdminCommandMenu() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k') return;
      if (!(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      setOpen((value) => !value);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navItems = adminHubSections.flatMap((section) =>
    section.items.filter((item) => item.href && item.status === 'active'),
  );

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={cn('hidden h-11 min-h-11 gap-2 text-sm text-muted-foreground sm:inline-flex')}
        onClick={() => setOpen(true)}
      >
        <Search className="h-4 w-4 shrink-0" aria-hidden />
        <span className="hidden md:inline">Søk og hopp til…</span>
        <kbd className="hidden rounded border border-border px-1.5 py-0.5 font-mono text-xs md:inline">
          ⌘K
        </kbd>
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Admin-kommandoer"
        description="Hopp til sider og vanlige handlinger i admin-huben."
        size="lg"
        className="p-0"
      >
        <CommandPrimitive
          className="flex max-h-[min(24rem,70vh)] flex-col overflow-hidden rounded-lg border border-border bg-popover"
          loop
        >
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search className="h-4 w-4 shrink-0 opacity-60" aria-hidden />
            <CommandPrimitive.Input
              placeholder="Søk etter side eller handling…"
              className="min-h-11 flex-1 bg-transparent py-3 text-base outline-none"
            />
          </div>
          <CommandPrimitive.List className="max-h-80 overflow-y-auto p-2">
            <CommandPrimitive.Empty className="px-2 py-6 text-center text-sm text-muted-foreground">
              Ingen treff.
            </CommandPrimitive.Empty>
            <CommandPrimitive.Group heading="Handlinger" className="px-1 py-2 text-xs text-muted-foreground">
              {adminCommandActions().map((action) => (
                <CommandPrimitive.Item
                  key={action.id}
                  value={`${action.label} ${action.keywords.join(' ')}`}
                  onSelect={() => go(action.href)}
                  className="flex min-h-11 cursor-pointer items-center rounded-lg px-3 text-sm text-foreground aria-selected:bg-muted"
                >
                  {action.label}
                </CommandPrimitive.Item>
              ))}
            </CommandPrimitive.Group>
            <CommandPrimitive.Group heading="Sider" className="px-1 py-2 text-xs text-muted-foreground">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <CommandPrimitive.Item
                    key={item.id}
                    value={`${item.title} ${item.description}`}
                    onSelect={() => item.href && go(item.href)}
                    className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm text-foreground aria-selected:bg-muted"
                  >
                    <Icon className="h-4 w-4 text-muted-foreground" aria-hidden />
                    {item.title}
                  </CommandPrimitive.Item>
                );
              })}
            </CommandPrimitive.Group>
          </CommandPrimitive.List>
        </CommandPrimitive>
      </Dialog>
    </>
  );
}