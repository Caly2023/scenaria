import { useEffect } from 'react';
import type { WorkflowStage } from '../types';
import { useEvent } from './useEvent';

interface KeyboardShortcutsProps {
  onProjectSwitch: () => void;
  onDoctorToggle: () => void;
  onStageChange: (stage: WorkflowStage) => void;
  activeStage: WorkflowStage;
  stages: WorkflowStage[];
  onShowHelp: () => void;
  /** Arrow keys skip nothing: they stop at a locked stage. Defaults to every stage open. */
  isStageUnlocked?: (stage: WorkflowStage) => boolean;
}

/** Typing somewhere (inputs, the rich-text editor) or inside an open dialog: shortcuts are off. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target instanceof HTMLElement && target.isContentEditable) return true;
  return !!target.closest(
    'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"], [role="dialog"], [aria-modal="true"], dialog[open]',
  );
}

export type Shortcut = 'switchProject' | 'toggleDoctor' | 'help' | 'previousStage' | 'nextStage';

/** The shortcut of a key event, by physical key (`event.code`: Option on macOS changes `event.key`). */
export function shortcutOf(event: Pick<KeyboardEvent, 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'code' | 'key'>): Shortcut | null {
  const { altKey, ctrlKey, metaKey, shiftKey } = event;
  if (altKey && !ctrlKey && !metaKey) {
    if (event.code === 'KeyS') return 'switchProject';
    if (event.code === 'KeyD') return 'toggleDoctor';
    if (event.code === 'KeyH') return 'help';
    return null;
  }
  if (altKey || ctrlKey || metaKey || shiftKey) return null;
  if (event.key === 'ArrowLeft') return 'previousStage';
  if (event.key === 'ArrowRight') return 'nextStage';
  return null;
}

export function useKeyboardShortcuts(props: KeyboardShortcutsProps) {
  const onKeyDown = useEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || isTypingTarget(event.target)) return;
    const shortcut = shortcutOf(event);
    if (!shortcut) return;

    const { stages, activeStage, isStageUnlocked = () => true } = props;
    switch (shortcut) {
      case 'switchProject':
        event.preventDefault();
        props.onProjectSwitch();
        return;
      case 'toggleDoctor':
        event.preventDefault();
        props.onDoctorToggle();
        return;
      case 'help':
        event.preventDefault();
        props.onShowHelp();
        return;
      case 'previousStage':
      case 'nextStage': {
        const index = stages.indexOf(activeStage);
        if (index < 0) return;
        const target = stages[index + (shortcut === 'nextStage' ? 1 : -1)];
        if (target && isStageUnlocked(target)) props.onStageChange(target);
      }
    }
  });

  useEffect(() => {
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onKeyDown]);
}
