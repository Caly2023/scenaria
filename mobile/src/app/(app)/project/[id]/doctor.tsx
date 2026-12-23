import { useState } from 'react';
import { Alert, Keyboard, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { isStageName, type StageName } from '@shared/api';
import { colors, spacing, type } from '@/lib/theme';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { AiWaiting } from '@/components/chat/AiWaiting';
import { ChatMessage } from '@/components/chat/ChatMessage';
import { ChatThread } from '@/components/chat/ChatThread';
import { Composer } from '@/components/chat/Composer';
import { CopyButton } from '@/components/chat/CopyButton';
import { ErrorNotice } from '@/components/chat/ErrorNotice';
import { QuestionnaireButton, QuestionnaireSheet } from '@/components/chat/QuestionnaireSheet';
import { ChangeCard } from '@/features/doctor/ChangeCard';
import { useDoctor, type DoctorMessage } from '@/features/doctor/useDoctor';
import { ProjectGate } from '@/features/projects/ProjectGate';
import { useProject } from '@/features/projects/data';

/** The Script Doctor of a project: ask, answer its questions, approve its changes. */
export default function DoctorScreen() {
  const { id, stage } = useLocalSearchParams<{ id: string; stage?: string }>();
  const live = useProject(id);
  return (
    <ProjectGate live={live}>
      {(project) => <Doctor key={project.id} projectId={project.id} stage={isStageName(stage) ? stage : project.activeStage} />}
    </ProjectGate>
  );
}

/** `stage`: the one it was opened from, else the one in progress. */
function Doctor({ projectId, stage }: { projectId: string; stage: StageName }) {
  const { t } = useTranslation();
  const { change, isTyping, waiting, ...doctor } = useDoctor(projectId);
  const [asking, setAsking] = useState<DoctorMessage | null>(null);

  // An answer that failed, then was left behind, has nothing to show.
  const messages = doctor.messages.filter((m) => m.content || m.questions?.length || m.status !== 'done');
  const isEmpty = messages.length === 0;
  const last = messages.at(-1);
  const send = (text: string) => doctor.send(text, stage);
  const stageName = t(`stages.${stage}`);

  const confirmRestart = () =>
    Alert.alert(t('doctor.restartTitle'), t('doctor.restartBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('doctor.restartConfirm'), style: 'destructive', onPress: doctor.clear },
    ]);

  const renderMessage = (message: DoctorMessage) => {
    const { content, questions, suggestedActions, showStage } = message;
    if (message.role === 'user') return <ChatMessage role="user" content={content} markdown={message.kind === 'answers'} />;
    if (message.status === 'pending') return <AiWaiting waiting={waiting} label={t('doctor.thinking')} />;
    if (message.status === 'error') return <ErrorNotice message={t(message.errorKey ?? 'errors.ai.AI_ERROR')} onRetry={doctor.retry} />;
    const isLast = message.id === last?.id;
    return (
      <View style={styles.answer}>
        {!!content && <ChatMessage role="assistant" content={content} />}
        {!!content && message.status === 'done' && <CopyButton content={content} />}
        {isLast && change && <ChangeCard projectId={projectId} call={change} onApprove={() => void doctor.approve()} onRefuse={doctor.cancel} />}
        {isLast && !!questions?.length && (
          <QuestionnaireButton
            count={questions.length}
            onPress={() => {
              Keyboard.dismiss();
              setAsking(message);
            }}
          />
        )}
        {showStage && (
          <Button
            size="sm"
            variant="secondary"
            icon="stage"
            label={t('doctor.openStage', { stage: t(`stages.${showStage}`) })}
            onPress={() => router.push({ pathname: '/project/[id]/[stage]', params: { id: projectId, stage: showStage } })}
          />
        )}
        {isLast && !!suggestedActions?.length && <Choices labels={suggestedActions} onChoose={send} />}
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{ headerRight: isEmpty ? undefined : () => <IconButton icon="newIdea" label={t('doctor.restart')} onPress={confirmRestart} /> }}
      />
      <ChatThread
        messages={messages}
        renderMessage={renderMessage}
        phase={isTyping ? 'writing' : last?.status === 'error' ? 'failed' : 'answered'}
        isCovered={asking !== null}
        empty={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle} accessibilityRole="header">
              {t('doctor.emptyTitle', { stage: stageName })}
            </Text>
            <Text style={styles.emptyBody}>{t('doctor.emptyBody')}</Text>
            <Choices labels={[t('doctor.starters.improve'), t('doctor.starters.write', { stage: stageName }), t('doctor.starters.ask')]} onChoose={send} />
          </View>
        }
      />
      <Composer placeholder={t('doctor.placeholder')} busy={isTyping} onSend={send} />
      <QuestionnaireSheet
        message={asking}
        onClose={() => setAsking(null)}
        onSubmit={(answers) => {
          setAsking(null);
          doctor.send(answers, stage, 'answers');
        }}
      />
    </View>
  );
}

/** Messages ready to send with one tap. */
function Choices({ labels, onChoose }: { labels: string[]; onChoose: (label: string) => void }) {
  return (
    <View style={styles.choices}>
      {labels.map((label) => (
        <Button key={label} size="sm" variant="secondary" label={label} onPress={() => onChoose(label)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  empty: { gap: spacing.md },
  emptyTitle: { ...type.title, color: colors.text },
  emptyBody: { ...type.body, color: colors.textSecondary },
  answer: { gap: spacing.md },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
