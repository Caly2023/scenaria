import { describe, expect, it } from '@jest/globals';
import type { Primitive } from '../../projects/model';
import { describeChange } from '../change';

const block = (id: string, title: string): Primitive => ({ id, title, content: '', primitiveType: '', order: 1 });
const blocks = [block('a', 'Le phare'), block('b', 'La tempête')];

describe('describeChange', () => {
  it('names the blocks that change, and shows their new text', () => {
    const args = { stage: 'Treatment', updates: [{ id: 'a', fields: { content: ' La nuit tombe. ' } }, { id: 'b', fields: { title: 'L’orage' } }] };
    expect(describeChange({ name: 'update_primitives', args }, blocks)).toEqual({
      kind: 'update_primitives',
      stage: 'Treatment',
      items: [
        { name: 'Le phare', text: 'La nuit tombe.' },
        { name: 'La tempête → L’orage', text: '' },
      ],
    });
  });

  it('names what is added or deleted', () => {
    expect(describeChange({ name: 'add_primitives', args: { stage: 'Treatment', primitives: [{ title: 'Le départ', content: 'Léa part.' }] } }, blocks).items).toEqual([{ name: 'Le départ', text: 'Léa part.' }]);
    expect(describeChange({ name: 'delete_primitives', args: { stage: 'Treatment', ids: ['b', 'gone'] } }, blocks).items).toEqual([{ name: 'La tempête', text: '' }, { name: '', text: '' }]);
  });

  it('lists the project’s own fields, in reading order, and only them', () => {
    const args = { metadata: { languages: ['fr', 'wo'], title: 'Le phare', tone: null, ownerId: 'x' } };
    expect(describeChange({ name: 'sync_metadata', args }, [])).toEqual({
      kind: 'sync_metadata',
      stage: null,
      items: [
        { name: '', field: 'title', text: 'Le phare' },
        { name: '', field: 'languages', text: 'fr, wo' },
      ],
    });
  });

  it('stays readable whatever the model sends', () => {
    expect(describeChange({ name: 'update_primitives', args: { stage: 'Nope', updates: 'x' } }, [])).toEqual({ kind: 'update_primitives', stage: null, items: [] });
    expect(describeChange({ name: 'update_primitives', args: { stage: 'Treatment', updates: [null] } }, blocks).items).toEqual([{ name: '', text: '' }]);
    expect(describeChange({ name: 'something_new' }, [])).toEqual({ kind: 'other', stage: null, items: [] });
  });
});
