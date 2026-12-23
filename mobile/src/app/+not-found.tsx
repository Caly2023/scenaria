import { Redirect } from 'expo-router';

/** An unknown or old link opens the app at its start. */
export default function NotFoundScreen() {
  return <Redirect href="/" />;
}
