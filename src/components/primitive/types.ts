import type { LucideIcon } from 'lucide-react';

/** content: an editable text block. gallery: a character or location with images. insight: the AI analysis. */
export type PrimitiveVariant = 'content' | 'gallery' | 'insight';

/** One action on a card: an icon button on desktop, a row of the action sheet on phones. */
export interface PrimitiveAction {
  id: string;
  icon: LucideIcon;
  label: string;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  /** Shows a spinner instead of the icon. */
  busy?: boolean;
  /** Pressed look (e.g. reading aloud). */
  active?: boolean;
}
