import { marked, type Token, type Tokens } from 'marked';

/** Reading the assistants' Markdown (pure, tested). Drawing it: components/Markdown.tsx. */

export const parseMarkdown = (content: string): Token[] => marked.lexer(content, { gfm: true, breaks: true });

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
export const decode = (text: string) => text.replace(/&(amp|lt|gt|quot|#39);/g, (m) => ENTITIES[m] ?? m);

/** The words of a token no one draws, never lost. HTML stays text, but the models do write `<br>` for a new line. */
export function rawText(token: Token): string {
  if (token.type === 'html') return token.raw.replace(/<br\s*\/?>/gi, '\n');
  return decode('text' in token && typeof token.text === 'string' ? token.text : token.raw);
}

/** Only what a phone can open safely: a page or an address. */
export const isSafeLink = (href: string) => /^(https?:\/\/|mailto:)/i.test(href);

/** « 1. », « 2. »… or a bullet; a task list shows its boxes. */
export function listMarker(list: Tokens.List, index: number): string {
  const item = list.items[index];
  if (item.task) return item.checked ? '☑' : '☐';
  return list.ordered ? `${(typeof list.start === 'number' ? list.start : 1) + index}.` : '•';
}

/** The same text without its Markdown marks, to paste anywhere. */
export function toPlainText(content: string): string {
  return blocks(parseMarkdown(content), '\n\n').trim();
}

const blocks = (tokens: Token[], separator: string): string =>
  tokens
    .map(block)
    .filter((text) => text !== '')
    .join(separator);

function block(token: Token): string {
  switch (token.type) {
    case 'space':
    case 'hr':
    case 'checkbox':
      return '';
    case 'list': {
      const list = token as Tokens.List;
      return list.items.map((item, i) => `${listMarker(list, i)} ${blocks(item.tokens, '\n').replace(/\n/g, '\n  ')}`).join('\n');
    }
    case 'blockquote':
      return blocks((token as Tokens.Blockquote).tokens, '\n');
    case 'table': {
      const table = token as Tokens.Table;
      return [table.header, ...table.rows].map((row) => row.map((cell) => inline(cell.tokens)).join('\t')).join('\n');
    }
    case 'code':
      return (token as Tokens.Code).text;
    default:
      return 'tokens' in token && token.tokens ? inline(token.tokens) : rawText(token);
  }
}

function inline(tokens: Token[]): string {
  return tokens
    .map((token) => {
      if (token.type === 'br') return '\n';
      if (token.type === 'checkbox') return '';
      if (token.type === 'escape') return (token as Tokens.Escape).text;
      return 'tokens' in token && token.tokens ? inline(token.tokens) : rawText(token);
    })
    .join('');
}
