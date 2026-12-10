import type { Question } from '@/types';

/** The answer to one question: a proposed choice, or the user's own words (which win). */
export interface QuestionAnswer {
  /** Index of the chosen proposal, or null. */
  choice: number | null;
  /** "Autre réponse…": typing here replaces the choice. */
  custom: string;
}

/** The questionnaire in progress: where the user is and what they answered so far. */
export interface QuestionnaireState {
  index: number;
  answers: QuestionAnswer[];
}

export type QuestionnaireAction =
  | { type: 'choose'; choice: number }
  | { type: 'write'; text: string }
  | { type: 'next' }
  | { type: 'back' }
  /** Leaves the current question unanswered and moves on. */
  | { type: 'skip' };

const EMPTY_ANSWER: QuestionAnswer = { choice: null, custom: '' };

export function startQuestionnaire(count: number): QuestionnaireState {
  return { index: 0, answers: Array.from({ length: count }, () => ({ ...EMPTY_ANSWER })) };
}

/** What the user answered, as text ('' when the question has no answer). */
export function answerText(question: Question, answer: QuestionAnswer | undefined): string {
  if (!answer) return '';
  const custom = answer.custom.trim();
  if (custom) return custom;
  return answer.choice === null ? '' : (question.options[answer.choice] ?? '');
}

export const isAnswered = (question: Question, answer: QuestionAnswer | undefined) => answerText(question, answer) !== '';

export function questionnaireReducer(state: QuestionnaireState, action: QuestionnaireAction): QuestionnaireState {
  const last = state.answers.length - 1;
  const setCurrent = (answer: QuestionAnswer): QuestionnaireState => ({
    ...state,
    answers: state.answers.map((a, i) => (i === state.index ? answer : a)),
  });
  switch (action.type) {
    case 'choose':
      // Picking a proposal clears the user's own words, so one answer is clearly selected.
      return setCurrent({ choice: action.choice, custom: '' });
    case 'write':
      return setCurrent({ choice: action.text.trim() ? null : (state.answers[state.index]?.choice ?? null), custom: action.text });
    case 'skip':
      return { ...setCurrent({ ...EMPTY_ANSWER }), index: Math.min(state.index + 1, last) };
    case 'next':
      return { ...state, index: Math.min(state.index + 1, last) };
    case 'back':
      return { ...state, index: Math.max(state.index - 1, 0) };
  }
}

/**
 * The one message the assistant receives: each answered question in bold,
 * its answer below (Markdown, readable as plain text too). Skipped questions
 * are left out; '' when nothing was answered.
 */
export function buildAnswersMessage(questions: Question[], answers: QuestionAnswer[]): string {
  return questions
    .map((question, i) => ({ question: question.question.trim(), answer: answerText(question, answers[i]) }))
    .filter(({ answer }) => answer !== '')
    .map(({ question, answer }) => `**${escapeMarkdown(keepPunctuationAttached(question))}**  \n${escapeMarkdown(answer).replace(/\n+/g, '  \n')}`)
    .join('\n\n');
}

/** French punctuation: a no-break space before ? ! : ; so they never start a line. */
export function keepPunctuationAttached(text: string): string {
  return text.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
}

/** Keeps the user's asterisks, underscores and the like as text. */
function escapeMarkdown(text: string): string {
  return text.replace(/([\\`*_[\]#<>|~])/g, '\\$1');
}
