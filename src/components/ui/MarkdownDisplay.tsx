import ReactMarkdown from 'react-markdown';
import { cn } from '@/lib/utils';

/** Read-only markdown, same typography as the editor. */
export function MarkdownDisplay({ content, className }: { content: string; className?: string }) {
  return (
    <div className={cn('scenaria-markdown', className)}>
      <ReactMarkdown>{content}</ReactMarkdown>
    </div>
  );
}
