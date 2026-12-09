/**
 * Firestore security rules tests. They need the Firestore emulator:
 *   npm run test:rules
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, collection, getDocs, query, where } from 'firebase/firestore';

let env: RulesTestEnvironment;

const OWNER = 'owner-uid';
const COLLAB = 'collab-uid';
const STRANGER = 'stranger-uid';

const db = (uid: string | null) =>
  (uid ? env.authenticatedContext(uid, { email: `${uid}@example.com`, email_verified: true }) : env.unauthenticatedContext()).firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-scenaria-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const admin = ctx.firestore();
    await setDoc(doc(admin, 'projects/p1'), {
      metadata: { title: 'Mon film' },
      ownerId: OWNER,
      collaborators: [OWNER, COLLAB],
      updatedAt: 1,
    });
    await setDoc(doc(admin, 'projects/p1/characters/c1'), { name: 'Awa', projectId: 'p1' });
    await setDoc(doc(admin, 'projects/p1/brief_primitives/b1'), { title: 'Logline', projectId: 'p1' });
    await setDoc(doc(admin, 'users/' + STRANGER), { role: 'user' });
  });
});

describe('projects', () => {
  it('owner and collaborators can read, strangers and anonymous users cannot', async () => {
    await assertSucceeds(getDoc(doc(db(OWNER), 'projects/p1')));
    await assertSucceeds(getDoc(doc(db(COLLAB), 'projects/p1')));
    await assertFails(getDoc(doc(db(STRANGER), 'projects/p1')));
    await assertFails(getDoc(doc(db(null), 'projects/p1')));
  });

  it("lists only the user's own projects", async () => {
    await assertSucceeds(getDocs(query(collection(db(STRANGER), 'projects'), where('collaborators', 'array-contains', STRANGER))));
    await assertFails(getDocs(collection(db(STRANGER), 'projects')));
  });

  it('a project must be created with its creator as owner and collaborator', async () => {
    await assertSucceeds(setDoc(doc(db(STRANGER), 'projects/p2'), { ownerId: STRANGER, collaborators: [STRANGER] }));
    await assertFails(setDoc(doc(db(STRANGER), 'projects/p3'), { ownerId: OWNER, collaborators: [OWNER, STRANGER] }));
    await assertFails(setDoc(doc(db(STRANGER), 'projects/p4'), { ownerId: STRANGER, collaborators: [] }));
  });

  it('collaborators can edit content but not ownership', async () => {
    await assertSucceeds(updateDoc(doc(db(COLLAB), 'projects/p1'), { 'metadata.title': 'Nouveau titre' }));
    await assertFails(updateDoc(doc(db(COLLAB), 'projects/p1'), { ownerId: COLLAB }));
    await assertFails(updateDoc(doc(db(COLLAB), 'projects/p1'), { collaborators: [COLLAB, STRANGER] }));
    await assertSucceeds(updateDoc(doc(db(OWNER), 'projects/p1'), { collaborators: [OWNER] }));
  });

  it('strangers cannot edit, and only the owner can delete', async () => {
    await assertFails(updateDoc(doc(db(STRANGER), 'projects/p1'), { 'metadata.title': 'Piraté' }));
    await assertFails(deleteDoc(doc(db(COLLAB), 'projects/p1')));
    await assertFails(deleteDoc(doc(db(STRANGER), 'projects/p1')));
    await assertSucceeds(deleteDoc(doc(db(OWNER), 'projects/p1')));
  });
});

describe('project subcollections', () => {
  it('members can read, write and delete; strangers cannot', async () => {
    for (const uid of [OWNER, COLLAB]) {
      await assertSucceeds(getDoc(doc(db(uid), 'projects/p1/characters/c1')));
      await assertSucceeds(updateDoc(doc(db(uid), 'projects/p1/characters/c1'), { name: 'Awa D.' }));
      await assertSucceeds(setDoc(doc(db(uid), `projects/p1/brief_primitives/new-${uid}`), { projectId: 'p1' }));
    }
    await assertSucceeds(deleteDoc(doc(db(COLLAB), 'projects/p1/brief_primitives/b1')));

    const stranger = db(STRANGER);
    await assertFails(getDoc(doc(stranger, 'projects/p1/characters/c1')));
    await assertFails(getDocs(collection(stranger, 'projects/p1/brief_primitives')));
    await assertFails(updateDoc(doc(stranger, 'projects/p1/characters/c1'), { name: 'Piraté' }));
    await assertFails(setDoc(doc(stranger, 'projects/p1/brief_primitives/evil'), { projectId: 'p1' }));
    await assertFails(deleteDoc(doc(stranger, 'projects/p1/characters/c1')));
    await assertFails(getDoc(doc(db(null), 'projects/p1/characters/c1')));
  });

  it('the catch-all subcollection rule also checks membership', async () => {
    await assertSucceeds(setDoc(doc(db(OWNER), 'projects/p1/some_future_stage/x'), { projectId: 'p1' }));
    await assertFails(getDoc(doc(db(STRANGER), 'projects/p1/some_future_stage/x')));
  });

  it('primitives cannot be created under a project that does not exist', async () => {
    await assertFails(setDoc(doc(db(STRANGER), 'projects/ghost/brief_primitives/x'), { projectId: 'ghost' }));
  });

  it('a project and its first primitives can be created in one batch', async () => {
    const fs = db(STRANGER);
    const batch = writeBatch(fs);
    batch.set(doc(fs, 'projects/new'), { ownerId: STRANGER, collaborators: [STRANGER], metadata: { title: 'T' } });
    batch.set(doc(fs, 'projects/new/brief_primitives/logline'), { projectId: 'new', title: 'Logline' });
    batch.set(doc(fs, 'projects/new/brief_primitives/synopsis'), { projectId: 'new', title: 'Synopsis' });
    await assertSucceeds(batch.commit());
  });
});

describe('users', () => {
  it('a user cannot promote themselves to admin', async () => {
    await assertFails(updateDoc(doc(db(STRANGER), 'users/' + STRANGER), { role: 'admin' }));
    await assertSucceeds(updateDoc(doc(db(STRANGER), 'users/' + STRANGER), { displayName: 'Moi' }));
    await assertFails(setDoc(doc(db(COLLAB), 'users/' + COLLAB), { role: 'admin' }));
  });

  it("a user cannot read someone else's profile", async () => {
    await assertFails(getDoc(doc(db(OWNER), 'users/' + STRANGER)));
  });
});
