import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Drawer } from 'expo-router/drawer';
import { KeyboardChatScrollView, type KeyboardChatScrollViewRef } from 'react-native-keyboard-controller';
import { Button, Host } from '@expo/ui';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { MIN_MESSAGES_FOR_SYNTHESIS, openQuestionnaire, readSynthesisField } from '@shared/discovery';
import { startQuestionnaire, type QuestionnaireState } from '@shared/questionnaire';
import { useAuthUser } from '@/lib/auth';
import { colors, radius, spacing, type } from '@/lib/theme';
import { IconButton } from '@/components/IconButton';
import { ChatMessage } from '@/components/chat/ChatMessage';
import { AiWaiting } from '@/components/chat/AiWaiting';
import { ErrorNotice } from '@/components/chat/ErrorNotice';
import { Composer } from '@/components/chat/Composer';
import { QuestionnaireButton, QuestionnaireSheet } from '@/components/chat/QuestionnaireSheet';
import { useDiscovery } from '@/features/discovery/useDiscovery';
import { createProject } from '@/features/projects/data';

const FIELDS = ['format', 'genre', 'tone', 'logline', 'synopsis'] as const;

/** « Nouvelle idée »: tell the story, answer the assistant, create the project. */
export default function NewIdeaScreen() {
  const user = useAuthUser();
  if (!user) return null;
  return <Discovery uid={user.uid} />;
}

function Discovery({ uid }: { uid: string }) {
  const { t } = useTranslation();
  const session = useDiscovery(uid);
  const scrollRef = useRef<KeyboardChatScrollViewRef>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, QuestionnaireState>>({});
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const pending = session.extracted || session.isTyping ? null : openQuestionnaire(session.messages);
  const canSynthesize = !session.extracted && !session.isTyping && session.messages.length >= MIN_MESSAGES_FOR_SYNTHESIS;
  const isEmpty = session.messages.length === 0;

  const create = () => {
    if (!session.extracted || creating) return;
    setCreating(true);
    setCreateError(null);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    // Offline, Firestore applies the batch on the device at once and sends it later.
    const { id, committed } = createProject(uid, session.extracted, t('common.untitled'));
    committed.catch((error: unknown) => {
      console.warn('[project] create failed', error);
      setCreateError(t('discovery.createFailed'));
    });
    session.reset();
    setCreating(false);
    router.navigate({ pathname: '/project/[id]', params: { id } });
  };

  return (
    <View style={styles.screen}>
      <Drawer.Screen
        options={{
          title: isEmpty ? 'Scenaria' : t('discovery.title'),
          headerRight: () => <IconButton icon="newIdea" label={t('discovery.startOver')} onPress={session.reset} disabled={isEmpty} />,
        }}
      />

      {isEmpty ? (
        <View style={styles.empty}>
          <Text style={styles.greeting} accessibilityRole="header">
            {t('discovery.greeting')}
          </Text>
          <Text style={styles.hint}>{t('discovery.hint')}</Text>
        </View>
      ) : (
        <KeyboardChatScrollView
          ref={scrollRef}
          keyboardLiftBehavior="whenAtEnd"
          contentContainerStyle={styles.thread}
          keyboardDismissMode="interactive"
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {session.messages.map((message) => (
            <View key={message.id} style={styles.message}>
              <ChatMessage role={message.role === 'user' ? 'user' : 'assistant'} content={message.content} markdown={message.kind === 'answers'} />
              {pending?.id === message.id && (
                <View style={styles.questionsButton}>
                  <QuestionnaireButton count={message.questions?.length ?? 0} onPress={() => setSheetOpen(true)} />
                </View>
              )}
            </View>
          ))}
          {session.isTyping && <AiWaiting waiting={session.waiting} label={t('discovery.typing')} />}
          {session.errorKey && <ErrorNotice message={t(session.errorKey)} onRetry={session.retry} />}

          {session.extracted && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t('discovery.ready')}</Text>
              <Text style={styles.cardHint}>{t('discovery.readyHint')}</Text>
              <Text style={styles.projectTitle}>{session.extracted.metadata?.title || t('common.untitled')}</Text>
              {FIELDS.map((field) => {
                const value = readSynthesisField(session.extracted ?? {}, field);
                if (!value) return null;
                return (
                  <View key={field} style={styles.field}>
                    <Text style={styles.fieldLabel}>{t(`discovery.fields.${field}`)}</Text>
                    <Text style={styles.fieldValue} numberOfLines={field === 'synopsis' ? 8 : undefined}>
                      {value}
                    </Text>
                  </View>
                );
              })}
              {createError && <ErrorNotice message={createError} />}
              <Host matchContents={{ vertical: true }} style={{ width: '100%' }}>
                <Button variant="filled" label={creating ? t('discovery.creating') : t('discovery.create')} disabled={creating} onPress={create} style={{ width: '100%', height: 50 }} />
              </Host>
            </View>
          )}
        </KeyboardChatScrollView>
      )}

      {!session.extracted && (
        <Composer
          placeholder={isEmpty ? t('discovery.placeholder') : t('discovery.refinePlaceholder')}
          busy={session.isTyping}
          onSend={(text) => session.send(text)}
          accessory={
            canSynthesize ? (
              <Host matchContents>
                <Button variant="outlined" label={t('discovery.synthesize')} onPress={() => session.send(t('discovery.synthesisRequest'))} />
              </Host>
            ) : null
          }
        />
      )}

      {pending?.questions && (
        <QuestionnaireSheet
          isPresented={sheetOpen}
          onDismiss={() => setSheetOpen(false)}
          questions={pending.questions}
          state={drafts[pending.id] ?? startQuestionnaire(pending.questions.length)}
          onChange={(state) => setDrafts((all) => ({ ...all, [pending.id]: state }))}
          onSubmit={(message) => {
            setSheetOpen(false);
            session.send(message, 'answers');
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  empty: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.xl, gap: spacing.md },
  greeting: { ...type.largeTitle, color: colors.text },
  hint: { ...type.body, color: colors.textSecondary },
  thread: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xl, gap: spacing.xl },
  message: { gap: spacing.md },
  questionsButton: { alignSelf: 'flex-start' },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  cardTitle: { ...type.title, color: colors.gold },
  cardHint: { ...type.subhead, color: colors.textSecondary },
  projectTitle: { ...type.title, color: colors.text },
  field: { gap: 2 },
  fieldLabel: { ...type.caption, color: colors.textTertiary, textTransform: 'uppercase', letterSpacing: 0.5 },
  fieldValue: { ...type.body, color: colors.text },
});
