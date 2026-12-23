import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { KeyboardChatScrollView, type KeyboardChatScrollViewRef } from 'react-native-keyboard-controller';
import { Button, Host, Row } from '@expo/ui';
import { useTranslation } from 'react-i18next';
import type { StageName, ToolCall } from '@shared/api';
import { startQuestionnaire, type QuestionnaireState } from '@shared/questionnaire';
import { colors, radius, spacing, type } from '@/lib/theme';
import { ChatMessage } from '@/components/chat/ChatMessage';
import { AiWaiting } from '@/components/chat/AiWaiting';
import { ErrorNotice } from '@/components/chat/ErrorNotice';
import { Composer } from '@/components/chat/Composer';
import { QuestionnaireButton, QuestionnaireSheet } from '@/components/chat/QuestionnaireSheet';
import { useProject } from '@/features/projects/data';
import { useDoctor } from '@/features/doctor/useDoctor';

/** The Script Doctor of a project: ask, answer its questions, approve its changes. */
export default function DoctorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: project } = useProject(id);
  if (!project) return <View style={styles.screen} />;
  return <Doctor projectId={project.id} activeStage={project.activeStage} />;
}

function Doctor({ projectId, activeStage }: { projectId: string; activeStage: StageName }) {
  const { t } = useTranslation();
  const doctor = useDoctor(projectId, activeStage);
  const scrollRef = useRef<KeyboardChatScrollViewRef>(null);
  const [sheetFor, setSheetFor] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, QuestionnaireState>>({});

  const last = doctor.messages[doctor.messages.length - 1];
  const openQuestions = !doctor.isTyping && !doctor.pending && last?.role === 'assistant' && last.status === 'done' && last.questions?.length ? last : null;

  return (
    <View style={styles.screen}>
      {doctor.messages.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{t('doctor.emptyTitle', { stage: t(`stages.${activeStage}`) })}</Text>
          <Text style={styles.emptyBody}>{t('doctor.emptyBody')}</Text>
        </View>
      ) : (
        <KeyboardChatScrollView
          ref={scrollRef}
          keyboardLiftBehavior="whenAtEnd"
          keyboardDismissMode="interactive"
          contentContainerStyle={styles.thread}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {doctor.messages.map((message) => {
            if (message.role === 'user') return <ChatMessage key={message.id} role="user" content={message.content} markdown={message.kind === 'answers'} />;
            if (message.status === 'error') return <ErrorNotice key={message.id} message={t(message.errorKey ?? 'errors.generic')} onRetry={doctor.retry} />;
            if (message.status === 'pending') return null;
            return (
              <View key={message.id} style={styles.answer}>
                {!!message.content && <ChatMessage role="assistant" content={message.content} />}
                {doctor.pending && doctor.pendingBotId === message.id && (
                  <Approval call={doctor.pending} onApply={() => void doctor.confirm()} onCancel={doctor.cancel} />
                )}
                {openQuestions?.id === message.id && (
                  <View style={styles.inline}>
                    <QuestionnaireButton count={message.questions?.length ?? 0} onPress={() => setSheetFor(message.id)} />
                  </View>
                )}
                {last?.id === message.id && !doctor.isTyping && !!message.suggestedActions?.length && (
                  <Host matchContents>
                    <Row spacing={8}>
                      {message.suggestedActions.map((action) => (
                        <Button key={action} variant="outlined" label={action} onPress={() => doctor.send(action)} />
                      ))}
                    </Row>
                  </Host>
                )}
              </View>
            );
          })}
          {doctor.isTyping && <AiWaiting waiting={doctor.waiting} label={t('doctor.thinking')} />}
        </KeyboardChatScrollView>
      )}

      <Composer placeholder={t('doctor.placeholder')} busy={doctor.isTyping} onSend={(text) => doctor.send(text)} />

      {openQuestions?.questions && (
        <QuestionnaireSheet
          isPresented={sheetFor === openQuestions.id}
          onDismiss={() => setSheetFor(null)}
          questions={openQuestions.questions}
          state={drafts[openQuestions.id] ?? startQuestionnaire(openQuestions.questions.length)}
          onChange={(state) => setDrafts((all) => ({ ...all, [openQuestions.id]: state }))}
          onSubmit={(message) => {
            setSheetFor(null);
            doctor.send(message, 'answers');
          }}
        />
      )}
    </View>
  );
}

/** The Doctor wants to change the project: one sentence, « Appliquer » or « Annuler ». */
function Approval({ call, onApply, onCancel }: { call: ToolCall; onApply: () => void; onCancel: () => void }) {
  const { t } = useTranslation();
  const args = call.args ?? {};
  const count = [args.updates, args.primitives, args.ids].find(Array.isArray)?.length ?? 0;
  const stage = typeof args.stage === 'string' ? t(`stages.${args.stage}`, { defaultValue: args.stage }) : '';
  const known = ['update_primitives', 'add_primitives', 'delete_primitives'];
  return (
    <View style={styles.approval}>
      <Text style={styles.approvalText}>{t(`doctor.confirm.${known.includes(call.name) ? call.name : 'other'}`, { count, stage })}</Text>
      <Host matchContents>
        <Row spacing={8}>
          <Button variant="filled" label={t('doctor.apply')} onPress={onApply} />
          <Button variant="text" label={t('common.cancel')} onPress={onCancel} />
        </Row>
      </Host>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  empty: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.xl, gap: spacing.sm },
  emptyTitle: { ...type.title, color: colors.text },
  emptyBody: { ...type.body, color: colors.textSecondary },
  thread: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xl, gap: spacing.xl },
  answer: { gap: spacing.md },
  inline: { alignSelf: 'flex-start' },
  approval: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  approvalText: { ...type.body, color: colors.text },
});
