import type { NextConfig } from 'next';
import firebaseConfig from './firebase-applet-config.json';

const isDev = process.env.NODE_ENV !== 'production';
// Vercel injects its feedback toolbar (vercel.live) into preview deployments only.
const isVercelPreview = process.env.VERCEL_ENV === 'preview';

/**
 * Content Security Policy, shipped as Report-Only: violations are logged in the browser console without
 * blocking anything. Switch the header name to `Content-Security-Policy` once a few days of normal use
 * (sign-in, Firestore, image upload, dictation) show no report.
 *
 * What the app loads:
 * - Firebase Auth (Google sign-in popup): gapi from apis.google.com, a hidden iframe on the auth domain,
 *   REST calls to identitytoolkit / securetoken.
 * - Firestore: firestore.googleapis.com (WebChannel over fetch/XHR).
 * - Cloudinary: unsigned uploads to api.cloudinary.com, images from res.cloudinary.com.
 * - Google profile photos: *.googleusercontent.com.
 * - Fonts are self-hosted by next/font ('self'). If Google Fonts are still loaded with a CSS @import,
 *   add https://fonts.googleapis.com to style-src and https://fonts.gstatic.com to font-src.
 */
const authOrigin = `https://${firebaseConfig.authDomain}`;
const vercelLive = isVercelPreview ? ' https://vercel.live' : '';

const csp = [
  "default-src 'self'",
  // Next.js App Router inlines its bootstrap scripts; React needs eval in development only.
  `script-src 'self' 'unsafe-inline' https://apis.google.com${isDev ? " 'unsafe-eval'" : ''}${vercelLive}`,
  // motion and React `style` props write inline styles.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com https://*.googleusercontent.com",
  "font-src 'self' data:",
  [
    "connect-src 'self'",
    'https://identitytoolkit.googleapis.com',
    'https://securetoken.googleapis.com',
    'https://firestore.googleapis.com',
    'https://api.cloudinary.com',
    'https://res.cloudinary.com',
    // Firebase emulators (npm run dev:emulators) and the dev server's hot reload socket.
    isDev ? 'http://127.0.0.1:9099 http://127.0.0.1:8080 ws://localhost:* ws://127.0.0.1:*' : '',
    vercelLive.trim(),
  ]
    .filter(Boolean)
    .join(' '),
  // Firebase Auth's hidden iframe (on the emulator in development).
  `frame-src ${authOrigin}${isDev ? ' http://127.0.0.1:9099' : ''}${vercelLive}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "media-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy-Report-Only', value: csp },
  // Enforced now: the directives above that cannot break the app.
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Dictation (Web Speech API) needs the microphone; nothing uses the camera or location.
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=(), browsing-topics=()' },
  // signInWithPopup keeps a handle on the Google sign-in popup.
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,

  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      {
        // The browser must always revalidate the service worker script, or updates stall for up to 24 h.
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
        ],
      },
    ];
  },
};

export default nextConfig;
