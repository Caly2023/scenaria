import { useId, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

interface FieldFrameProps {
  id: string;
  label: string;
  error?: string;
  /** Shows "12/100" next to the label. */
  count?: { value: number; max: number };
  children: React.ReactNode;
}

function FieldFrame({ id, label, error, count, children }: FieldFrameProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between px-4">
        <label htmlFor={id} className="text-subhead text-white/50">
          {label}
        </label>
        {count && (
          <span className={cn('text-caption tabular-nums', count.value > count.max ? 'text-red-400' : 'text-white/35')}>
            {count.value}/{count.max}
          </span>
        )}
      </div>
      <div className={cn('rounded-2xl bg-white/[0.05]', error && 'ring-1 ring-red-400/60')}>{children}</div>
      {error && (
        <p id={`${id}-error`} className="px-4 text-subhead text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

const fieldClass =
  'block w-full rounded-2xl border-none bg-transparent px-4 text-base text-white outline-none placeholder:text-white/30 disabled:opacity-50';

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  label: string;
  error?: string;
  maxCount?: number;
};

/** A labelled one-line field (the settings style). */
export function TextField({ label, error, maxCount, value, className, ...rest }: TextFieldProps) {
  const id = useId();
  const text = String(value ?? '');
  return (
    <FieldFrame id={id} label={label} error={error} count={maxCount ? { value: text.length, max: maxCount } : undefined}>
      <input
        id={id}
        value={text}
        aria-invalid={!!error || undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(fieldClass, '!h-[52px]', className)}
        {...rest}
      />
    </FieldFrame>
  );
}

type TextAreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> & {
  label: string;
  error?: string;
  maxCount?: number;
};

/** A labelled multi-line field. */
export function TextArea({ label, error, maxCount, value, rows = 6, className, ...rest }: TextAreaProps) {
  const id = useId();
  const text = String(value ?? '');
  return (
    <FieldFrame id={id} label={label} error={error} count={maxCount ? { value: text.length, max: maxCount } : undefined}>
      <textarea
        id={id}
        value={text}
        rows={rows}
        aria-invalid={!!error || undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(fieldClass, 'resize-none py-3 leading-relaxed', className)}
        {...rest}
      />
    </FieldFrame>
  );
}
