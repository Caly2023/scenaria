import { describe, it, expect, beforeAll } from 'vitest';
import { SignJWT, generateKeyPair, exportJWK, createLocalJWKSet, type JWTVerifyGetKey } from 'jose';
import { getBearerToken, verifyFirebaseIdToken, AuthError } from '../auth';

const PROJECT_ID = 'test-project';
let privateKey: CryptoKey;
let otherPrivateKey: CryptoKey;
let keys: JWTVerifyGetKey;

async function makeToken(
  claims: Record<string, unknown> = {},
  opts: { issuer?: string; audience?: string; expiresIn?: string; key?: CryptoKey; subject?: string | null } = {},
) {
  let jwt = new SignJWT({ email: 'writer@example.com', ...claims })
    .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
    .setIssuer(opts.issuer ?? `https://securetoken.google.com/${PROJECT_ID}`)
    .setAudience(opts.audience ?? PROJECT_ID)
    .setIssuedAt()
    .setExpirationTime(opts.expiresIn ?? '1h');
  if (opts.subject !== null) jwt = jwt.setSubject(opts.subject ?? 'user-123');
  return jwt.sign(opts.key ?? privateKey);
}

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  const other = await generateKeyPair('RS256');
  privateKey = pair.privateKey;
  otherPrivateKey = other.privateKey;
  const jwk = await exportJWK(pair.publicKey);
  keys = createLocalJWKSet({ keys: [{ ...jwk, kid: 'test-key', alg: 'RS256' }] });
});

describe('getBearerToken', () => {
  it('extracts the token from a Bearer header', () => {
    expect(getBearerToken('Bearer abc.def.ghi')).toBe('abc.def.ghi');
    expect(getBearerToken('bearer   abc')).toBe('abc');
  });

  it('returns null when the header is missing or malformed', () => {
    expect(getBearerToken(null)).toBeNull();
    expect(getBearerToken('Basic abc')).toBeNull();
    expect(getBearerToken('Bearer')).toBeNull();
  });
});

describe('verifyFirebaseIdToken', () => {
  it('accepts a valid Firebase ID token', async () => {
    const user = await verifyFirebaseIdToken(await makeToken(), PROJECT_ID, keys);
    expect(user).toEqual({ uid: 'user-123', email: 'writer@example.com' });
  });

  it('rejects a token for another Firebase project', async () => {
    const token = await makeToken({}, { audience: 'other-project' });
    await expect(verifyFirebaseIdToken(token, PROJECT_ID, keys)).rejects.toBeInstanceOf(AuthError);
  });

  it('rejects a token from another issuer', async () => {
    const token = await makeToken({}, { issuer: 'https://evil.example.com' });
    await expect(verifyFirebaseIdToken(token, PROJECT_ID, keys)).rejects.toBeInstanceOf(AuthError);
  });

  it('rejects an expired token', async () => {
    const token = await makeToken({}, { expiresIn: '-1m' });
    await expect(verifyFirebaseIdToken(token, PROJECT_ID, keys)).rejects.toBeInstanceOf(AuthError);
  });

  it('rejects a token signed with an unknown key', async () => {
    const token = await makeToken({}, { key: otherPrivateKey });
    await expect(verifyFirebaseIdToken(token, PROJECT_ID, keys)).rejects.toBeInstanceOf(AuthError);
  });

  it('rejects a token without a subject', async () => {
    const token = await makeToken({}, { subject: null });
    await expect(verifyFirebaseIdToken(token, PROJECT_ID, keys)).rejects.toBeInstanceOf(AuthError);
  });

  it('rejects garbage', async () => {
    await expect(verifyFirebaseIdToken('not-a-jwt', PROJECT_ID, keys)).rejects.toBeInstanceOf(AuthError);
  });
});
