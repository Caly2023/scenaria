import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  /** Accessible name, also shown as the native tooltip on desktop. */
  label: string;
  /** 44px (default, headers and cards) or 40px (inside the composer). */
  size?: 40 | 44;
  /** Pressed look, e.g. while reading aloud. */
  active?: boolean;
  children: ReactNode;
}

/** Icon-only button: transparent, monochrome, never inside a grey box. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, size = 44, active, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cn(
        'flex flex-shrink-0 items-center justify-center rounded-full border-none bg-transparent transition-colors disabled:opacity-40',
        size === 44 ? 'h-11 w-11' : 'h-10 w-10',
        active ? 'bg-white/10 text-white' : 'text-white/75 active:bg-white/10 md:hover:bg-white/5 md:hover:text-white',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});
