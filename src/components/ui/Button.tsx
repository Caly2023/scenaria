import { forwardRef, type ButtonHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';
import { Spinner } from './Spinner';

type Variant = 'primary' | 'secondary' | 'danger' | 'plain';
type Size = 'lg' | 'md' | 'sm';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  /** lg 52px (sheet footers, main action), md 44px, sm 36px (chips, inline actions). */
  size?: Size;
  icon?: LucideIcon;
  /** Shows the spinner and blocks the button. */
  isLoading?: boolean;
  fullWidth?: boolean;
}

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-white text-black md:hover:bg-white/90',
  secondary: 'bg-white/[0.07] text-white active:bg-white/[0.12] md:hover:bg-white/10',
  danger: 'bg-white/[0.07] text-red-400 active:bg-white/[0.12] md:hover:bg-white/10',
  plain: 'bg-transparent text-white/70 active:bg-white/[0.07] md:hover:text-white',
};

const SIZES: Record<Size, string> = {
  lg: 'h-[52px] rounded-2xl px-5 text-base',
  md: 'h-11 rounded-2xl px-4 text-subhead',
  sm: 'h-9 rounded-full px-4 text-subhead',
};

/** The one button of the app: same look and same press feedback everywhere. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', icon: Icon, isLoading = false, fullWidth = false, className, children, disabled, onClick, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      onClick={(event) => {
        triggerHaptic('light');
        onClick?.(event);
      }}
      className={cn(
        'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap border-none font-semibold transition-[opacity,background-color,color] duration-150 active:opacity-80 disabled:opacity-40',
        VARIANTS[variant],
        SIZES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {isLoading ? <Spinner size={size === 'sm' ? 16 : 18} /> : Icon && <Icon className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} strokeWidth={2} />}
      {children}
    </button>
  );
});
