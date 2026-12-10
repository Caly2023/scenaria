import { useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useIsMobile } from '@/hooks/useIsMobile';
import { IconButton } from '../ui/IconButton';
import { Spinner } from '../ui/Spinner';
import { Sheet } from '../ui/Sheet';
import { ListGroup, ListRow } from '../ui/ListGroup';
import type { PrimitiveAction } from './types';

/** A card's actions: icon buttons on desktop, "⋯" and an action sheet on phones. */
export function PrimitiveActions({ title, actions }: { title: string; actions: PrimitiveAction[] }) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [isOpen, setIsOpen] = useState(false);

  if (actions.length === 0) return null;

  if (!isMobile) {
    return (
      <div className="flex flex-shrink-0 items-center gap-0.5">
        {actions.map((action) => (
          <IconButton
            key={action.id}
            label={action.label}
            onClick={action.onSelect}
            disabled={action.disabled || action.busy}
            active={action.active}
            className={action.danger ? 'text-red-400 md:hover:text-red-300' : undefined}
          >
            {action.busy ? <Spinner size={18} /> : <action.icon className="h-[18px] w-[18px]" strokeWidth={1.75} />}
          </IconButton>
        ))}
      </div>
    );
  }

  const regular = actions.filter((action) => !action.danger);
  const dangerous = actions.filter((action) => action.danger);
  const pick = (action: PrimitiveAction) => {
    setIsOpen(false);
    action.onSelect();
  };

  return (
    <>
      <IconButton label={t('common.moreActions')} onClick={() => setIsOpen(true)} className="-mr-2">
        <MoreHorizontal className="h-5 w-5" />
      </IconButton>
      <Sheet isOpen={isOpen} onClose={() => setIsOpen(false)} title={title || t('common.untitled')} size="auto">
        <div className="space-y-4">
          {regular.length > 0 && (
            <ListGroup>
              {regular.map((action) => (
                <ListRow
                  key={action.id}
                  icon={action.icon}
                  title={action.label}
                  chevron={false}
                  disabled={action.disabled || action.busy}
                  trailing={action.busy ? <Spinner size={18} className="text-white/50" /> : undefined}
                  onClick={() => pick(action)}
                />
              ))}
            </ListGroup>
          )}
          {dangerous.length > 0 && (
            <ListGroup>
              {dangerous.map((action) => (
                <ListRow key={action.id} icon={action.icon} title={action.label} danger chevron={false} onClick={() => pick(action)} />
              ))}
            </ListGroup>
          )}
        </div>
      </Sheet>
    </>
  );
}
