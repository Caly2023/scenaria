'use client';

import dynamic from 'next/dynamic';
import { BrandLoader } from '@/components/ui/BrandLoader';

// Client-only: the app relies on localStorage, window and Firebase. The same
// boot screen shows while the bundle loads and while the session is restored.
const App = dynamic(() => import('@/App'), {
  ssr: false,
  loading: () => <BrandLoader />,
});

export default function Page() {
  return <App />;
}
