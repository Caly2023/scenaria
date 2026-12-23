import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Scenaria mobile. Native folders (ios/, android/) are generated from this file
 * at build time (Continuous Native Generation): never edit them by hand.
 *
 * Firebase needs the two files of the iOS and Android apps registered in the
 * Firebase console (project gen-lang-client-0147694502). On Expo's build
 * servers they come from file environment variables; locally from ./firebase/.
 * See README.md.
 */
const GOOGLE_SERVICES_PLIST = process.env.GOOGLE_SERVICES_PLIST ?? './firebase/GoogleService-Info.plist';
const GOOGLE_SERVICES_JSON = process.env.GOOGLE_SERVICES_JSON ?? './firebase/google-services.json';

const BACKGROUND = '#020202';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Scenaria',
  slug: 'scenaria',
  scheme: 'scenaria',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: BACKGROUND,
  ios: {
    bundleIdentifier: 'app.scenaria.mobile',
    supportsTablet: true,
    usesAppleSignIn: true,
    googleServicesFile: GOOGLE_SERVICES_PLIST,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: 'app.scenaria.mobile',
    googleServicesFile: GOOGLE_SERVICES_JSON,
    adaptiveIcon: {
      backgroundColor: BACKGROUND,
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: true,
  },
  plugins: [
    'expo-router',
    ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 160, backgroundColor: BACKGROUND }],
    // Firebase Apple SDK 13+ ships through Swift Package Manager: dynamic frameworks on iOS.
    ['expo-build-properties', { ios: { useFrameworks: 'dynamic' } }],
    '@react-native-firebase/app',
    '@react-native-firebase/auth',
    // Reads its client IDs from the Firebase files above.
    '@react-native-google-signin/google-signin',
    'expo-apple-authentication',
    ['expo-localization', { supportedLocales: { ios: ['fr', 'en'], android: ['fr', 'en'] } }],
    'expo-sqlite',
    'expo-image',
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    /** The Scenaria web server: the AI flows live at /api/genkit/<flow>. */
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'https://scenaria-liard.vercel.app',
  },
});
