import { ReactNode } from 'react';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';

/** iOS-style grouped list: rows share one rounded surface, separated by hairlines. */
export function ListGroup({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('overflow-hidden rounded-2xl bg-white/[0.05]', className)}>{children}</div>;
}

interface ListRowProps {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: LucideIcon;
  /** Replaces the icon, e.g. an avatar. */
  leading?: ReactNode;
  trailing?: ReactNode;
  danger?: boolean;
  chevron?: boolean;
  onClick: () => void;
}

export function ListRow({ title, subtitle, icon: Icon, leading, trailing, danger, chevron = true, onClick }: ListRowProps) {
  return (
    <button
      onClick={() => {
        triggerHaptic('light');
        onClick();
      }}
      className="list-row flex w-full items-stretch gap-3.5 border-none bg-transparent pl-4 text-left transition-colors active:bg-white/[0.07] md:hover:bg-white/[0.03]"
    >
      {(leading || Icon) && (
        <span className="flex flex-shrink-0 items-center py-3">
          {leading ??
            (Icon && <Icon className={cn('h-[22px] w-[22px]', danger ? 'text-red-400' : 'text-white/75')} strokeWidth={1.75} />)}
        </span>
      )}
      <span className="flex min-h-[56px] min-w-0 flex-1 items-center gap-2 border-white/[0.07] py-3 pr-4 [.list-row+.list-row_&]:border-t">
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate text-[16px] leading-snug', danger ? 'text-red-400' : 'text-white')}>{title}</span>
          {subtitle && <span className="mt-0.5 block truncate text-[15px] leading-snug text-white/45">{subtitle}</span>}
        </span>
        {trailing}
        {chevron && <ChevronRight className="h-[18px] w-[18px] flex-shrink-0 text-white/25" />}
      </span>
    </button>
  );
}
