import { describe, expect, it } from 'vitest';
import type { Question } from '@/types';
import { answerText, buildAnswersMessage, isAnswered, keepPunctuationAttached, questionnaireReducer, startQuestionnaire, type QuestionnaireAction } from '../questionnaire';

const QUESTIONS: Question[] = [
  { question: 'Que cherche Léa ?', options: ['Son frère disparu', 'Une vengeance', 'Le pardon'] },
  { question: 'Où se passe l’histoire ?', options: ['Un phare breton', 'Une île déserte'] },
  { question: 'Quelle fin ?', options: ['Ouverte', 'Tragique', 'Lumineuse'] },
];

const run = (...actions: QuestionnaireAction[]) => actions.reduce(questionnaireReducer, startQuestionnaire(QUESTIONS.length));

describe('questionnaire navigation', () => {
  it('starts on the first question with no answer', () => {
    const state = startQuestionnaire(3);
    expect(state.index).toBe(0);
    expect(state.answers).toEqual([
      { choice: null, custom: '' },
      { choice: null, custom: '' },
      { choice: null, custom: '' },
    ]);
  });

  it('moves forward and back without going out of range', () => {
    expect(run({ type: 'back' }).index).toBe(0);
    expect(run({ type: 'next' }, { type: 'next' }, { type: 'next' }, { type: 'next' }).index).toBe(2);
    expect(run({ type: 'next' }, { type: 'next' }, { type: 'back' }).index).toBe(1);
  });

  it('keeps every answer when going back and forth', () => {
    const state = run(
      { type: 'choose', choice: 1 },
      { type: 'next' },
      { type: 'write', text: 'Un sous-marin' },
      { type: 'back' },
      { type: 'next' },
    );
    expect(state.index).toBe(1);
    expect(answerText(QUESTIONS[0], state.answers[0])).toBe('Une vengeance');
    expect(answerText(QUESTIONS[1], state.answers[1])).toBe('Un sous-marin');
  });

  it('lets the user’s own words replace the choice, and a choice clear them', () => {
    const typed = run({ type: 'choose', choice: 0 }, { type: 'write', text: 'Sa mère' });
    expect(typed.answers[0]).toEqual({ choice: null, custom: 'Sa mère' });
    const picked = questionnaireReducer(typed, { type: 'choose', choice: 2 });
    expect(picked.answers[0]).toEqual({ choice: 2, custom: '' });
  });

  it('keeps the choice while the field holds only spaces', () => {
    expect(run({ type: 'choose', choice: 1 }, { type: 'write', text: '  ' }).answers[0].choice).toBe(1);
  });

  it('skips a question: no answer, next question', () => {
    const state = run({ type: 'choose', choice: 0 }, { type: 'skip' });
    expect(state.index).toBe(1);
    expect(isAnswered(QUESTIONS[0], state.answers[0])).toBe(false);
  });

  it('never changes the previous state', () => {
    const before = startQuestionnaire(3);
    questionnaireReducer(before, { type: 'choose', choice: 1 });
    expect(before.answers[0].choice).toBeNull();
  });
});

describe('answers message', () => {
  it('gathers every answered question in one Markdown message, in order', () => {
    const state = run({ type: 'choose', choice: 0 }, { type: 'next' }, { type: 'write', text: '  Un phare en Islande ' }, { type: 'next' }, { type: 'choose', choice: 2 });
    expect(buildAnswersMessage(QUESTIONS, state.answers)).toBe(
      '**Que cherche Léa\u00a0?**  \nSon frère disparu\n\n**Où se passe l’histoire\u00a0?**  \nUn phare en Islande\n\n**Quelle fin\u00a0?**  \nLumineuse',
    );
  });

  it('leaves out skipped questions, and is empty when nothing was answered', () => {
    const state = run({ type: 'skip' }, { type: 'choose', choice: 1 });
    expect(buildAnswersMessage(QUESTIONS, state.answers)).toBe('**Où se passe l’histoire\u00a0?**  \nUne île déserte');
    expect(buildAnswersMessage(QUESTIONS, startQuestionnaire(3).answers)).toBe('');
  });

  it('keeps line breaks and Markdown characters typed by the user as text', () => {
    const state = run({ type: 'write', text: 'Deux *frères*\nsans _nom_' });
    expect(buildAnswersMessage(QUESTIONS, state.answers)).toBe('**Que cherche Léa\u00a0?**  \nDeux \\*frères\\*  \nsans \\_nom\\_');
  });
});

describe('French punctuation', () => {
  it('keeps ? ! : ; and quotes attached to their word', () => {
    expect(keepPunctuationAttached('Faut-il garder « ce » monologue ? Oui !')).toBe('Faut-il garder «\u00a0ce\u00a0» monologue\u00a0? Oui\u00a0!');
    expect(keepPunctuationAttached('What now?')).toBe('What now?');
  });
});
