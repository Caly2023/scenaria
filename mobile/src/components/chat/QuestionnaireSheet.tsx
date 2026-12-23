import { useRef } from 'react';
import { BottomSheet, Button, Column, Host, Icon, Row, Spacer, Text, TextInput, type TextInputRef } from '@expo/ui';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import type { Question } from '@shared/api';
import {
  buildAnswersMessage,
  isAnswered,
  keepPunctuationAttached,
  questionnaireReducer,
  type QuestionnaireAction,
  type QuestionnaireState,
} from '@shared/questionnaire';
import { colors } from '@/lib/theme';
import { ICONS } from '../NativeIcon';

interface QuestionnaireSheetProps {
  isPresented: boolean;
  onDismiss: () => void;
  questions: Question[];
  /** Kept by the screen, so answers survive closing and reopening the sheet. */
  state: QuestionnaireState;
  onChange: (state: QuestionnaireState) => void;
  /** Receives the one message that gathers every answer (Markdown). */
  onSubmit: (message: string) => void;
}

const ink = { color: colors.text };

/**
 * The assistant's questions in a native sheet (SwiftUI on iPhone, Compose on
 * Android): one question at a time, a proposal to tap or your own words,
 * previous / skip / next, and one message sent at the end. Same rules as the
 * website (src/shared/questionnaire.ts).
 */
export function QuestionnaireSheet({ isPresented, onDismiss, questions, state, onChange, onSubmit }: QuestionnaireSheetProps) {
  const { t } = useTranslation();
  const otherRef = useRef<TextInputRef>(null);
  const total = questions.length;
  const index = Math.min(state.index, Math.max(0, total - 1));
  const question = questions[index];
  if (!question) return null;

  const answer = state.answers[index];
  const isLast = index === total - 1;
  const hasAnswer = isAnswered(question, answer);
  const anyAnswer = questions.some((q, i) => isAnswered(q, state.answers[i]));
  const custom = answer?.custom ?? '';
  const selected = custom.trim() ? null : (answer?.choice ?? null);

  const dispatch = (action: QuestionnaireAction) => onChange(questionnaireReducer(state, action));
  const choose = (choice: number) => {
    if (selected !== choice) void Haptics.selectionAsync();
    // Picking a proposal replaces the user's own words.
    if (custom) otherRef.current?.clear();
    dispatch({ type: 'choose', choice });
  };
  const advance = () => {
    if (isLast) {
      const message = buildAnswersMessage(questions, state.answers);
      if (message) onSubmit(message);
    } else if (hasAnswer) {
      dispatch({ type: 'next' });
    }
  };

  return (
    <BottomSheet isPresented={isPresented} onDismiss={onDismiss} snapPoints={['half', 'full']}>
      <Column spacing={16}>
        <Text textStyle={{ color: colors.textTertiary, fontSize: 13 }}>{`${t('questionnaire.title')} · ${index + 1}/${total}`}</Text>
        <Text textStyle={{ ...ink, fontSize: 22, fontWeight: '700', lineHeight: 28 }}>{keepPunctuationAttached(question.question)}</Text>

        <Column spacing={8}>
          {question.options.map((option, i) => (
            <Button key={`${index}-${i}`} variant={selected === i ? 'filled' : 'outlined'} onPress={() => choose(i)} style={{ width: '100%' }}>
              <Row spacing={8} alignment="center">
                <Text textStyle={{ color: selected === i ? '#000000' : colors.text, fontSize: 16 }}>{keepPunctuationAttached(option)}</Text>
                <Spacer />
                {selected === i && <Icon name={ICONS.check} size={18} color="#000000" />}
              </Row>
            </Button>
          ))}
          <TextInput
            key={`other-${index}`}
            ref={otherRef}
            defaultValue={custom}
            onChangeText={(text) => dispatch({ type: 'write', text })}
            placeholder={t('questionnaire.other')}
            accessibilityLabel={t('questionnaire.other')}
            multiline
          />
        </Column>

        <Row spacing={8} alignment="center">
          {index > 0 && <Button variant="text" label={t('questionnaire.previous')} onPress={() => dispatch({ type: 'back' })} />}
          <Spacer />
          {!isLast && <Button variant="text" label={t('questionnaire.skip')} onPress={() => dispatch({ type: 'skip' })} />}
          <Button
            variant="filled"
            label={isLast ? t('questionnaire.send') : t('questionnaire.next')}
            disabled={isLast ? !anyAnswer : !hasAnswer}
            onPress={advance}
          />
        </Row>
      </Column>
    </BottomSheet>
  );
}

/** Host for the sheet's trigger button, so screens stay plain React Native. */
export function QuestionnaireButton({ count, onPress }: { count: number; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Host matchContents>
      <Button variant="outlined" onPress={onPress}>
        <Row spacing={8} alignment="center">
          <Icon name={ICONS.questions} size={18} color={colors.gold} />
          <Text textStyle={{ color: colors.gold, fontWeight: '600' }}>
            {count === 1 ? t('questionnaire.openOne') : t('questionnaire.openMany', { count })}
          </Text>
        </Row>
      </Button>
    </Host>
  );
}
