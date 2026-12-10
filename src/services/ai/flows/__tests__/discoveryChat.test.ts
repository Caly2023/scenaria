import { describe, expect, it, vi, beforeEach } from 'vitest';

// No test may reach Gemini: the model is simulated with a spy on ai.generate.
beforeEach(() => {
  vi.stubEnv('GEMINI_API_KEY', 'test-key-not-used');
  vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('network disabled in tests'))));
});

const { ai } = await import('@/lib/genkit');
const { discoveryChat, normalizeQuestions } = await import('../discoveryChat');
const { FLOW_CONTRACTS } = await import('../../server/contracts');

type ToolRequest = { toolRequest: { name: string; input: unknown } };

function simulateModel(text: string, toolRequests: ToolRequest[] = []) {
  return vi.spyOn(ai, 'generate').mockResolvedValue({ text, toolRequests } as never);
}

const EXTRACTION = {
  metadata: { title: 'Le Phare', format: 'Court métrage', genre: 'Drame', tone: 'Sombre', languages: ['fr'], targetDuration: '15 min' },
  logline: 'L',
  synopsis: 'S',
  productionNotes: 'N',
};

const QUESTIONS = [
  { question: 'Que cherche Léa ?', options: ['Son frère', 'Le pardon'] },
  { question: 'Quelle fin ?', options: ['Ouverte', 'Tragique', 'Lumineuse'] },
];

describe('discoveryChat flow', () => {
  it('returns the short introduction and the structured questions', async () => {
    simulateModel('  Belle idée. Trois points à préciser.  ', [{ toolRequest: { name: 'askQuestions', input: { questions: QUESTIONS } } }]);
    const reply = await discoveryChat({ idea: 'Un phare', messages: [{ role: 'user', text: 'Un phare' }] });
    expect(reply).toEqual({ text: 'Belle idée. Trois points à préciser.', extracted: null, questions: QUESTIONS });
    expect(FLOW_CONTRACTS.discoveryChat.output.safeParse(reply).success).toBe(true);
  });

  it('offers both tools and replays past questions to the model as text', async () => {
    const generate = simulateModel('Merci.');
    await discoveryChat({
      idea: 'Un phare',
      messages: [
        { role: 'user', text: 'Un phare' },
        { role: 'model', text: 'Intro', questions: QUESTIONS },
        { role: 'user', text: '**Que cherche Léa ?**  \nSon frère' },
      ],
    });
    const request = generate.mock.calls[0][0] as unknown as { messages: { role: string; content: { text: string }[] }[]; tools: unknown[] };
    expect(request.tools).toHaveLength(2);
    const modelTurn = request.messages[2];
    expect(modelTurn.role).toBe('model');
    expect(modelTurn.content[0].text).toContain('Intro');
    expect(modelTurn.content[0].text).toContain('1. Que cherche Léa ? (propositions : Son frère / Le pardon)');
    expect(request.messages[1].content[0].text).toBe('Un phare');
  });

  it('has no questions when the model asks none (older behaviour)', async () => {
    simulateModel('Une question : qui est Léa ?');
    const reply = await discoveryChat({ idea: 'Un phare', messages: [{ role: 'user', text: 'Un phare' }] });
    expect(reply.questions).toEqual([]);
    expect(reply.text).toBe('Une question : qui est Léa ?');
  });

  it('drops the questionnaire once the concept is extracted', async () => {
    simulateModel('', [
      { toolRequest: { name: 'askQuestions', input: { questions: QUESTIONS } } },
      { toolRequest: { name: 'extractProjectData', input: EXTRACTION } },
    ]);
    const reply = await discoveryChat({ idea: 'Un phare', messages: [{ role: 'user', text: 'Un phare' }] });
    expect(reply.extracted).toEqual(EXTRACTION);
    expect(reply.questions).toEqual([]);
    expect(reply.text).toMatch(/Vérifiez la fiche/);
  });

  it('never leaves the text empty when only questions come back', async () => {
    simulateModel('', [{ toolRequest: { name: 'askQuestions', input: { questions: QUESTIONS } } }]);
    const reply = await discoveryChat({ idea: 'Un phare', messages: [{ role: 'user', text: 'Un phare' }] });
    expect(reply.text).not.toBe('');
    expect(reply.questions).toHaveLength(2);
  });

  it('ignores an unusable questionnaire instead of failing', async () => {
    simulateModel('Intro', [{ toolRequest: { name: 'askQuestions', input: { questions: 'nope' } } }]);
    const reply = await discoveryChat({ idea: 'Un phare', messages: [{ role: 'user', text: 'Un phare' }] });
    expect(reply).toMatchObject({ text: 'Intro', questions: [] });
  });
});

describe('discoveryChat language', () => {
  it('tells the model the interface language and answers its fallbacks in it', async () => {
    const generate = simulateModel('', [{ toolRequest: { name: 'askQuestions', input: { questions: QUESTIONS } } }]);
    const reply = await discoveryChat({ idea: 'A lighthouse', language: 'en', messages: [{ role: 'user', text: 'A lighthouse' }] });
    const request = generate.mock.calls[0][0] as unknown as { messages: { content: { text: string }[] }[] };
    expect(request.messages[0].content[0].text).toMatch(/anglais \(English\)/);
    expect(reply.text).toBe('A few questions to sharpen your story.');
  });

  it('stays in French when no language is given (older clients)', async () => {
    const generate = simulateModel('');
    const reply = await discoveryChat({ idea: 'Un phare', messages: [{ role: 'user', text: 'Un phare' }] });
    const request = generate.mock.calls[0][0] as unknown as { messages: { content: { text: string }[] }[] };
    expect(request.messages[0].content[0].text).toMatch(/français/);
    expect(reply.text).toMatch(/J'analyse votre idée/);
  });

  it('accepts only French or English', () => {
    const input = FLOW_CONTRACTS.discoveryChat.input;
    expect(input.safeParse({ idea: 'x', language: 'en', messages: [] }).success).toBe(true);
    expect(input.safeParse({ idea: 'x', language: 'de', messages: [] }).success).toBe(false);
  });
});

describe('normalizeQuestions', () => {
  it('trims, removes duplicate options, cuts at 4 options and 5 questions', () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ question: ` Q${i} `, options: ['A', 'a', ' B ', 'C', 'D', 'E'] }));
    const questions = normalizeQuestions({ questions: many });
    expect(questions).toHaveLength(5);
    expect(questions[0]).toEqual({ question: 'Q0', options: ['A', 'B', 'C', 'D'] });
  });

  it('drops questions without a label or with fewer than 2 options', () => {
    expect(
      normalizeQuestions({
        questions: [{ question: '', options: ['A', 'B'] }, { question: 'Q', options: ['A', ' '] }, { question: 'Ok ?', options: ['A', 'B'] }, null, 3],
      }),
    ).toEqual([{ question: 'Ok ?', options: ['A', 'B'] }]);
    expect(normalizeQuestions(null)).toEqual([]);
    expect(normalizeQuestions({})).toEqual([]);
  });
});

describe('discoveryChat contract', () => {
  const input = FLOW_CONTRACTS.discoveryChat.input;
  const output = FLOW_CONTRACTS.discoveryChat.output;

  it('accepts turns with or without questions (sessions saved before the questionnaire)', () => {
    expect(input.safeParse({ idea: 'x', messages: [{ role: 'user', text: 'x' }, { role: 'model', text: 'y' }] }).success).toBe(true);
    expect(input.safeParse({ idea: 'x', messages: [{ role: 'model', text: 'y', questions: QUESTIONS }] }).success).toBe(true);
  });

  it('rejects malformed questions', () => {
    const bad = [
      { question: 'Q', options: ['seule'] },
      { question: 'Q', options: ['a', 'b', 'c', 'd', 'e'] },
      { question: '  ', options: ['a', 'b'] },
      { question: 'Q', options: ['a', ''] },
      { question: 'x'.repeat(201), options: ['a', 'b'] },
    ];
    for (const question of bad) {
      expect(input.safeParse({ idea: 'x', messages: [{ role: 'model', text: 'y', questions: [question] }] }).success).toBe(false);
    }
    const six = Array.from({ length: 6 }, () => QUESTIONS[0]);
    expect(output.safeParse({ text: 't', extracted: null, questions: six }).success).toBe(false);
  });

  it('requires the questions list in the output', () => {
    expect(output.safeParse({ text: 't', extracted: null, questions: [] }).success).toBe(true);
    expect(output.safeParse({ text: 't', extracted: null }).success).toBe(false);
  });
});
