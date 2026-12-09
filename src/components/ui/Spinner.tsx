import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

/** The one busy indicator of the app. Takes the text colour of its parent. */
export function Spinner({ size = 20, className, label }: { size?: number; className?: string; label?: string }) {
  return (
    <Loader2
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ width: size, height: size }}
      className={cn('flex-shrink-0 animate-spin', className)}
    />
  );
}
