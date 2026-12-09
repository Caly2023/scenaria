import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface PrimitiveTitleProps {
  title: string;
  /** Small label above the title (e.g. "Séquence 3"); never part of the saved title. */
  eyebrow?: string;
  /** Editable when set: saved once, on Enter or when the field loses focus. */
  onSave?: (title: string) => void;
}

export function PrimitiveTitle({ title, eyebrow, onSave }: PrimitiveTitleProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(title);
  const [savedTitle, setSavedTitle] = useState(title);
  // Escape blurs the field without saving the draft.
  const isCancelling = useRef(false);
  // A new title from the server (AI rewrite, another device) replaces the draft.
  if (title !== savedTitle) {
    setSavedTitle(title);
    setDraft(title);
  }

  const commit = () => {
    if (isCancelling.current) {
      isCancelling.current = false;
      return;
    }
    const next = draft.trim();
    if (!next) setDraft(title);
    else if (next !== title) onSave?.(next);
  };

  const titleClass = 'text-lg font-semibold tracking-tight text-white/90';

  return (
    <div className="min-w-0 flex-1">
      {eyebrow && <p className="text-subhead text-white/45">{eyebrow}</p>}
      {onSave ? (
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') {
              e.stopPropagation();
              isCancelling.current = true;
              setDraft(title);
              e.currentTarget.blur();
            }
          }}
          enterKeyHint="done"
          aria-label={t('common.title')}
          placeholder={t('common.untitled')}
          className={`!h-auto w-full truncate border-none bg-transparent !p-0 outline-none placeholder:text-white/30 ${titleClass}`}
        />
      ) : (
        <h3 className={`truncate ${titleClass}`}>{title}</h3>
      )}
    </div>
  );
}
