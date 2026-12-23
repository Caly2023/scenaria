import { useState } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Question } from '@shared/api';
import {
  buildAnswersMessage,
  isAnswered,
  keepPunctuationAttached,
  questionnaireReducer,
  startQuestionnaire,
  type QuestionnaireAction,
  type QuestionnaireState,
} from '@shared/questionnaire';
import { tick } from '@/lib/haptics';
import { colors, radius, spacing, type } from '@/lib/theme';
import { Button } from '../Button';
import { NativeIcon } from '../NativeIcon';
import { Sheet } from '../Sheet';

/** An assistant's message that asks questions. */
interface Asking {
  id: string;
  questions?: Question[];
}

interface QuestionnaireSheetProps {
  /** The questions to answer; null closes the sheet. */
  message: Asking | null;
  onClose: () => void;
  /** Receives the one message that gathers every answer (Markdown). */
  onSubmit: (answers: string) => void;
}

/** Android only has half open (the buttons would be off screen) or fully open; the iPhone starts lower and rises. */
const HEIGHTS = Platform.OS === 'ios' ? ['65%', '92%'] : ['92%'];

/** The assistant's questions in a sheet. The answers so far survive closing and reopening it. */
export function QuestionnaireSheet({ message, onClose, onSubmit }: QuestionnaireSheetProps) {
  const [drafts, setDrafts] = useState<Record<string, QuestionnaireState>>({});
  return (
    <Sheet value={message} onClose={onClose} snapPoints={() => HEIGHTS}>
      {({ id, questions = [] }) => (
        <Questionnaire
          questions={questions}
          state={drafts[id] ?? startQuestionnaire(questions.length)}
          onChange={(state) => setDrafts((all) => ({ ...all, [id]: state }))}
          onSubmit={onSubmit}
        />
      )}
    </Sheet>
  );
}

interface QuestionnaireProps {
  questions: Question[];
  state: QuestionnaireState;
  onChange: (state: QuestionnaireState) => void;
  onSubmit: (answers: string) => void;
}

/**
 * One question at a time: a proposal to tap or your own words, previous /
 * skip / next, and one message sent at the end. Same look and same rules as
 * the website (src/shared/questionnaire.ts).
 */
export function Questionnaire({ questions, state, onChange, onSubmit }: QuestionnaireProps) {
  const { t } = useTranslation();
  const total = questions.length;
  const index = Math.min(state.index, total - 1);
  const question = questions[index];
  if (!question) return null;

  const answer = state.answers[index];
  const custom = answer?.custom ?? '';
  const hasCustom = custom.trim() !== '';
  const isLast = index === total - 1;
  const canAdvance = isLast ? questions.some((q, i) => isAnswered(q, state.answers[i])) : isAnswered(question, answer);

  const dispatch = (action: QuestionnaireAction) => onChange(questionnaireReducer(state, action));
  const choose = (choice: number) => {
    tick();
    Keyboard.dismiss();
    dispatch({ type: 'choose', choice });
  };
  const advance = () => {
    if (!canAdvance) return;
    if (isLast) onSubmit(buildAnswersMessage(questions, state.answers));
    else dispatch({ type: 'next' });
  };

  return (
    <View style={styles.sheet}>
      <View style={styles.progress} accessible accessibilityLabel={t('questionnaire.progress', { current: index + 1, total })}>
        {questions.map((q, i) => (
          <View key={i} style={[styles.step, i === index ? styles.current : isAnswered(q, state.answers[i]) && styles.answered]} />
        ))}
      </View>

      <ScrollView key={index} style={styles.scroll} contentContainerStyle={styles.body} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" nestedScrollEnabled>
        <Text style={styles.question} accessibilityRole="header">
          {keepPunctuationAttached(question.question)}
        </Text>
        <View style={styles.options} accessibilityRole="radiogroup">
          {question.options.map((option, i) => {
            const selected = !hasCustom && answer?.choice === i;
            return (
              <Pressable
                key={i}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => choose(i)}
                style={({ pressed }) => [styles.option, selected && styles.selected, pressed && styles.pressed]}
              >
                <Text style={[styles.text, styles.optionLabel]}>{keepPunctuationAttached(option)}</Text>
                {selected && <NativeIcon name="check" size={20} color={colors.gold} />}
              </Pressable>
            );
          })}
          <TextInput
            value={custom}
            onChangeText={(text) => dispatch({ type: 'write', text })}
            placeholder={t('questionnaire.other')}
            placeholderTextColor={colors.textTertiary}
            accessibilityLabel={t('questionnaire.otherLabel')}
            selectionColor={colors.gold}
            multiline
            submitBehavior="submit"
            returnKeyType={isLast ? 'send' : 'next'}
            onSubmitEditing={advance}
            style={[styles.option, styles.text, styles.other, hasCustom && styles.selected]}
          />
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.previous}>{index > 0 && <Button variant="plain" label={t('questionnaire.previous')} onPress={() => dispatch({ type: 'back' })} />}</View>
        {!isLast && <Button variant="plain" label={t('questionnaire.skip')} onPress={() => dispatch({ type: 'skip' })} />}
        <Button label={isLast ? t('questionnaire.send') : t('questionnaire.next')} disabled={!canAdvance} onPress={advance} />
      </View>
    </View>
  );
}

/** Opens the questionnaire, under the assistant's message. */
export function QuestionnaireButton({ count, onPress }: { count: number; onPress: () => void }) {
  const { t } = useTranslation();
  return <Button size="sm" variant="accent" icon="questions" label={t('questionnaire.open', { count })} onPress={onPress} />;
}

const styles = StyleSheet.create({
  sheet: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  progress: { flexDirection: 'row', gap: spacing.xs, paddingVertical: spacing.sm },
  step: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.12)' },
  current: { backgroundColor: colors.gold },
  answered: { backgroundColor: 'rgba(212,175,55,0.45)' },
  // As tall as the question when it is short, so the buttons follow it; it scrolls when it is long.
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { paddingTop: spacing.md, paddingBottom: spacing.lg, gap: spacing.lg },
  question: { ...type.title, color: colors.text },
  options: { gap: spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  text: { ...type.body, color: colors.text },
  optionLabel: { flex: 1 },
  other: { maxHeight: 140 },
  selected: { borderColor: 'rgba(212,175,55,0.7)', backgroundColor: 'rgba(212,175,55,0.12)' },
  pressed: { opacity: 0.7 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.xs, paddingTop: spacing.sm, paddingBottom: spacing.lg },
  previous: { marginRight: 'auto' },
});
