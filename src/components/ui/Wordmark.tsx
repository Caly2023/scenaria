import { cn } from '@/lib/utils';

/** The SCENARIA wordmark, with the gold "IA", used wherever the brand appears. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('font-semibold uppercase tracking-[0.28em] text-white/90 select-none', className)}>
      Scenar<span className="text-[#D4AF37]">ia</span>
    </span>
  );
}
