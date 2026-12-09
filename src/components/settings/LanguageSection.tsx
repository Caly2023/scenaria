import { Check } from 'lucide-react';
import { ListGroup, ListRow } from '../ui/ListGroup';

interface LanguageSectionProps {
  currentLanguage: string;
  onLanguageChange: (lang: string) => void;
  onBack: () => void;
}

// A choice is saved as soon as it is selected.
export function LanguageSection({ currentLanguage, onLanguageChange, onBack }: LanguageSectionProps) {
  return (
    <ListGroup>
      {[
        { value: 'fr', label: 'Français' },
        { value: 'en', label: 'English' },
      ].map((option) => (
        <ListRow
          key={option.value}
          title={option.label}
          chevron={false}
          trailing={currentLanguage.startsWith(option.value) && <Check className="h-5 w-5 text-[#D4AF37]" strokeWidth={2.5} />}
          onClick={() => {
            onLanguageChange(option.value);
            onBack();
          }}
        />
      ))}
    </ListGroup>
  );
}
