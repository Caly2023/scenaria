import { Host, Icon } from '@expo/ui';

/**
 * Monochrome system icons: SF Symbols on iPhone, Material Symbols on Android,
 * never inside a grey box (Scenaria's icon rule).
 */
export const ICONS = {
  menu: Icon.select({ ios: 'line.3.horizontal', android: import('@expo/material-symbols/menu.xml') }),
  newIdea: Icon.select({ ios: 'square.and.pencil', android: import('@expo/material-symbols/edit_square.xml') }),
  send: Icon.select({ ios: 'arrow.up', android: import('@expo/material-symbols/arrow_upward.xml') }),
  stop: Icon.select({ ios: 'stop.fill', android: import('@expo/material-symbols/stop.xml') }),
  settings: Icon.select({ ios: 'gearshape', android: import('@expo/material-symbols/settings.xml') }),
  chevron: Icon.select({ ios: 'chevron.right', android: import('@expo/material-symbols/chevron_right.xml') }),
  doctor: Icon.select({ ios: 'bubble.left.and.text.bubble.right', android: import('@expo/material-symbols/chat_bubble.xml') }),
  stage: Icon.select({ ios: 'doc.text', android: import('@expo/material-symbols/description.xml') }),
  check: Icon.select({ ios: 'checkmark', android: import('@expo/material-symbols/check.xml') }),
  questions: Icon.select({ ios: 'checklist', android: import('@expo/material-symbols/checklist.xml') }),
  offline: Icon.select({ ios: 'icloud.slash', android: import('@expo/material-symbols/cloud_off.xml') }),
  close: Icon.select({ ios: 'xmark', android: import('@expo/material-symbols/close.xml') }),
} as const;

export type IconName = keyof typeof ICONS;

export function NativeIcon({ name, size = 22, color }: { name: IconName; size?: number; color: string }) {
  return (
    <Host matchContents>
      <Icon name={ICONS[name]} size={size} color={color} />
    </Host>
  );
}
