import type { WorkflowStage } from '../types';
import { stageRegistry } from './stageRegistry';

/** The first stage, opened when a project has no valid saved stage. */
export const DEFAULT_STAGE: WorkflowStage = 'Project Brief';

export interface Route {
  projectId: string | null;
  /** A registered stage id, or null when the hash names none (or an unknown or malformed one). */
  stage: WorkflowStage | null;
}

const PROJECT_ROUTE = /^\/project\/([^/?#]+)(?:\/stage\/([^?#]+))?\/?$/;

function safeDecode(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

/** Exact registered stage id or null: no fuzzy matching on the routing path (data.md D-13). */
export function toStage(value: string | null | undefined): WorkflowStage | null {
  return value && stageRegistry.has(value) ? (value as WorkflowStage) : null;
}

/**
 * Parses `#/project/<id>[/stage/<stage>]`. Never throws: a malformed escape or unknown stage gives `stage: null`
 * (the caller falls back to the saved or default stage), anything else is the home route.
 */
export function parseRoute(hash: string): Route {
  const match = hash.replace(/^#/, '').match(PROJECT_ROUTE);
  if (!match) return { projectId: null, stage: null };
  const projectId = safeDecode(match[1]);
  if (!projectId) return { projectId: null, stage: null };
  return { projectId, stage: match[2] ? toStage(safeDecode(match[2])) : null };
}

export function buildRoute(projectId: string, stage: WorkflowStage): string {
  return `#/project/${encodeURIComponent(projectId)}/stage/${encodeURIComponent(stage)}`;
}

const stageStorageKey = (projectId: string) => `scenaria_stage_${projectId}`;

/** Last stage opened in this project on this device, if it is still a registered stage. */
export function readSavedStage(projectId: string): WorkflowStage | null {
  try {
    return toStage(localStorage.getItem(stageStorageKey(projectId)));
  } catch {
    return null;
  }
}

export function saveStage(projectId: string, stage: WorkflowStage): void {
  try {
    localStorage.setItem(stageStorageKey(projectId), stage);
  } catch {
    // Private mode or quota: the stage is still in the URL.
  }
}
