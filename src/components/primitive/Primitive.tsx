import { useState } from 'react';
import { ChevronDown, ChevronUp, ImagePlus, Layers, Maximize2, Sparkles, Trash2, Volume2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { RichTextEditor } from '../ui/RichTextEditor';
import { MarkdownDisplay } from '../ui/MarkdownDisplay';
import { useTts } from '../ui/useTts';
import { PrimitiveTitle } from './PrimitiveTitle';
import { PrimitiveActions } from './PrimitiveActions';
import { PrimitiveEmptyState } from './PrimitiveEmptyState';
import { GalleryStrip } from './GalleryStrip';
import { ReferencePromptRows } from './ReferencePromptRows';
import type { PrimitiveAction, PrimitiveVariant } from './types';

interface PrimitiveProps {
  /** Stable id: names the voice reading this card aloud. */
  id: string;
  title: string;
  /** Small label above the title (e.g. "Séquence 3"); never part of the saved title. */
  eyebrow?: string;
  content: string;
  variant?: PrimitiveVariant;
  onContentChange?: (content: string) => void;
  onTitleChange?: (title: string) => void;
  onAiRefine?: () => void;
  onDeepDevelop?: () => void;
  onFocus?: () => void;
  onDelete?: () => void;
  /** Opens the reference images sheet (characters and locations). */
  onOpenImages?: () => void;
  images?: string[];
  referencePrompts?: { prompt: string; description: string }[];
  /** The AI is writing: AI actions wait. */
  isGenerating?: boolean;
}

const isBlank = (content: unknown) => {
  const text = (typeof content === 'string' ? content : JSON.stringify(content ?? '')).trim();
  return text === '' || text === '...' || text === '[]' || text === '{}';
};

/** One block of the screenplay: a title, its actions, and its text. */
export function Primitive({
  id,
  title,
  eyebrow,
  content,
  variant = 'content',
  onContentChange,
  onTitleChange,
  onAiRefine,
  onDeepDevelop,
  onFocus,
  onDelete,
  onOpenImages,
  images = [],
  referencePrompts,
  isGenerating = false,
}: PrimitiveProps) {
  const { t } = useTranslation();
  const { speakingId, toggle } = useTts();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const text = typeof content === 'string' ? content : JSON.stringify(content, null, 2);
  const isEmpty = isBlank(content);
  const isSpeaking = speakingId === id;

  const actions: PrimitiveAction[] = [];
  if (!isEmpty) {
    actions.push({ id: 'tts', icon: Volume2, label: isSpeaking ? t('common.stopReading') : t('common.readAloud'), onSelect: () => toggle(id, text), active: isSpeaking });
  }
  if (onAiRefine && !isEmpty) actions.push({ id: 'refine', icon: Sparkles, label: t('primitive.refine'), onSelect: onAiRefine, disabled: isGenerating });
  if (onOpenImages) actions.push({ id: 'images', icon: ImagePlus, label: t('images.title'), onSelect: onOpenImages });
  if (onDeepDevelop) actions.push({ id: 'develop', icon: Layers, label: t('primitive.deepDevelop'), onSelect: onDeepDevelop, disabled: isGenerating });
  if (onFocus) actions.push({ id: 'focus', icon: Maximize2, label: t('primitive.focus'), onSelect: onFocus });
  actions.push({
    id: 'collapse',
    icon: isCollapsed ? ChevronDown : ChevronUp,
    label: isCollapsed ? t('common.expand') : t('common.collapse'),
    onSelect: () => setIsCollapsed((collapsed) => !collapsed),
  });
  if (onDelete) actions.push({ id: 'delete', icon: Trash2, label: t('common.delete'), onSelect: onDelete, danger: true });

  return (
    <article
      className={cn(
        'w-full',
        variant === 'insight'
          ? 'rounded-3xl bg-white/[0.04] p-5 md:p-7'
          : // Phones: the text runs edge to edge, like a document.
            'md:rounded-[28px] md:bg-white/[0.03] md:p-8',
      )}
    >
      <header className="flex items-start gap-2">
        <PrimitiveTitle title={title} eyebrow={eyebrow} onSave={onTitleChange} />
        <PrimitiveActions title={title} actions={actions} />
      </header>

      {!isCollapsed && (
        <div className="mt-4 space-y-6 md:mt-6">
          {variant === 'gallery' && images.length > 0 && onOpenImages && <GalleryStrip title={title} images={images} onOpen={onOpenImages} />}

          {onContentChange ? (
            <RichTextEditor content={text} onChange={onContentChange} />
          ) : (
            <MarkdownDisplay content={text} className={variant === 'insight' ? 'text-body' : undefined} />
          )}

          {isEmpty && onAiRefine && <PrimitiveEmptyState isGenerating={isGenerating} onGenerate={onAiRefine} />}

          {variant === 'gallery' && images.length === 0 && onOpenImages && (
            <ReferencePromptRows prompts={referencePrompts} onOpen={onOpenImages} />
          )}
        </div>
      )}
    </article>
  );
}
