import { cn } from '@/lib/utils';

/** iOS-style switch, display only: the row around it is the switch (role, state, tap). */
export function Switch({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'relative inline-flex h-[31px] w-[51px] flex-shrink-0 rounded-full transition-colors duration-200',
        checked ? 'bg-gold' : 'bg-white/15',
      )}
    >
      <span
        className={cn(
          'absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-transform duration-200',
          checked ? 'translate-x-[22px]' : 'translate-x-[2px]',
        )}
      />
    </span>
  );
}
