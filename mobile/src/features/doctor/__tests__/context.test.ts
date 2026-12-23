import { jest, describe, it, expect } from '@jest/globals';
import { formatDoctorContext, type ProjectSnapshot } from '../context';

jest.mock('@react-native-firebase/firestore', () => ({}));
jest.mock('@/lib/firebase', () => ({ db: {} }));

const block = (id: string, content: string) => ({ id, title: `Titre ${id}`, content, primitiveType: 'sequence', order: 1 });

const snapshot: ProjectSnapshot = {
  id: 'p1',
  metadata: { title: 'Le Phare', genre: 'Drame', logline: 'Une gardienne revient.' },
  stages: {
    'Project Brief': [block('b1', 'Logline')],
    'Story Bible': [],
    Treatment: [block('t1', 'x'.repeat(1000))],
    Sequencer: [block('s1', 'y'.repeat(1000))],
    'Dialogue Continuity': [],
    'Technical Breakdown': [],
  },
};

describe('Script Doctor context', () => {
  it('gives the project DNA and the exact ID of every block', () => {
    const text = formatDoctorContext(snapshot, 'Sequencer');
    expect(text).toContain('Titre : Le Phare');
    expect(text).toContain('[ÉTAPE ACTIVE] Sequencer');
    expect(text).toContain('primitive_id: b1');
    expect(text).toContain('## Story Bible\n(vide)');
  });

  it('gives the active stage in full and summarises the others', () => {
    const text = formatDoctorContext(snapshot, 'Sequencer');
    expect(text).toContain('y'.repeat(1000));
    expect(text).not.toContain('x'.repeat(1000));
    expect(text).toContain(`${'x'.repeat(400)}…`);
  });
});
