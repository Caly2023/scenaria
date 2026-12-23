import { router } from 'expo-router';

/**
 * Opens a project on its own page. Whatever was open on another project goes:
 * the back button then leads home, never into the previous project.
 */
export function openProject(id: string): void {
  router.dismissTo({ pathname: '/project/[id]', params: { id } });
}
