import { useState } from 'react';
import { Alert, Keyboard, StyleSheet, Text, View } from 'react-native';
import { Drawer } from 'expo-router/drawer';
import { useTranslation } from 'react-i18next';
import { MIN_MESSAGES_FOR_SYNTHESIS, openQuestionnaire, type DiscoveryMessage } from '@shared/discovery';
import type { ExtractionDraft } from '@shared/newProject';
import { useAuthUser } from '@/lib/auth';
import { colors, spacing, type } from '@/lib/theme';
import { settleWrite } from '@/lib/writes';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { AiWaiting } from '@/components/chat/AiWaiting';
import { ChatMessage } from '@/components/chat/ChatMessage';
import { ChatThread } from '@/components/chat/ChatThread';
import { Composer } from '@/components/chat/Composer';
import { ErrorNotice } from '@/components/chat/ErrorNotice';
import { QuestionnaireButton, QuestionnaireSheet } from '@/components/chat/QuestionnaireSheet';
import { DraftActions, ProjectDraft } from '@/features/discovery/ProjectDraft';
import { useDiscovery } from '@/features/discovery/useDiscovery';
import { createProject } from '@/features/projects/data';
import { openProject } from '@/features/projects/openProject';

/** « Nouvelle idée »: tell the story, answer the assistant, create the project. */
export default function NewIdeaScreen() {
  const user = useAuthUser();
  return user ? <Discovery key={user.uid} uid={user.uid} /> : null;
}

function Discovery({ uid }: { uid: string }) {
  const { t } = useTranslation();
  const session = useDiscovery(uid);
  const { messages, extracted, isTyping, errorKey } = session;
  const [asking, setAsking] = useState<DiscoveryMessage | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  /** The sheet that could not become a project: the error goes away once it is changed or left. */
  const [refused, setRefused] = useState<ExtractionDraft | null>(null);

  const isEmpty = messages.length === 0;
  const questionnaire = extracted || isTyping ? null : openQuestionnaire(messages);
  const canSynthesize = !isTyping && !errorKey && messages.length >= MIN_MESSAGES_FOR_SYNTHESIS;

  const create = async () => {
    if (!extracted) return;
    setIsCreating(true);
    setRefused(null);
    const { id, committed } = createProject(uid, extracted, t('common.untitled'));
    try {
      await settleWrite(committed, () => Alert.alert(t('discovery.createFailed')));
      // Only now: a refused creation keeps the conversation and its sheet.
      session.reset();
      openProject(id);
    } catch (error) {
      console.warn('[project] create failed', error);
      setRefused(extracted);
    } finally {
      setIsCreating(false);
    }
  };

  const confirmRestart = () =>
    Alert.alert(t('discovery.restartTitle'), t('discovery.restartBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('discovery.restart'), style: 'destructive', onPress: session.reset },
    ]);

  return (
    <View style={styles.screen}>
      <Drawer.Screen
        options={{
          title: isEmpty ? 'Scenaria' : t('discovery.title'),
          headerRight: isEmpty || isCreating ? undefined : () => <IconButton icon="newIdea" label={t('discovery.restart')} onPress={confirmRestart} />,
        }}
      />

      <ChatThread
        messages={messages}
        phase={isTyping ? 'writing' : errorKey ? 'failed' : 'answered'}
        isCovered={asking !== null}
        empty={
          <View style={styles.empty}>
            <Text style={styles.greeting} accessibilityRole="header">
              {t('discovery.greeting')}
            </Text>
            <Text style={styles.hint}>{t('discovery.hint')}</Text>
          </View>
        }
        renderMessage={(message) => (
          <View style={styles.message}>
            <ChatMessage role={message.role === 'user' ? 'user' : 'assistant'} content={message.content} markdown={message.kind === 'answers'} />
            {questionnaire?.id === message.id && (
              <QuestionnaireButton
                count={message.questions?.length ?? 0}
                onPress={() => {
                  Keyboard.dismiss();
                  setAsking(message);
                }}
              />
            )}
          </View>
        )}
        footer={
          <>
            {isTyping && <AiWaiting waiting={session.waiting} label={t('discovery.typing')} />}
            {errorKey && <ErrorNotice message={t(errorKey)} onRetry={session.retry} />}
            {extracted && (
              <ProjectDraft draft={extracted} onChange={session.updateExtracted} isCreating={isCreating} />
            )}
          </>
        }
      />

      {extracted ? (
        <DraftActions
          onCreate={() => void create()}
          isCreating={isCreating}
          hasFailed={refused === extracted}
          onContinue={() => session.updateExtracted(null)}
        />
      ) : (
        <Composer
          placeholder={isEmpty ? t('discovery.placeholder') : t('discovery.refinePlaceholder')}
          busy={isTyping}
          onSend={(text) => session.send(text)}
          accessory={
            canSynthesize && <Button size="sm" variant="accent" label={t('discovery.synthesize')} onPress={() => session.send(t('discovery.synthesisRequest'))} />
          }
        />
      )}

      <QuestionnaireSheet
        message={asking}
        onClose={() => setAsking(null)}
        onSubmit={(answers) => {
          setAsking(null);
          session.send(answers, 'answers');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  empty: { gap: spacing.md },
  greeting: { ...type.largeTitle, color: colors.text },
  hint: { ...type.body, color: colors.textSecondary },
  message: { gap: spacing.md },
});
