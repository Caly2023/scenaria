import { Check } from 'lucide-react';
import { ListGroup, ListRow } from '../ui/ListGroup';

const LANGUAGES = [
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
];

/** A choice is saved as soon as it is tapped. */
export function LanguageSection({ currentLanguage, onLanguageChange }: { currentLanguage: string; onLanguageChange: (lang: string) => void }) {
  return (
    <ListGroup>
      {LANGUAGES.map((option) => {
        const isCurrent = currentLanguage.startsWith(option.value);
        return (
          <ListRow
            key={option.value}
            title={<span lang={option.value}>{option.label}</span>}
            chevron={false}
            current={isCurrent}
            trailing={isCurrent && <Check className="h-5 w-5 text-gold" strokeWidth={2.5} />}
            onClick={() => onLanguageChange(option.value)}
          />
        );
      })}
    </ListGroup>
  );
}
