import { View } from 'react-native';
import { Host, Icon } from '@expo/ui';

/**
 * Monochrome system icons: SF Symbols on iPhone, Material Symbols on Android,
 * never inside a grey box (Scenaria's icon rule).
 */
const ICONS = {
  menu: Icon.select({ ios: 'line.3.horizontal', android: import('@expo/material-symbols/menu.xml') }),
  newIdea: Icon.select({ ios: 'square.and.pencil', android: import('@expo/material-symbols/edit_square.xml') }),
  more: Icon.select({ ios: 'ellipsis', android: import('@expo/material-symbols/more_horiz.xml') }),
  close: Icon.select({ ios: 'xmark', android: import('@expo/material-symbols/close.xml') }),
  send: Icon.select({ ios: 'arrow.up', android: import('@expo/material-symbols/arrow_upward.xml') }),
  down: Icon.select({ ios: 'arrow.down', android: import('@expo/material-symbols/arrow_downward.xml') }),
  settings: Icon.select({ ios: 'gearshape', android: import('@expo/material-symbols/settings.xml') }),
  chevron: Icon.select({ ios: 'chevron.right', android: import('@expo/material-symbols/chevron_right.xml') }),
  doctor: Icon.select({ ios: 'bubble.left.and.text.bubble.right', android: import('@expo/material-symbols/chat_bubble.xml') }),
  stage: Icon.select({ ios: 'doc.text', android: import('@expo/material-symbols/description.xml') }),
  check: Icon.select({ ios: 'checkmark', android: import('@expo/material-symbols/check.xml') }),
  questions: Icon.select({ ios: 'checklist', android: import('@expo/material-symbols/checklist.xml') }),
  copy: Icon.select({ ios: 'doc.on.doc', android: import('@expo/material-symbols/content_copy.xml') }),
  rename: Icon.select({ ios: 'pencil', android: import('@expo/material-symbols/edit.xml') }),
  remove: Icon.select({ ios: 'trash', android: import('@expo/material-symbols/delete.xml') }),
  signOut: Icon.select({ ios: 'rectangle.portrait.and.arrow.right', android: import('@expo/material-symbols/logout.xml') }),
  offline: Icon.select({ ios: 'icloud.slash', android: import('@expo/material-symbols/cloud_off.xml') }),
} as const;

export type IconName = keyof typeof ICONS;

/** Only drawn: the button or row around it takes the touch and speaks for it. */
export function NativeIcon({ name, size = 22, color }: { name: IconName; size?: number; color: string }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Host matchContents>
        <Icon name={ICONS[name]} size={size} color={color} />
      </Host>
    </View>
  );
}
