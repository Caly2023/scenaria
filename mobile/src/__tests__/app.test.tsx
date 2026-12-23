import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Alert, type AlertButton } from 'react-native';
import { router } from 'expo-router';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { Primitive, Project } from '@/features/projects/model';
import type { BottomSheetMethods, BottomSheetProps } from '@expo/ui/community/bottom-sheet';
import { forgetDoctor } from '@/features/doctor/session';
import { createProject, deleteProject, renameProject } from '@/features/projects/data';
import { SignInCancelled, deleteAccount, signOut } from '@/lib/auth';

/** The real screens on the real routes, with the phone and the servers around them replaced. */

const mockSaved = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => mockSaved.get(key) ?? null,
    setItemSync: (key: string, value: string) => void mockSaved.set(key, value),
    removeItemSync: (key: string) => void mockSaved.delete(key),
    getAllKeysSync: () => [...mockSaved.keys()],
  },
}));
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'fr' }] }));
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@react-native-community/netinfo/jest/netinfo-mock.js'));
jest.mock('react-native-keyboard-controller', () => jest.requireActual('react-native-keyboard-controller/jest'));
// The phone draws the real one, over the app: here, its content while it is open, and « swipe » when a swipe can close it.
jest.mock('@expo/ui/community/bottom-sheet', () => {
  const { Fragment, createElement, useImperativeHandle, useState } = jest.requireActual<typeof import('react')>('react');
  const { Pressable } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    BottomSheet: ({ ref, children, enablePanDownToClose, onClose }: BottomSheetProps) => {
      const [isOpen, setIsOpen] = useState(false);
      const close = () => {
        setIsOpen(false);
        if (isOpen) onClose?.();
      };
      useImperativeHandle(ref, () => ({ present: () => setIsOpen(true), close }) as BottomSheetMethods);
      if (!isOpen) return null;
      return createElement(Fragment, null, children, enablePanDownToClose && createElement(Pressable, { accessibilityLabel: 'swipe', onPress: close }));
    },
  };
});
jest.mock('@/components/NativeIcon', () => ({ NativeIcon: () => null }));
jest.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('@react-native-firebase/firestore', () => ({}));
jest.mock('@/features/doctor/context', () => ({ loadProjectSnapshot: () => Promise.resolve({}), formatDoctorContext: () => '' }));
jest.mock('@/lib/api', () => ({ callFlow: jest.fn(() => new Promise(() => undefined)), newId: () => `id-${Math.random()}` }));

let mockUser: { uid: string; displayName: string; email: string; photoURL: null } | null;
jest.mock('@/lib/auth', () => ({
  useAuthUser: () => mockUser,
  accountName: () => 'Awa',
  isAppleSignInAvailable: () => Promise.resolve(false),
  signInWithGoogle: jest.fn(),
  signInWithApple: jest.fn(),
  signOut: jest.fn(),
  deleteAccount: jest.fn(),
  deletionProvider: () => 'Google',
  SignInCancelled: class extends Error {},
  WrongAccount: class extends Error {},
}));

const project = (id: string, title: string, more: Partial<Project> = {}): Project => ({
  id,
  title,
  logline: '',
  genre: '',
  format: 'Auto',
  activeStage: 'Project Brief',
  validatedStages: [],
  ownerId: 'me',
  updatedAt: 0,
  ...more,
});
const mockProjects = [project('A', 'Le phare'), project('B', 'La tempête', { ownerId: 'someone-else' })];
let mockBlocks: Primitive[] = [];
jest.mock('@/features/projects/data', () => ({
  useProjects: () => ({ data: mockProjects, loading: false, error: null, retry: jest.fn() }),
  useProject: (id: string) => ({ data: mockProjects.find((p) => p.id === id) ?? null, loading: false, error: null, retry: jest.fn() }),
  useStageBlocks: () => ({ data: mockBlocks, loading: false, error: null, retry: jest.fn() }),
  createProject: jest.fn(),
  renameProject: jest.fn(() => Promise.resolve()),
  deleteProject: jest.fn(() => Promise.resolve()),
  deleteUserData: jest.fn(),
}));

const open = (url = '/') => renderRouter('src/app', { initialUrl: url });
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const back = () => act(async () => router.back());
/** Taps a button of the last native alert. */
const answer = async (label: string) => {
  const buttons = (jest.mocked(Alert.alert).mock.lastCall?.[2] ?? []) as AlertButton[];
  await act(async () => buttons.find((button) => button.text === label)?.onPress?.());
};
const conversation = [
  { id: '1', role: 'user', content: 'Un phare' },
  { id: '2', role: 'model', content: 'Qui le garde ?' },
  { id: '3', role: 'user', content: 'Léa' },
  { id: '4', role: 'model', content: 'Depuis quand ?', questions: [{ question: 'Depuis quand ?', options: ['Un an', 'Toujours'] }] },
];
const saveDiscovery = (more: object = {}) =>
  mockSaved.set('scenaria:discovery:me', JSON.stringify({ idea: 'Un phare', messages: conversation, extracted: null, pendingJobId: null, updatedAt: Date.now(), ...more }));

beforeEach(() => {
  mockUser = { uid: 'me', displayName: 'Awa', email: 'awa@exemple.fr', photoURL: null };
  mockBlocks = [];
  forgetDoctor();
  mockSaved.clear();
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

describe('finding one’s way', () => {
  it('shows only the sign-in page to someone signed out', async () => {
    mockUser = null;
    const app = await open('/project/A');
    expect(app.getPathname()).toBe('/sign-in');
    expect(screen.getByRole('button', { name: 'Continuer avec Google' })).toBeOnTheScreen();
  });

  it('goes from one project to another without piling them up', async () => {
    const app = await open();
    await press('Le phare');
    expect(app.getPathname()).toBe('/project/A');
    await press(/Docteur Scénario/);
    expect(app.getPathname()).toBe('/project/A/doctor');
    await press('La tempête');
    expect(app.getPathname()).toBe('/project/B');
    await back();
    expect(app.getPathname()).toBe('/');
  });

  it('keeps each stage and the Doctor once in the back stack', async () => {
    mockBlocks = [{ id: 'b1', title: 'Le départ', content: 'Léa part.', primitiveType: '', order: 1 }];
    const app = await open('/project/A');
    await press(/^Traitement/);
    await press('Demander au Docteur');
    expect(app.getPathnameWithParams()).toBe('/project/A/doctor?stage=Treatment');
    await act(async () => router.push('/project/A/Story Bible'));
    await press('Demander au Docteur');
    expect(app.getPathnameWithParams()).toBe('/project/A/doctor?stage=Story+Bible');
    const visited: string[] = [];
    while (router.canGoBack()) {
      await back();
      visited.push(app.getPathname());
    }
    expect(visited).toEqual(['/project/A/Story Bible', '/project/A/Treatment', '/project/A', '/']);
  });

  it('puts the project’s page under a direct link', async () => {
    const app = await open('/project/A/doctor');
    await back();
    expect(app.getPathname()).toBe('/project/A');
    await back();
    expect(app.getPathname()).toBe('/');
  });

  it('opens the start page for a link it does not know', async () => {
    const app = await open('/ailleurs');
    expect(app.getPathname()).toBe('/');
  });

  it('says it when a project is gone, with a way home', async () => {
    const app = await open('/project/gone');
    await press('Retour à l’accueil');
    expect(app.getPathname()).toBe('/');
  });
});

describe('a new idea', () => {
  const extracted = { metadata: { title: 'Le phare', format: 'Short Film', genre: 'Drame' }, logline: 'Une gardienne seule.' };

  it('asks before erasing a conversation', async () => {
    saveDiscovery();
    await open();
    await press('Recommencer');
    expect(screen.getByText('Qui le garde ?')).toBeOnTheScreen();
    await answer('Recommencer');
    expect(screen.queryByText('Qui le garde ?')).toBeNull();
    expect(screen.getByText(/^Quelle histoire/)).toBeOnTheScreen();
  });

  it('keeps everything when the project is refused, then opens it once created', async () => {
    saveDiscovery({ extracted });
    jest.mocked(createProject).mockReturnValueOnce({ id: 'A', committed: Promise.reject(new Error('refused')) });
    const app = await open();
    await press('Créer le projet');
    expect(screen.getByText('Le projet n’a pas pu être créé. Réessayez.')).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/');

    jest.mocked(createProject).mockReturnValueOnce({ id: 'A', committed: Promise.resolve() });
    await press('Créer le projet');
    expect(app.getPathname()).toBe('/project/A');
    expect(mockSaved.has('scenaria:discovery:me')).toBe(false);
  });

  it('lets each line of the project sheet be corrected', async () => {
    saveDiscovery({ extracted });
    await open();
    await press('Format, Court métrage');
    await fireEvent.press(screen.getByRole('radio', { name: 'Série' }));
    expect(screen.getByRole('button', { name: 'Format, Série' })).toBeOnTheScreen();
    await press('Ton, À compléter');
    await fireEvent.changeText(screen.getByLabelText('Ton'), 'Sombre');
    await press('Enregistrer');
    expect(screen.getByRole('button', { name: 'Ton, Sombre' })).toBeOnTheScreen();
  });

  it('does not lose to a swipe what is being written', async () => {
    saveDiscovery({ extracted });
    await open();
    await press('Logline, Une gardienne seule.');
    expect(screen.getByLabelText('swipe')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Logline'), 'Une gardienne et son double.');
    expect(screen.queryByLabelText('swipe')).toBeNull();
    await press('Annuler');
    expect(screen.getByRole('button', { name: 'Logline, Une gardienne seule.' })).toBeOnTheScreen();
    // The next sheet starts free again.
    await press('Genre, Drame');
    await fireEvent.press(screen.getByLabelText('swipe'));
    expect(screen.queryByLabelText('Genre')).toBeNull();
  });

  it('forgets a refusal once the sheet is corrected', async () => {
    saveDiscovery({ extracted });
    jest.mocked(createProject).mockReturnValueOnce({ id: 'A', committed: Promise.reject(new Error('refused')) });
    await open();
    await press('Créer le projet');
    await press('Format, Court métrage');
    await fireEvent.press(screen.getByRole('radio', { name: 'Série' }));
    expect(screen.queryByText('Le projet n’a pas pu être créé. Réessayez.')).toBeNull();
  });

  it('does not send a message the server would refuse', async () => {
    await open();
    const field = screen.getByLabelText('Votre idée…');
    await fireEvent.changeText(field, 'a'.repeat(100_001));
    expect(screen.getByText('Message trop long. Envoyez-le en deux fois.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Envoyer' })).toBeDisabled();
    await fireEvent.changeText(field, 'a'.repeat(100_000));
    expect(screen.getByRole('button', { name: 'Envoyer' })).toBeEnabled();
  });

  it('gathers the answers to the questions in one message', async () => {
    saveDiscovery();
    await open();
    await press('Répondre à la question');
    await fireEvent.press(screen.getByRole('radio', { name: 'Toujours' }));
    expect(screen.getByRole('radio', { name: 'Toujours' })).toBeChecked();
    // The composer has its own « Envoyer »: the sheet's is the last one.
    await fireEvent.press(screen.getAllByRole('button', { name: 'Envoyer' })[1]);
    expect(screen.queryByRole('radio', { name: 'Toujours' })).toBeNull();
    expect(screen.getByText('Toujours')).toBeOnTheScreen();
    expect(screen.getByLabelText('L’assistant écrit…')).toBeOnTheScreen();
  });

  it('goes back to the conversation without losing it', async () => {
    saveDiscovery({ extracted });
    await open();
    expect(screen.queryByLabelText('Votre message…')).toBeNull();
    await press('Continuer la discussion');
    expect(screen.getByLabelText('Votre message…')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Préparer la fiche projet' })).toBeOnTheScreen();
  });
});

describe('a project', () => {
  it('is renamed from its page', async () => {
    await open('/project/A');
    await press('Renommer ou supprimer');
    await press('Renommer');
    await fireEvent.changeText(screen.getByLabelText('Renommer'), '  Le grand phare ');
    await press('Enregistrer');
    expect(renameProject).toHaveBeenCalledWith('A', 'Le grand phare');
  });

  it('is also renamed from the menu, with a long press', async () => {
    await open();
    await fireEvent(screen.getByRole('button', { name: 'La tempête' }), 'longPress');
    await press('Renommer');
    await fireEvent.changeText(screen.getByLabelText('Renommer'), 'L’orage');
    await press('Enregistrer');
    expect(renameProject).toHaveBeenCalledWith('B', 'L’orage');
  });

  it('is deleted only once confirmed, and leaves its page', async () => {
    const app = await open('/project/A');
    await press('Renommer ou supprimer');
    await press('Supprimer');
    expect(deleteProject).not.toHaveBeenCalled();
    await answer('Supprimer');
    expect(deleteProject).toHaveBeenCalledWith('A');
    expect(app.getPathname()).toBe('/');
  });

  it('can only be deleted by its owner', async () => {
    await open('/project/B');
    await press('Renommer ou supprimer');
    expect(screen.getByRole('button', { name: 'Renommer' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Supprimer' })).toBeNull();
  });
});

describe('the Script Doctor', () => {
  const change = { toolRequest: { name: 'delete_primitives', ref: 'r1', input: { stage: 'Treatment', ids: ['b1'] } } };
  const waiting = [
    { id: 'q', role: 'user', content: 'Enlève le départ', status: 'done' },
    { id: 'a', role: 'assistant', content: 'Il ralentit l’histoire.', status: 'awaiting', turns: [{ role: 'model', content: [{ text: 'Il ralentit l’histoire.' }, change] }] },
  ];

  it('says what it wants to change, and waits', async () => {
    mockBlocks = [{ id: 'b1', title: 'Le départ', content: '', primitiveType: '', order: 1 }];
    mockSaved.set('scenaria:doctor:A', JSON.stringify(waiting));
    await open('/project/A');
    expect(screen.getByRole('button', { name: 'Docteur Scénario, Attend votre accord' })).toBeOnTheScreen();
    await press(/Docteur Scénario/);
    expect(screen.getByText('Supprimer 1 élément de « Traitement » ?')).toBeOnTheScreen();
    expect(screen.getByText('Le départ')).toBeOnTheScreen();
    await press('Refuser');
    expect(screen.queryByText('Supprimer 1 élément de « Traitement » ?')).toBeNull();
    expect(screen.getByText('Modification refusée.')).toBeOnTheScreen();
  });

  it('starts from a stage with ideas of what to ask', async () => {
    await open('/project/A/Treatment');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Demander au Docteur' })[0]);
    await press('Écris une première version de « Traitement »');
    expect(screen.getByLabelText('Le Docteur réfléchit…')).toBeOnTheScreen();
  });
});

describe('the settings', () => {
  it('sign out only once confirmed, and forget the conversations', async () => {
    saveDiscovery();
    await open('/settings');
    await press('Se déconnecter');
    expect(signOut).not.toHaveBeenCalled();
    await answer('Se déconnecter');
    expect(signOut).toHaveBeenCalled();
    expect(mockSaved.has('scenaria:discovery:me')).toBe(false);
  });

  it('keep everything when the deletion of the account is given up', async () => {
    saveDiscovery();
    jest.mocked(deleteAccount).mockRejectedValueOnce(new SignInCancelled());
    await open('/settings');
    await press('Supprimer mon compte');
    expect(deleteAccount).not.toHaveBeenCalled();
    await answer('Supprimer');
    expect(deleteAccount).toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    expect(mockSaved.has('scenaria:discovery:me')).toBe(true);
    expect(screen.getByRole('button', { name: 'Supprimer mon compte' })).toBeEnabled();
  });

  it('change the language in one tap', async () => {
    await open('/settings');
    await fireEvent.press(screen.getByRole('radio', { name: 'English' }));
    expect(screen.getByText('Settings')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Français' }));
    expect(screen.getByText('Réglages')).toBeOnTheScreen();
  });
});
