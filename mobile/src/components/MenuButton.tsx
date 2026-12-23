import { Keyboard } from 'react-native';
import { useNavigation } from 'expo-router';
import { DrawerActions } from 'expo-router/react-navigation';
import { useTranslation } from 'react-i18next';
import { IconButton } from './IconButton';

/** Opens the drawer, from any page. The keyboard would stay over it: it closes first. */
export function MenuButton() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  return (
    <IconButton
      icon="menu"
      label={t('drawer.openMenu')}
      onPress={() => {
        Keyboard.dismiss();
        navigation.dispatch(DrawerActions.openDrawer());
      }}
    />
  );
}
