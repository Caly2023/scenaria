import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { ListGroup, ListRow } from '../ui/ListGroup';

type ThemeMode = 'dark' | 'light' | 'system';

interface ThemeSectionProps {
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  onBack: () => void;
}

// A choice is saved as soon as it is selected.
export function ThemeSection({ theme, onThemeChange, onBack }: ThemeSectionProps) {
  return (
    <ListGroup>
      {[
        { value: 'dark' as ThemeMode, label: 'Sombre', icon: Moon },
        { value: 'light' as ThemeMode, label: 'Clair', icon: Sun },
        { value: 'system' as ThemeMode, label: 'Système', icon: Monitor },
      ].map((option) => (
        <ListRow
          key={option.value}
          icon={option.icon}
          title={option.label}
          chevron={false}
          trailing={theme === option.value && <Check className="h-5 w-5 text-[#D4AF37]" strokeWidth={2.5} />}
          onClick={() => {
            onThemeChange(option.value);
            onBack();
          }}
        />
      ))}
    </ListGroup>
  );
}
