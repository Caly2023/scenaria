import { useEffect, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from 'tiptap-markdown';
import Placeholder from '@tiptap/extension-placeholder';
import { cn } from '@/lib/utils';

interface RichTextEditorProps {
  content: string;
  onChange: (markdown: string) => void;
  placeholder?: string;
  className?: string;
}

type MarkdownStorage = {
  markdown?: {
    getMarkdown: () => string;
  };
};

export function RichTextEditor({ content, onChange, placeholder = 'Commencez à écrire...', className }: RichTextEditorProps) {
  const [mounted, setMounted] = useState(false);

  const getEditorMarkdown = (editorInstance: { storage: unknown; getText: () => string }) => {
    const markdownStorage = editorInstance.storage as MarkdownStorage;
    return markdownStorage.markdown?.getMarkdown() ?? editorInstance.getText();
  };

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3]
        }
      }),
      Markdown.configure({
        html: false,
        transformPastedText: true,
      }),
      Placeholder.configure({
        placeholder,
        emptyEditorClass: 'is-editor-empty',
      })
    ],
    content,
    editorProps: {
      // Keys typed in the text stay in the text: the app's global shortcuts
      // (arrows change the stage) only listen to keys typed elsewhere.
      handleKeyDown: (_view, event) => {
        if (event.key !== 'Escape') event.stopPropagation();
        return false;
      },
      attributes: {
        class: cn(
          'prose prose-invert max-w-none focus:outline-none min-h-[120px] scenaria-markdown',
          className
        )
      }
    },
    onUpdate: ({ editor }) => {
      // Extract markdown from internal storage provided by tiptap-markdown
      const markdown = getEditorMarkdown(editor);
      onChange(markdown);
    }
  });

  // Ensure hydration matches client rendering
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  // Update editor content if it changes externally (e.g., AI generating more content)
  useEffect(() => {
    if (editor && content !== getEditorMarkdown(editor)) {
      // Keep cursor position when updating content externally
      const { from, to } = editor.state.selection;
      editor.commands.setContent(content);
      // Minor guard: if the new content is much shorter, restore selection safely
      try {
        editor.commands.setTextSelection({ from, to });
      } catch (_e) {
        // Ignorer si la sélection n'est plus valide
      }
    }
  }, [content, editor]);

  if (!mounted) {
    return null; // or a text placeholder if SSR is strict
  }

  return (
    <div className="w-full relative group/editor">
      <EditorContent editor={editor} />
    </div>
  );
}
