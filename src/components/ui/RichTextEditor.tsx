import { useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from 'tiptap-markdown';
import Placeholder from '@tiptap/extension-placeholder';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

interface RichTextEditorProps {
  content: string;
  onChange: (markdown: string) => void;
  placeholder?: string;
  className?: string;
}

type MarkdownStorage = { markdown?: { getMarkdown: () => string } };

const getMarkdown = (editor: { storage: unknown; getText: () => string }) =>
  (editor.storage as MarkdownStorage).markdown?.getMarkdown() ?? editor.getText();

/** Markdown text editing, styled like the read-only text (.scenaria-markdown). */
export function RichTextEditor({ content, onChange, placeholder, className }: RichTextEditorProps) {
  const { t } = useTranslation();
  const editor = useEditor({
    // Rendered on the client only: avoids a hydration mismatch.
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Markdown.configure({ html: false, transformPastedText: true }),
      Placeholder.configure({ placeholder: placeholder ?? t('editor.placeholder'), emptyEditorClass: 'is-editor-empty' }),
    ],
    content,
    editorProps: {
      // Keys typed in the text stay in the text: the app's global shortcuts
      // (arrows change the stage) only listen to keys typed elsewhere.
      handleKeyDown: (_view, event) => {
        if (event.key !== 'Escape') event.stopPropagation();
        return false;
      },
      attributes: { class: cn('scenaria-markdown min-h-[120px] focus:outline-none', className) },
    },
    onUpdate: ({ editor: instance }) => onChange(getMarkdown(instance)),
  });

  // A new text from outside (AI rewrite, another device) replaces the document
  // without being saved back as an edit.
  useEffect(() => {
    if (!editor || content === getMarkdown(editor)) return;
    const { from, to } = editor.state.selection;
    editor.commands.setContent(content, { emitUpdate: false });
    try {
      editor.commands.setTextSelection({ from, to });
    } catch {
      // The old selection no longer exists in the new text.
    }
  }, [content, editor]);

  return <EditorContent editor={editor} className="w-full" />;
}
