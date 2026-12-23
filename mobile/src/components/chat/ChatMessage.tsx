import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, type } from '@/lib/theme';
import { Markdown } from '../Markdown';

/** One message: the user's words in a quiet bubble on the right, the assistant's as plain text. */
export const ChatMessage = memo(function ChatMessage({ role, content, markdown = false }: { role: 'user' | 'assistant'; content: string; markdown?: boolean }) {
  if (role === 'assistant') {
    return (
      <View style={styles.assistant}>
        <Markdown content={content} />
      </View>
    );
  }
  return (
    <View style={styles.userRow}>
      <View style={styles.bubble}>
        {markdown ? (
          <Markdown content={content} />
        ) : (
          <Text selectable style={styles.userText}>
            {content}
          </Text>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  assistant: { width: '100%' },
  userRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  bubble: {
    maxWidth: '85%',
    backgroundColor: colors.userBubble,
    borderRadius: radius.xl,
    borderTopRightRadius: 8,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
  },
  userText: { ...type.body, color: colors.text },
});
