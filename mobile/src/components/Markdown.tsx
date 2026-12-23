import { memo, type ReactNode } from 'react';
import { Linking, StyleSheet, Text, View, type TextStyle } from 'react-native';
import type { Token, Tokens } from 'marked';
import { keepPunctuationAttached } from '@shared/questionnaire';
import { decode, isSafeLink, listMarker, parseMarkdown, rawText } from '@/lib/markdown';
import { colors, monospace, type } from '@/lib/theme';

/**
 * The assistants' Markdown (paragraphs, headings, nested lists, quotes,
 * tables, bold, italics, code, links), drawn with native text so it can be
 * selected and read by VoiceOver/TalkBack. Raw HTML is shown as text.
 */
export const Markdown = memo(function Markdown({ content, color = colors.text }: { content: string; color?: string }) {
  return <View style={styles.root}>{parseMarkdown(content).map((token, i) => renderBlock(token, i, color))}</View>;
});

const words = (token: Token) => keepPunctuationAttached(rawText(token));

function renderInline(tokens: Token[], key = 'i'): ReactNode[] {
  return tokens.map((token, i) => {
    const k = `${key}-${i}`;
    const inner = () => ('tokens' in token && token.tokens ? renderInline(token.tokens, k) : words(token));
    switch (token.type) {
      case 'strong':
        return <Text key={k} style={styles.strong}>{inner()}</Text>;
      case 'em':
        return <Text key={k} style={styles.em}>{inner()}</Text>;
      case 'del':
        return <Text key={k} style={styles.del}>{inner()}</Text>;
      case 'codespan':
        return <Text key={k} style={styles.code}>{decode((token as Tokens.Codespan).text)}</Text>;
      case 'br':
        return '\n';
      case 'checkbox':
        return null;
      case 'escape':
        return (token as Tokens.Escape).text;
      case 'link': {
        const { href } = token as Tokens.Link;
        if (!isSafeLink(href)) return <Text key={k}>{inner()}</Text>;
        return (
          <Text key={k} style={styles.link} accessibilityRole="link" onPress={() => void Linking.openURL(href).catch(() => undefined)}>
            {inner()}
          </Text>
        );
      }
      default:
        return <Text key={k}>{inner()}</Text>;
    }
  });
}

function renderBlock(token: Token, i: number, color: string): ReactNode {
  const base: TextStyle = { ...type.body, color };
  switch (token.type) {
    case 'space':
    case 'checkbox':
      return null;
    case 'heading': {
      const heading = token as Tokens.Heading;
      return (
        <Text key={i} accessibilityRole="header" style={[base, styles.heading, heading.depth === 1 && styles.h1]} selectable>
          {renderInline(heading.tokens)}
        </Text>
      );
    }
    case 'list': {
      const list = token as Tokens.List;
      return (
        <View key={i} style={styles.list}>
          {list.items.map((item, j) => (
            <View key={j} style={styles.listItem}>
              <Text style={[base, styles.marker]}>{listMarker(list, j)}</Text>
              <View style={styles.listContent}>{item.tokens.map((t, n) => renderBlock(t, n, color))}</View>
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
    case 'table': {
      // Columns do not fit on a phone: each line becomes a short list, « heading : cell ».
      const table = token as Tokens.Table;
      return (
        <View key={i} style={styles.table}>
          {table.rows.map((row, r) => (
            <View key={r} style={styles.tableRow}>
              {row.map((cell, c) => (
                <Text key={c} style={base} selectable>
                  {!!table.header[c]?.text && <Text style={styles.strong}>{renderInline(table.header[c].tokens)} : </Text>}
                  {renderInline(cell.tokens)}
                </Text>
              ))}
            </View>
          ))}
        </View>
      );
    }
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
          {'tokens' in token && token.tokens ? renderInline(token.tokens) : words(token)}
        </Text>
      );
  }
}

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
  marker: { minWidth: 16, color: colors.textSecondary },
  listContent: { flex: 1, gap: 6 },
  quote: { borderLeftWidth: 2, borderLeftColor: colors.border, paddingLeft: 12, gap: 8 },
  table: { gap: 10 },
  tableRow: { borderLeftWidth: 2, borderLeftColor: colors.border, paddingLeft: 12, gap: 2 },
  hr: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: 4 },
});
