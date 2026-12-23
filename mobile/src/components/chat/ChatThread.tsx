import { useEffect, useEffectEvent, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { KeyboardChatScrollView, KeyboardStickyView, type KeyboardChatScrollViewRef } from 'react-native-keyboard-controller';
import { useTranslation } from 'react-i18next';
import { MAX_WIDTH, colors, spacing } from '@/lib/theme';
import { IconButton } from '../IconButton';
import { useDockOffset } from './Dock';

interface ChatThreadProps<M extends { id: string }> {
  messages: M[];
  renderMessage: (message: M) => ReactNode;
  /** After the messages: the dots, an error, the project sheet. */
  footer?: ReactNode;
  /** In place of the messages, before the first one. */
  empty: ReactNode;
  /** `answered`: the last message is a finished answer, read from its first line. Otherwise what matters is at the end. */
  phase: 'writing' | 'answered' | 'failed';
  /** A sheet covers the conversation: nothing moves behind it. */
  isCovered?: boolean;
}

/**
 * A conversation that moves on its own only when something new comes: down to
 * the message just sent, then to the first line of its answer. The rest of the
 * time the reader is left where they are, with a button to come back down.
 */
export function ChatThread<M extends { id: string }>({ messages, renderMessage, footer, empty, phase, isCovered = false }: ChatThreadProps<M>) {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const offset = useDockOffset();
  const scroll = useRef<KeyboardChatScrollViewRef>(null);
  const column = useRef<ComponentRef<typeof View>>(null);
  const last = useRef<ComponentRef<typeof View>>(null);
  const [atEnd, setAtEnd] = useState(true);
  const isOpened = useRef(false);
  const isReading = useRef(false);

  const isEmpty = messages.length === 0;
  const lastId = messages.at(-1)?.id;

  const showLatest = useEffectEvent(() => {
    if (isEmpty) return;
    const animated = isOpened.current;
    isOpened.current = true;
    isReading.current = phase === 'answered' && animated;
    if (isReading.current && column.current) {
      last.current?.measureLayout(column.current, (_x, y) => scroll.current?.scrollTo({ y: y - spacing.md, animated }));
    } else {
      scroll.current?.scrollToEnd({ animated });
    }
  });
  useEffect(() => showLatest(), [lastId, phase]);

  return (
    <View style={styles.thread}>
      <KeyboardChatScrollView
        ref={scroll}
        offset={offset}
        freeze={isCovered}
        keyboardLiftBehavior="whenAtEnd"
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        onEndVisible={setAtEnd}
        onScrollBeginDrag={() => {
          isReading.current = false;
        }}
        // The field below grew, or the header came in: the last lines stay in view.
        onLayout={() => {
          if (atEnd && !isEmpty && !isReading.current) scroll.current?.scrollToEnd({ animated: false });
        }}
      >
        <View ref={column} style={[styles.column, isEmpty && { paddingTop: height * 0.12 }]} collapsable={false}>
          {isEmpty
            ? empty
            : messages.map((message) => (
                <View key={message.id} ref={message.id === lastId ? last : undefined} collapsable={false}>
                  {renderMessage(message)}
                </View>
              ))}
          {!isEmpty && footer}
        </View>
      </KeyboardChatScrollView>

      {!atEnd && !isEmpty && (
        <KeyboardStickyView offset={{ opened: offset }} style={styles.jump} pointerEvents="box-none">
          <IconButton icon="down" size={18} label={t('common.toEnd')} onPress={() => scroll.current?.scrollToEnd({ animated: true })} style={styles.jumpButton} />
        </KeyboardStickyView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  thread: { flex: 1 },
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xl, gap: spacing.xl },
  jump: { position: 'absolute', bottom: spacing.sm, left: 0, right: 0, alignItems: 'center' },
  jumpButton: { backgroundColor: colors.background, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
});
