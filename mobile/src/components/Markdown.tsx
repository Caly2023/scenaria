import { memo, type ReactNode } from 'react';
import { Linking, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { marked, type Token, type Tokens } from 'marked';
import { colors, monospace, type } from '@/lib/theme';

/**
 * The assistants' Markdown (paragraphs, headings, lists, quotes, bold,
 * italics, code, links), drawn with native text so it can be selected and
 * read by VoiceOver/TalkBack. Raw HTML is shown as text.
 */
export const Markdown = memo(function Markdown({ content, color = colors.text }: { content: string; color?: string }) {
  const tokens = marked.lexer(content, { gfm: true, breaks: true });
  return <View style={styles.root}>{tokens.map((token, i) => renderBlock(token, i, color))}</View>;
});

function renderInline(tokens: Token[] | undefined, color: string, key = 'i'): ReactNode[] {
  return (tokens ?? []).map((token, i) => {
    const k = `${key}-${i}`;
    switch (token.type) {
      case 'strong':
        return <Text key={k} style={styles.strong}>{renderInline((token as Tokens.Strong).tokens, color, k)}</Text>;
      case 'em':
        return <Text key={k} style={styles.em}>{renderInline((token as Tokens.Em).tokens, color, k)}</Text>;
      case 'del':
        return <Text key={k} style={styles.del}>{renderInline((token as Tokens.Del).tokens, color, k)}</Text>;
      case 'codespan':
        return <Text key={k} style={styles.code}>{(token as Tokens.Codespan).text}</Text>;
      case 'br':
        return '\n';
      case 'link': {
        const link = token as Tokens.Link;
        return (
          <Text key={k} style={styles.link} accessibilityRole="link" onPress={() => void Linking.openURL(link.href).catch(() => undefined)}>
            {renderInline(link.tokens, color, k)}
          </Text>
        );
      }
      case 'text': {
        const t = token as Tokens.Text;
        return t.tokens ? <Text key={k}>{renderInline(t.tokens, color, k)}</Text> : decode(t.text);
      }
      case 'escape':
        return (token as Tokens.Escape).text;
      default:
        return 'raw' in token ? decode(String(token.raw)) : '';
    }
  });
}

function renderBlock(token: Token, i: number, color: string): ReactNode {
  const base: TextStyle = { ...type.body, color };
  switch (token.type) {
    case 'space':
      return null;
    case 'heading': {
      const h = token as Tokens.Heading;
      return (
        <Text key={i} accessibilityRole="header" style={[base, styles.heading, h.depth === 1 && styles.h1]}>
          {renderInline(h.tokens, color)}
        </Text>
      );
    }
    case 'paragraph':
      return (
        <Text key={i} style={base} selectable>
          {renderInline((token as Tokens.Paragraph).tokens, color)}
        </Text>
      );
    case 'list': {
      const list = token as Tokens.List;
      const start = typeof list.start === 'number' ? list.start : 1;
      return (
        <View key={i} style={styles.list}>
          {list.items.map((item, j) => (
            <View key={j} style={styles.listItem}>
              <Text style={[base, styles.bullet]}>{list.ordered ? `${start + j}.` : '•'}</Text>
              <Text style={[base, styles.listText]} selectable>
                {item.tokens.flatMap((t, n) => (t.type === 'text' || t.type === 'paragraph' ? renderInline((t as Tokens.Text).tokens ?? [t], color, `${j}-${n}`) : []))}
              </Text>
            </View>
          ))}
        </View>
      );
    }
    case 'blockquote':
      return (
        <View key={i} style={styles.quote}>
          {(token as Tokens.Blockquote).tokens.map((t, j) => renderBlock(t, j, colors.textSecondary))}
        </View>
      );
    case 'code':
      return (
        <Text key={i} style={[styles.code, styles.codeBlock]} selectable>
          {(token as Tokens.Code).text}
        </Text>
      );
    case 'hr':
      return <View key={i} style={styles.hr} />;
    default:
      return (
        <Text key={i} style={base} selectable>
          {'text' in token ? decode(String(token.text)) : decode(token.raw)}
        </Text>
      );
  }
}

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
const decode = (text: string) => text.replace(/&(amp|lt|gt|quot|#39);/g, (m) => ENTITIES[m] ?? m);

const styles = StyleSheet.create({
  root: { gap: 10 },
  heading: { fontWeight: '700', marginTop: 4 },
  h1: { fontSize: 20, lineHeight: 26 },
  strong: { fontWeight: '700' },
  em: { fontStyle: 'italic' },
  del: { textDecorationLine: 'line-through' },
  link: { color: colors.gold, textDecorationLine: 'underline' },
  code: { fontFamily: monospace, fontSize: 14, color: colors.text, backgroundColor: 'rgba(255,255,255,0.06)' },
  codeBlock: { padding: 12, borderRadius: 10, lineHeight: 20 },
  list: { gap: 6 },
  listItem: { flexDirection: 'row', gap: 8 },
  bullet: { minWidth: 16, color: colors.textSecondary },
  listText: { flex: 1 },
  quote: { borderLeftWidth: 2, borderLeftColor: colors.border, paddingLeft: 12, gap: 8 },
  hr: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: 4 },
});
