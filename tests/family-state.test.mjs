import assert from 'node:assert/strict';
import test from 'node:test';
import { familyReducer, initialState, roleLabels } from '../src/features/family/state.ts';

const a = { family_id: 'a', family_name: 'A', member_id: '1', role: 'owner' };
const b = { family_id: 'b', family_name: 'B', member_id: '2', role: 'elderly' };

test('empty, single and refreshed lists require explicit selection', () => {
  for (const families of [[], [a], [a, b]]) {
    const state = familyReducer(initialState, { type: 'loaded', families });
    assert.deepEqual(state, { screen: 'choose', families });
    assert.equal(familyReducer(state, { type: 'select', id: 'unknown' }), state);
  }
});

test('switch clears previous family, retry and new sessions start without a selection', () => {
  const choose = familyReducer(initialState, { type: 'loaded', families: [a, b] });
  const home = familyReducer(choose, { type: 'select', id: 'b' });
  assert.deepEqual(home, { screen: 'overview', family: b });
  assert.equal(roleLabels[home.family.role], 'Người cao tuổi');
  const switched = familyReducer(home, { type: 'reload' });
  assert.deepEqual(switched, { screen: 'loading' });
  const failed = familyReducer(switched, { type: 'failed', message: 'Lỗi' });
  assert.equal(failed.screen, 'error');
  assert.deepEqual(familyReducer(failed, { type: 'reload' }), initialState);
  assert.deepEqual(initialState, { screen: 'loading' });
});
