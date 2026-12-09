import { auth } from '../../lib/firebase';

export class NotSignedInError extends Error {
  isFatal = true;
  constructor() {
    super('Authentication required: please sign in again.');
    this.name = 'NotSignedInError';
  }
}

/**
 * Headers that authenticate a call to the Genkit API route with the current
 * user's Firebase ID token. getIdToken() refreshes the token when it expires.
 */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new NotSignedInError();
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}
