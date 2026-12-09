import { cn } from '@/lib/utils';

interface AvatarProps {
  name: string | null | undefined;
  photoURL: string | null | undefined;
  size?: number;
  className?: string;
}

/** Round user picture, falling back to the first letter of the name. */
export function Avatar({ name, photoURL, size = 32, className }: AvatarProps) {
  const style = { width: size, height: size };
  if (photoURL) {
    return (
      <img
        src={photoURL}
        alt={name || ''}
        referrerPolicy="no-referrer"
        style={style}
        className={cn('flex-shrink-0 rounded-full object-cover', className)}
      />
    );
  }
  return (
    <span
      style={{ ...style, fontSize: Math.round(size * 0.42) }}
      className={cn('flex flex-shrink-0 items-center justify-center rounded-full bg-[#D4AF37]/15 font-semibold text-[#D4AF37]', className)}
    >
      {(name?.trim()[0] || '?').toUpperCase()}
    </span>
  );
}
