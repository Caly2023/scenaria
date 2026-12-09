import { Contrast, MoveHorizontal, Type } from 'lucide-react';
import { ListGroup, ListRow } from '../ui/ListGroup';
import { Switch } from '../ui/Switch';

interface AccessibilitySettings {
  highContrast: boolean;
  largeText: boolean;
  reducedMotion: boolean;
}

interface AccessibilitySectionProps {
  settings: AccessibilitySettings;
  onToggle: (key: keyof AccessibilitySettings) => void;
}

const ITEMS = [
  { key: 'highContrast' as const, label: 'Contraste élevé', icon: Contrast },
  { key: 'largeText' as const, label: 'Texte agrandi', icon: Type },
  { key: 'reducedMotion' as const, label: 'Animations réduites', icon: MoveHorizontal },
];

// Each switch is saved as soon as it is toggled.
export function AccessibilitySection({ settings, onToggle }: AccessibilitySectionProps) {
  return (
    <ListGroup>
      {ITEMS.map((item) => (
        <ListRow
          key={item.key}
          icon={item.icon}
          title={item.label}
          chevron={false}
          trailing={<Switch checked={settings[item.key]} />}
          onClick={() => onToggle(item.key)}
        />
      ))}
    </ListGroup>
  );
}
