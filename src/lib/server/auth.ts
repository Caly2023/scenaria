import 'server-only';
import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';
import firebaseConfig from '../../../firebase-applet-config.json';

/**
 * Server-side verification of Firebase Authentication ID tokens.
 *
 * Firebase ID tokens are JWTs signed by Google. They can be verified with the
 * public keys Google publishes, so no service-account secret is needed.
 * See https://firebase.google.com/docs/auth/admin/verify-id-tokens#verify_id_tokens_using_a_third-party_jwt_library
 */

const FIREBASE_JWKS_URL = new URL(
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
);

// The key set is cached and refreshed by jose between requests.
const firebaseKeys = createRemoteJWKSet(FIREBASE_JWKS_URL);

export interface VerifiedUser {
  uid: string;
  email?: string;
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

export function getBearerToken(authorizationHeader: string | null): string | null {
  if (!authorizationHeader) return null;
  const match = authorizationHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export async function verifyFirebaseIdToken(
  token: string,
  projectId: string = firebaseConfig.projectId,
  keys: JWTVerifyGetKey = firebaseKeys,
): Promise<VerifiedUser> {
  let payload: JWTPayload;
  try {
    ({ payload } = await jwtVerify(token, keys, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
      algorithms: ['RS256'],
    }));
  } catch {
    throw new AuthError('Invalid or expired authentication token');
  }

  if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
    throw new AuthError('Authentication token has no subject');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
  };
}
