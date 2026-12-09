import { cn } from '@/lib/utils';

/** "The assistant is writing", shared by the discovery chat and the Script Doctor. */
export function TypingDots({ label, className }: { label?: string; className?: string }) {
  return (
    <span role="status" aria-label={label} className={cn('flex h-8 items-center gap-1.5', className)}>
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          aria-hidden
          className="h-2 w-2 animate-bounce rounded-full bg-gold/60 motion-reduce:animate-none"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
}
