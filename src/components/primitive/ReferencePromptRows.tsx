import { ImagePlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ListGroup, ListRow } from '../ui/ListGroup';
import { Button } from '../ui/Button';

interface ReferencePromptRowsProps {
  prompts?: { prompt: string; description: string }[];
  onOpen: () => void;
  disabled?: boolean;
}

/** The reference images still to make: two-line rows that open the images sheet. */
export function ReferencePromptRows({ prompts, onOpen, disabled }: ReferencePromptRowsProps) {
  const { t } = useTranslation();

  if (!prompts?.length) {
    return (
      <Button variant="secondary" icon={ImagePlus} onClick={onOpen} disabled={disabled}>
        {t('images.title')}
      </Button>
    );
  }

  return (
    <section className="space-y-2">
      <h4 className="px-1 text-subhead text-white/50">{t('images.title')}</h4>
      <ListGroup>
        {prompts.map((item) => (
          <ListRow key={`${item.description}-${item.prompt}`} icon={ImagePlus} title={item.description} subtitle={item.prompt} onClick={onOpen} disabled={disabled} />
        ))}
      </ListGroup>
    </section>
  );
}
