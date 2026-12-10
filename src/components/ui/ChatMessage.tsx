import { type ReactNode, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { MarkdownDisplay } from './MarkdownDisplay';

const LONG_MESSAGE = 300;

interface ChatMessageProps {
  role: 'user' | 'assistant';
  /** User: plain text, clamped to three lines when long. Assistant: markdown. */
  text?: string;
  /** User: the text is markdown (e.g. the answers of a questionnaire). */
  markdown?: boolean;
  /** Rich content instead of text (e.g. markdown for the assistant). */
  children?: ReactNode;
  id?: string;
}

/**
 * One chat message, shared by the discovery chat and the Script Doctor: the
 * user's words in a quiet bubble on the right, the assistant's as plain text.
 */
export function ChatMessage({ role, text, markdown = false, children, id }: ChatMessageProps) {
  if (role === 'user') {
    return (
      <div id={id} className="flex w-full justify-end">
        <UserBubble text={text ?? ''} markdown={markdown} />
      </div>
    );
  }
  return (
    <div id={id} className="w-full select-text text-white/90">
      {children ?? <MarkdownDisplay content={text ?? ''} className="chat-markdown" />}
    </div>
  );
}

function UserBubble({ text, markdown }: { text: string; markdown: boolean }) {
  const { t } = useTranslation();
  const isLong = text.length > LONG_MESSAGE;
  const [isCollapsed, setIsCollapsed] = useState(isLong);

  return (
    <div className="max-w-[85%] select-text rounded-[22px] rounded-tr-md bg-white/[0.07] px-4 py-2.5 text-[16px] leading-[1.5] text-white/90">
      {markdown ? (
        <div className={cn('break-words', isCollapsed && 'max-h-[4.5em] overflow-hidden')}>
          <MarkdownDisplay content={text} className="chat-markdown [&_p:last-child]:mb-0" />
        </div>
      ) : (
        <p className={cn('whitespace-pre-wrap break-words', isCollapsed && 'line-clamp-3')}>{text}</p>
      )}
      {isLong && (
        <button
          type="button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          aria-expanded={!isCollapsed}
          className="mt-1.5 flex items-center gap-1 border-none bg-transparent p-0 text-subhead font-medium text-gold"
        >
          {isCollapsed ? t('common.showMore') : t('common.showLess')}
          <ChevronDown className={cn('h-4 w-4 transition-transform', !isCollapsed && 'rotate-180')} />
        </button>
      )}
    </div>
  );
}
