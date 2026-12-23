'use client';

import { Mail } from 'lucide-react';
import { useKontaktOssModal } from '@/components/contact/kontakt-oss-provider';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

type KontaktOssSidebarButtonProps = {
  variant?: 'desktop' | 'drawer';
  collapsed?: boolean;
};

export function KontaktOssSidebarButton({
  variant = 'desktop',
  collapsed = false,
}: KontaktOssSidebarButtonProps) {
  const { open } = useKontaktOssModal();
  const isDrawer = variant === 'drawer';

  const handleClick = () => {
    open();
  };

  const className = cn(
    'flex min-h-11 w-full items-center gap-3 font-medium transition-colors',
    isDrawer
      ? 'rounded-lg border border-transparent px-3 py-2.5 text-[0.9375rem] text-foreground/85 hover:bg-muted/70 hover:text-foreground'
      : cn(
          'rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground',
          collapsed && 'justify-center px-2',
        ),
  );

  const button = (
    <button type="button" onClick={handleClick} className={className}>
      <Mail className={cn('shrink-0', isDrawer ? 'h-[1.125rem] w-[1.125rem]' : 'h-4 w-4')} />
      {!collapsed || isDrawer ? <span className="flex-1 text-left">Kontakt oss</span> : null}
    </button>
  );

  if (!isDrawer && collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger render={button} />
        <TooltipContent side="right" sideOffset={8}>
          Kontakt oss
        </TooltipContent>
      </Tooltip>
    );
  }

  return button;
}